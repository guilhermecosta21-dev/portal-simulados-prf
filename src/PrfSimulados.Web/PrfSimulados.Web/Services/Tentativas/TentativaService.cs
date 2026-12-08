using MySqlConnector; // MySqlException (1062 = violação de UNIQUE)
using Microsoft.EntityFrameworkCore;
using PrfSimulados.Web.Contracts.Tentativas;
using PrfSimulados.Web.Data;
using PrfSimulados.Web.Models.Entities;
using PrfSimulados.Web.Services.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

/// <summary>Ciclo de vida das tentativas (RF03 / RN05 / RN07).</summary>
public sealed class TentativaService : ITentativaService
{
    private readonly AppDbContext _db;

    public TentativaService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<TentativaIniciadaDto?> IniciarOuRetomarAsync(
        int simuladoId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default)
    {
        // Transação curta: o lock FOR UPDATE na linha do simulado serializa inícios
        // concorrentes do MESMO simulado. Como todo INSERT de tentativa passa por
        // este lock, a leitura seguinte enxerga o estado mais recente commitado —
        // garantindo a RN05 (máx. 1 EM_ANDAMENTO por aluno/simulado) mesmo sob corrida.
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        // Existência + lock em uma única ida ao banco. ToListAsync sem LINQ adicional:
        // o SQL é executado exatamente como escrito (sem composição/subquery).
        var simulado = (await _db.Simulados
            .FromSqlRaw("SELECT * FROM simulados WHERE id = {0} FOR UPDATE", simuladoId)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        if (simulado is null)
            return null; // inexistente => 404 (transação descartada sem escrita)

        // RN02/RN04: rascunho invisível ao Aluno (mesma política do detalhe);
        // Admin pode iniciar em rascunho para validar o banco antes de publicar (RF05).
        if (!simulado.Publicado && !isAdmin)
            return null;

        // RN05: já existe EM_ANDAMENTO? Então este POST é uma RETOMADA (200).
        var emAndamento = await _db.Tentativas.AsNoTracking()
            .FirstOrDefaultAsync(t => t.UsuarioId == usuarioId
                                   && t.SimuladoId == simuladoId
                                   && t.Status == StatusTentativa.EmAndamento, cancellationToken);

        if (emAndamento is not null)
        {
            // Respostas preservadas + cronômetro acumulado (cenário RF03 do Anexo II)
            var respondidas = await _db.Respostas
                .CountAsync(r => r.TentativaId == emAndamento.Id, cancellationToken);

            await transacao.CommitAsync(cancellationToken); // nada escrito; libera o lock

            return new TentativaIniciadaDto(
                emAndamento.Id, simuladoId, emAndamento.Status,
                emAndamento.IniciadaEm, emAndamento.TempoSegundos,
                respondidas, simulado.QtdQuestoes, Retomada: true);
        }

        // Sem EM_ANDAMENTO => nova tentativa (201). Tentativas FINALIZADA antigas
        // não impedem um novo início (RN05 limita apenas as EM_ANDAMENTO).
        var nova = new Tentativa
        {
            UsuarioId = usuarioId,
            SimuladoId = simuladoId,
            Status = StatusTentativa.EmAndamento,
            IniciadaEm = DateTime.UtcNow,
            TempoSegundos = 0
            // acertos/erros/em_branco/nota_liquida permanecem NULL até finalizar (Bloco 4)
        };

        _db.Tentativas.Add(nova);
        await _db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);

        return new TentativaIniciadaDto(
            nova.Id, simuladoId, nova.Status, nova.IniciadaEm,
            TempoSegundos: 0, Respondidas: 0, simulado.QtdQuestoes, Retomada: false);
    }

    // ========================================================================
    // GET /api/tentativas/{id}/questoes?disciplinaId={n} → 200 / 403 / 404
    // ========================================================================

    public async Task<ListarQuestoesResult> ListarQuestoesAsync(
        int tentativaId, int usuarioId, bool isAdmin,
        int? disciplinaId, CancellationToken cancellationToken = default)
    {
        var tentativa = await _db.Tentativas.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tentativaId, cancellationToken);

        if (tentativa is null)
            return ListarQuestoesResult.NaoEncontrado(); // 404

        // RN07: aluno só acessa tentativas próprias; Admin acessa todas.
        if (tentativa.UsuarioId != usuarioId && !isAdmin)
            return ListarQuestoesResult.Proibido(); // 403

