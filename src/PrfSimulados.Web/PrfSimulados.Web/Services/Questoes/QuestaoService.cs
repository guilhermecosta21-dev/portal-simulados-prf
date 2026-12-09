using Microsoft.EntityFrameworkCore;
using PrfSimulados.Web.Contracts.Questoes;
using PrfSimulados.Web.Data;
using PrfSimulados.Web.Models.Entities;
using PrfSimulados.Web.Services.Questoes;

namespace PrfSimulados.Web.Services.Questoes;

/// <summary>Gestão do banco de questões (RF05 / RN02 / RN04).</summary>
public sealed class QuestaoService : IQuestaoService
{
    private readonly AppDbContext _db;

    public QuestaoService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<CriarQuestaoResult> CriarAsync(
        CriarQuestaoRequestDto request, CancellationToken cancellationToken = default)
    {
        var enunciado = request.Enunciado?.Trim() ?? string.Empty;
        var comentario = string.IsNullOrWhiteSpace(request.Comentario) ? null : request.Comentario.Trim();

        // Validações de campos (Bloco 4: enunciado TEXT Not Null, gabarito Not Null).
        // Acumula os erros para o painel Admin exibir a lista completa.
        var erros = new List<string>();

        if (request.SimuladoId <= 0) erros.Add("Informe o simulado (simuladoId).");
        if (request.DisciplinaId <= 0) erros.Add("Informe a disciplina (disciplinaId).");
        if (string.IsNullOrWhiteSpace(enunciado)) erros.Add("O enunciado é obrigatório.");
        if (request.Gabarito is null) erros.Add("Informe o gabarito (true = Certo, false = Errado).");

        if (erros.Count > 0)
            return CriarQuestaoResult.Invalido(erros);

        // Transação + lock FOR UPDATE no SIMULADO PAI: serializa cadastros concorrentes
        // (garante ordem única) e protege a contagem de ativas usada pela RN04.
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        var simulado = (await _db.Simulados
            .FromSqlRaw("SELECT * FROM simulados WHERE id = {0} FOR UPDATE", request.SimuladoId)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        // Contrato sem 404: referência inexistente é dado inválido (400)
        if (simulado is null)
            return CriarQuestaoResult.Invalido(new[] { "Simulado não encontrado." });

        var disciplina = await _db.Disciplinas.AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == request.DisciplinaId, cancellationToken);

        if (disciplina is null)
            return CriarQuestaoResult.Invalido(new[] { "Disciplina não encontrada." });

        // Próxima ordem do simulado. Considera TODAS as questões (ativas e inativas):
        // o UNIQUE (simulado_id, ordem) do DDL cobre todas as linhas — reutilizar a
        // ordem de uma questão inativada violaria a constraint.
        var ultimaOrdem = await _db.Questoes
            .Where(q => q.SimuladoId == request.SimuladoId)
            .Select(q => (int?)q.Ordem)
            .MaxAsync(cancellationToken) ?? 0;

        var questao = new Questao
        {
            SimuladoId = request.SimuladoId,
            DisciplinaId = request.DisciplinaId,
            Ordem = ultimaOrdem + 1,
            Enunciado = enunciado,
            Gabarito = request.Gabarito!.Value,
            Comentario = comentario,
            Ativo = true // nasce ativa (DDL: padrão 1)
        };

        _db.Questoes.Add(questao);
        await _db.SaveChangesAsync(cancellationToken);

        // RN04: contagem de ATIVAS após o cadastro (cenário "29 → 30 de 30")
        var questoesAtivas = await _db.Questoes
            .CountAsync(q => q.SimuladoId == request.SimuladoId && q.Ativo, cancellationToken);

        // RN04 (2ª cláusula): simulado publicado que deixa de ter exatamente a
        // quantidade do nível volta a rascunho automaticamente.
        if (simulado.Publicado && questoesAtivas != simulado.QtdQuestoes)
        {
            simulado.Publicado = false;
            await _db.SaveChangesAsync(cancellationToken);
        }

        await transacao.CommitAsync(cancellationToken);

        return CriarQuestaoResult.ComSucesso(new QuestaoCriadaDto(
            questao.Id, questao.SimuladoId, questao.DisciplinaId, disciplina.Nome,
            questao.Ordem, questao.Enunciado, questao.Gabarito, questao.Comentario, questao.Ativo,
            questoesAtivas, simulado.QtdQuestoes, simulado.Publicado));
    }

    // ========================================================================
    // PUT /api/questoes/{id} → 200 / 400 / 404 (RF05 — Admin; 403 no controller)
    // ========================================================================