        // Respostas já marcadas (RF03). Ausência de linha = em branco (Bloco 4).
        var respostas = await _db.Respostas.AsNoTracking()
            .Where(r => r.TentativaId == tentativaId)
            .Select(r => new { r.QuestaoId, r.Valor })
            .ToDictionaryAsync(r => r.QuestaoId, r => r.Valor, cancellationToken);

        var finalizada = tentativa.Status == StatusTentativa.Finalizada;

        // IDs das questões respondidas — List<int> que o EF traduz como IN (...) em SQL.
        // Corrige o InvalidOperationException que acontecia com Dictionary.ContainsKey
        // dentro da cláusula WHERE.
        var questaoIdsRespondidos = respostas.Keys.ToList();

        // RN04 (exclusão lógica): a lista usa questões ativas; em tentativas
        // FINALIZADAS, questões inativadas QUE POSSUEM RESPOSTA continuam
        // listadas — o histórico do aluno é preservado também na revisão.
        var consulta =
            from q in _db.Questoes.AsNoTracking()
            join d in _db.Disciplinas.AsNoTracking() on q.DisciplinaId equals d.Id
            where q.SimuladoId == tentativa.SimuladoId
                  && (q.Ativo || (finalizada && questaoIdsRespondidos.Contains(q.Id)))
            select new
            {
                q.Id,
                q.Ordem,
                q.DisciplinaId,
                DisciplinaNome = d.Nome,
                q.Enunciado,
                q.Gabarito,
                q.Comentario
            };

        // Filtro opcional por disciplina. Id inexistente => lista vazia (200):
        // o contrato deste endpoint não define 400.
        if (disciplinaId.HasValue)
            consulta = consulta.Where(x => x.DisciplinaId == disciplinaId.Value);

        var linhas = await consulta.OrderBy(x => x.Ordem).ToListAsync(cancellationToken);

        var itens = linhas.Select(x => new QuestaoDaTentativaItemDto(
            x.Id,
            x.Ordem,
            x.DisciplinaId,
            x.DisciplinaNome,
            x.Enunciado,
            respostas.TryGetValue(x.Id, out var marcada) ? marcada : null,
            // RN07: gabarito/comentário SÓ após finalizar. Durante a prova em
            // andamento ficam null e o JsonIgnore do DTO os remove do payload.
            finalizada ? x.Gabarito : null,
            finalizada ? x.Comentario : null)).ToList();

        return ListarQuestoesResult.ComSucesso(new QuestoesDaTentativaDto(
            tentativa.Id, tentativa.SimuladoId, tentativa.Status, tentativa.TempoSegundos, itens));
    }

    // ========================================================================
    // PUT /api/tentativas/{id}/respostas/{questaoId}?modoEstudo={bool}
    // → 200 / 400 / 403 / 409 (contrato SEM 404: ids inválidos => 400)
    // ========================================================================

    public async Task<SalvarRespostaResult> SalvarRespostaAsync(
        int tentativaId, int questaoId, int usuarioId, bool isAdmin,
        bool? resposta, bool modoEstudo, CancellationToken cancellationToken = default)
    {
        // Transação curta + lock FOR UPDATE na tentativa: serializa auto-saves
        // concorrentes (cliques rápidos/duplos) e protege o UNIQUE do DDL
        // (tentativa_id, questao_id). Mesmo padrão do POST .../tentativas.
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        var tentativa = (await _db.Tentativas
            .FromSqlRaw("SELECT * FROM tentativas WHERE id = {0} FOR UPDATE", tentativaId)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        // O contrato deste endpoint não define 404: referência inexistente é dado inválido (400)
        if (tentativa is null)
            return SalvarRespostaResult.Invalido("Tentativa não encontrada");

        // RN07: aluno só altera as próprias tentativas; Admin acessa todas
        if (tentativa.UsuarioId != usuarioId && !isAdmin)
            return SalvarRespostaResult.Proibido(); // 403

        // RN05 / Anexo II: tentativa finalizada não aceita alterações — nada é
        // escrito e a resposta original é mantida (409 Conflict)
        if (tentativa.Status == StatusTentativa.Finalizada)
            return SalvarRespostaResult.Conflito();

        // A questão precisa existir, pertencer ao simulado da tentativa e estar
        // ativa (RN04: exclusão lógica). Qualquer violação => 400.
        var questao = await _db.Questoes.AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == questaoId
                                   && q.SimuladoId == tentativa.SimuladoId
                                   && q.Ativo, cancellationToken);

        if (questao is null)
            return SalvarRespostaResult.Invalido("Questão inválida para este simulado");

        if (resposta.HasValue)
        {
            // Upsert (RN05: uma resposta por questão, alterável enquanto em andamento)
            var existente = await _db.Respostas
                .FirstOrDefaultAsync(r => r.TentativaId == tentativaId && r.QuestaoId == questaoId, cancellationToken);

            if (existente is null)
                _db.Respostas.Add(new Resposta { TentativaId = tentativaId, QuestaoId = questaoId, Valor = resposta.Value });
            else
                existente.Valor = resposta.Value;

            try
            {
                await _db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
            {
                // Rede de segurança do UNIQUE (corrida fora do lock): converte em atualização
                var gravada = await _db.Respostas
                    .FirstAsync(r => r.TentativaId == tentativaId && r.QuestaoId == questaoId, cancellationToken);
                gravada.Valor = resposta.Value;
                await _db.SaveChangesAsync(cancellationToken);
            }
        }
        else
        {
            // null explícito = deixar em branco: ausência de linha (Bloco 4). Idempotente.
            await _db.Respostas
                .Where(r => r.TentativaId == tentativaId && r.QuestaoId == questaoId)
                .ExecuteDeleteAsync(cancellationToken);
        }

        // Placar seguro para o cartão-resposta (sem correção — RN07 no Prova Real)
        var totalQuestoes = await _db.Questoes
            .CountAsync(q => q.SimuladoId == tentativa.SimuladoId && q.Ativo, cancellationToken);

        var respondidas = await (
            from r in _db.Respostas
            join q in _db.Questoes on r.QuestaoId equals q.Id
            where r.TentativaId == tentativaId && q.Ativo
            select r.Id).CountAsync(cancellationToken);

        await transacao.CommitAsync(cancellationToken);

        return SalvarRespostaResult.ComSucesso(new RespostaSalvaDto(
            questaoId,
            resposta,
            respondidas,
            totalQuestoes - respondidas,
            totalQuestoes,
            // RN07: gabarito/comentário SOMENTE no Modo Estudo (ausentes do JSON no Prova Real)
            modoEstudo ? questao.Gabarito : null,
            modoEstudo ? questao.Comentario : null));
    }

    // ========================================================================
    // DELETE /api/tentativas/{id} → 204 / 403 / 404 / 409 (RF03 — reiniciar)
    // ========================================================================

    public async Task<ReiniciarTentativaStatus> ReiniciarAsync(
        int tentativaId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default)
    {
        // Transação curta + lock FOR UPDATE na tentativa (mesmo padrão do POST
        // .../tentativas e do PUT .../respostas): impede que um auto-save concorrente
        // grave uma resposta entre a remoção das respostas e a da tentativa.
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        var tentativa = (await _db.Tentativas
            .FromSqlRaw("SELECT * FROM tentativas WHERE id = {0} FOR UPDATE", tentativaId)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        if (tentativa is null)
            return ReiniciarTentativaStatus.NaoEncontrada; // 404

        // RN07: aluno só reinicia as próprias tentativas; Admin acessa todas
        if (tentativa.UsuarioId != usuarioId && !isAdmin)
            return ReiniciarTentativaStatus.TentativaAlheia; // 403

        // RN04/RN05: tentativa FINALIZADA é histórico — não se apaga por aqui (409).
        // Para refazer após finalizar, o fluxo é POST /api/simulados/{id}/tentativas.
        if (tentativa.Status == StatusTentativa.Finalizada)
            return ReiniciarTentativaStatus.TentativaFinalizada; // 409

        // RN05: reiniciar apaga as respostas da tentativa em andamento.
        // O DDL já garante ON DELETE CASCADE em respostas.tentativa_id; a remoção
        // explícita documenta a intenção e independe de eventual drift no banco.
        await _db.Respostas
            .Where(r => r.TentativaId == tentativaId)
            .ExecuteDeleteAsync(cancellationToken);

        await _db.Tentativas
            .Where(t => t.Id == tentativaId)
            .ExecuteDeleteAsync(cancellationToken);

        await transacao.CommitAsync(cancellationToken);

        return ReiniciarTentativaStatus.Sucesso; // 204 sem corpo
    }
}