    public async Task<AtualizarQuestaoResult> AtualizarAsync(
        int id, AtualizarQuestaoRequestDto request, CancellationToken cancellationToken = default)
    {
        var enunciado = request.Enunciado?.Trim() ?? string.Empty;
        // PUT é substituição: comentário em branco/null limpa o campo (TEXT Null)
        var comentario = string.IsNullOrWhiteSpace(request.Comentario) ? null : request.Comentario.Trim();

        var erros = new List<string>();

        if (request.DisciplinaId <= 0) erros.Add("Informe a disciplina (disciplinaId).");
        if (string.IsNullOrWhiteSpace(enunciado)) erros.Add("O enunciado é obrigatório.");
        if (request.Gabarito is null) erros.Add("Informe o gabarito (true = Certo, false = Errado).");

        if (erros.Count > 0)
            return AtualizarQuestaoResult.Invalido(erros);

        // Transação + lock na própria questão: dois Admins editando o mesmo item
        // não se atropelam. O lock do pai não é necessário aqui porque a edição
        // não altera a contagem de ativas (RN04 é do POST/DELETE).
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        // ToListAsync sem LINQ adicional: o SQL roda exatamente como escrito.
        // A entidade vem rastreada, então o SaveChanges persiste as alterações.
        var questao = (await _db.Questoes
            .FromSqlRaw("SELECT * FROM questoes WHERE id = {0} FOR UPDATE", id)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        if (questao is null)
            return AtualizarQuestaoResult.NaoEncontrado(); // 404

        var disciplina = await _db.Disciplinas.AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == request.DisciplinaId, cancellationToken);

        // Referência inexistente é dado inválido: o 404 do contrato é da questão da rota
        if (disciplina is null)
            return AtualizarQuestaoResult.Invalido(new[] { "Disciplina não encontrada." });

        // Apenas os campos do contrato. simuladoId, ordem e ativo permanecem intactos.
        questao.DisciplinaId = request.DisciplinaId;
        questao.Enunciado = enunciado;
        questao.Gabarito = request.Gabarito!.Value;
        questao.Comentario = comentario;

        await _db.SaveChangesAsync(cancellationToken);

        // Contexto para o painel Admin (nenhuma regra nova é aplicada aqui)
        var simulado = await _db.Simulados.AsNoTracking()
            .FirstAsync(s => s.Id == questao.SimuladoId, cancellationToken);

        var questoesAtivas = await _db.Questoes
            .CountAsync(q => q.SimuladoId == questao.SimuladoId && q.Ativo, cancellationToken);

        // RN04: histórico preservado — o número de respostas já gravadas informa o
        // impacto da edição. O placar de tentativas FINALIZADAS é imutável (RN05).
        var respostasExistentes = await _db.Respostas
            .CountAsync(r => r.QuestaoId == id, cancellationToken);

        await transacao.CommitAsync(cancellationToken);

        return AtualizarQuestaoResult.ComSucesso(new QuestaoAtualizadaDto(
            questao.Id, questao.SimuladoId, questao.DisciplinaId, disciplina.Nome,
            questao.Ordem, questao.Enunciado, questao.Gabarito, questao.Comentario, questao.Ativo,
            questoesAtivas, simulado.QtdQuestoes, respostasExistentes));
    }

    // ========================================================================
    // DELETE /api/questoes/{id} → 204 / 404 (RF05 — Admin; 403 no controller)
    // Exclusão LÓGICA (RN04) + rebaixamento automático do simulado (RN04)
    // ========================================================================

    public async Task<InativarQuestaoStatus> InativarAsync(
        int id, CancellationToken cancellationToken = default)
    {
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        // 1) Leitura leve (sem lock) apenas para localizar o simulado pai e verificar
        //    a existência. O lock vem em seguida, na ordem correta.
        var referencia = await _db.Questoes.AsNoTracking()
            .Where(q => q.Id == id)
            .Select(q => new { q.Id, q.SimuladoId })
            .FirstOrDefaultAsync(cancellationToken);

        if (referencia is null)
            return InativarQuestaoStatus.NaoEncontrada; // 404

        // 2) Lock no SIMULADO PAI — mesma ordem de travamento do POST /api/questoes
        //    e do PUT /api/simulados/{id}. Evita deadlock e garante que a contagem
        //    de ativas não mude entre a inativação e a verificação da RN04.
        var simulado = (await _db.Simulados
            .FromSqlRaw("SELECT * FROM simulados WHERE id = {0} FOR UPDATE", referencia.SimuladoId)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        if (simulado is null) // defensivo: a FK do DDL garante a existência
            return InativarQuestaoStatus.NaoEncontrada;

        // 3) Leitura rastreada já sob o lock do pai (estado atual e estável)
        var questao = await _db.Questoes.FirstAsync(q => q.Id == id, cancellationToken);

        if (questao.Ativo)
        {
            // RN04: exclusão LÓGICA — jamais DELETE físico. As linhas de "respostas"
            // permanecem intactas, preservando o histórico dos alunos.
            questao.Ativo = false;
            await _db.SaveChangesAsync(cancellationToken);

            var questoesAtivas = await _db.Questoes
                .CountAsync(q => q.SimuladoId == questao.SimuladoId && q.Ativo, cancellationToken);

            // RN04 (2ª cláusula): publicado que deixa de ter a quantidade exata do
            // nível volta a rascunho (ex.: FACIL publicado cai de 30 para 29 ativas).
            if (simulado.Publicado && questoesAtivas != simulado.QtdQuestoes)
            {
                simulado.Publicado = false;
                await _db.SaveChangesAsync(cancellationToken);
            }
        }
        // Já inativa: nada a fazer — DELETE idempotente, mesmo estado final (204).
        // A ordem NÃO é liberada: o UNIQUE (simulado_id, ordem) cobre todas as linhas.

        await transacao.CommitAsync(cancellationToken);

        return InativarQuestaoStatus.Sucesso; // 204 sem corpo
    }
}