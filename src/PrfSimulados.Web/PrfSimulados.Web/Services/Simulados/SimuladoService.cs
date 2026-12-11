using Microsoft.EntityFrameworkCore;
using PrfSimulados.Web.Contracts.Simulados;
using PrfSimulados.Web.Data;
using PrfSimulados.Web.Models.Entities;
using PrfSimulados.Web.Services.Simulados;

namespace PrfSimulados.Web.Services.Simulados;

/// <summary>Catálogo de simulados (RF02): publicados, filtráveis por nível, com status do aluno.</summary>
public sealed class SimuladoService : ISimuladoService
{
    private readonly AppDbContext _db;

    public SimuladoService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<SimuladoCatalogoItemDto>> ListarCatalogoAsync(
    int usuarioId, string? nivel, bool isAdmin, CancellationToken cancellationToken = default)
    {
        // RN04: o Aluno só vê publicados. RN02: o Admin gerencia tudo, inclusive
        // rascunhos — mesma política já adotada no GET /api/simulados/{id}.
        var consulta = _db.Simulados.AsNoTracking().AsQueryable();
        if (!isAdmin)
            consulta = consulta.Where(s => s.Publicado);

        if (!string.IsNullOrWhiteSpace(nivel))
        {
            var nivelNormalizado = nivel.Trim().ToUpperInvariant();
            consulta = consulta.Where(s => s.Nivel == nivelNormalizado);
            // Nível inexistente => 200 com lista vazia (contrato não define 400)
        }

        var simulados = await consulta.ToListAsync(cancellationToken);
        if (simulados.Count == 0)
            return Array.Empty<SimuladoCatalogoItemDto>();

        var simuladoIds = simulados.Select(s => s.Id).ToList();

        // Contagem de questões ATIVAS por simulado em uma única consulta (sem N+1).
        // Alimenta o selo "X de Y" e a validação de publicação do painel Admin.
        var contagens = await _db.Questoes.AsNoTracking()
            .Where(q => simuladoIds.Contains(q.SimuladoId) && q.Ativo)
            .GroupBy(q => q.SimuladoId)
            .Select(g => new { SimuladoId = g.Key, Total = g.Count() })
            .ToListAsync(cancellationToken);
        var ativasPorSimulado = contagens.ToDictionary(x => x.SimuladoId, x => x.Total);

        // RN07: apenas tentativas do PRÓPRIO usuário autenticado
        var tentativas = await _db.Tentativas.AsNoTracking()
            .Where(t => t.UsuarioId == usuarioId && simuladoIds.Contains(t.SimuladoId))
            .Select(t => new { t.Id, t.SimuladoId, t.Status })
            .ToListAsync(cancellationToken);

        var porSimulado = tentativas
            .GroupBy(t => t.SimuladoId)
            .ToDictionary(g => g.Key, g => g.ToList());

        return simulados
            .OrderBy(s => OrdemDoNivel(s.Nivel))
            .ThenBy(s => s.Id)
            .Select(s =>
            {
                porSimulado.TryGetValue(s.Id, out var doUsuario);

                var emAndamento = doUsuario?.FirstOrDefault(t => t.Status == StatusTentativa.EmAndamento);
                var ultimaFinalizada = doUsuario?
                    .Where(t => t.Status == StatusTentativa.Finalizada)
                    .OrderByDescending(t => t.Id)
                    .FirstOrDefault();

                string status;
                int? tentativaId;

                if (emAndamento is not null) { status = StatusAluno.EmAndamento; tentativaId = emAndamento.Id; }
                else if (ultimaFinalizada is not null) { status = StatusAluno.Concluido; tentativaId = ultimaFinalizada.Id; }
                else { status = StatusAluno.NaoIniciado; tentativaId = null; }

                return new SimuladoCatalogoItemDto(
                    s.Id, s.Titulo, s.Descricao, s.Nivel, s.QtdQuestoes, status, tentativaId,
                    s.Publicado,
                    ativasPorSimulado.TryGetValue(s.Id, out var total) ? total : 0);
            })
            .ToList();
    }

    /// <summary>Ordenação lógica dos níveis (a ordem alfabética do SQL não serve).</summary>
    private static int OrdemDoNivel(string nivel) => nivel switch
    {
        "FACIL" => 0,
        "MEDIO" => 1,
        "DIFICIL" => 2,
        "EXTREMO" => 3,
        _ => 4
    };

    // ========================================================================
    // GET /api/simulados/{id} → 200 / 404 (401 pelo middleware JWT)
    // ========================================================================

    public async Task<SimuladoDetalheDto?> DetalharAsync(
        int id, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default)
    {
        var simulado = await _db.Simulados.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (simulado is null)
            return null; // inexistente => 404

        // RN02 + RN04: rascunho só é visível para o Admin (gestão/RF05).
        // Para o Aluno, tratamos como inexistente (404) — não vazamos a existência
        // de simulados não publicados, e o contrato não define 403 aqui.
        if (!simulado.Publicado && !isAdmin)
            return null;

        var (statusAluno, tentativaId) = await ObterStatusAlunoAsync(usuarioId, id, cancellationToken);

        return new SimuladoDetalheDto(
            simulado.Id,
            simulado.Titulo,
            simulado.Descricao,
            simulado.Nivel,
            simulado.QtdQuestoes,
            simulado.Publicado,
            statusAluno,
            tentativaId);
    }

    /// <summary>
    /// Deriva o status do aluno em UM simulado, apenas com tentativas próprias
    /// (RN07). RN05: no máximo 1 EM_ANDAMENTO — prioridade para retomada;
    /// senão, a última FINALIZADA (mais recente pelo Id); senão, não iniciado.
    /// </summary>
    private async Task<(string Status, int? TentativaId)> ObterStatusAlunoAsync(
        int usuarioId, int simuladoId, CancellationToken cancellationToken)
    {
        var tentativas = await _db.Tentativas.AsNoTracking()
            .Where(t => t.UsuarioId == usuarioId && t.SimuladoId == simuladoId)
            .Select(t => new { t.Id, t.Status })
            .ToListAsync(cancellationToken);

        var emAndamento = tentativas.FirstOrDefault(t => t.Status == StatusTentativa.EmAndamento);
        if (emAndamento is not null)
            return (StatusAluno.EmAndamento, emAndamento.Id);

        var ultimaFinalizada = tentativas
            .Where(t => t.Status == StatusTentativa.Finalizada)
            .OrderByDescending(t => t.Id)
            .FirstOrDefault();

        if (ultimaFinalizada is not null)
            return (StatusAluno.Concluido, ultimaFinalizada.Id);

        return (StatusAluno.NaoIniciado, null);
    }

    // ========================================================================
    // POST /api/simulados → 201 / 400 (RF05 — Admin; 403 resolvido no controller)
    // ========================================================================

    public async Task<CriarSimuladoResult> CriarAsync(
        CriarSimuladoRequestDto request, CancellationToken cancellationToken = default)
    {
        var titulo = request.Titulo?.Trim() ?? string.Empty;
        var descricao = string.IsNullOrWhiteSpace(request.Descricao) ? null : request.Descricao.Trim();
        var nivel = request.Nivel?.Trim().ToUpperInvariant() ?? string.Empty;

        // Limites do DDL (Bloco 4) + níveis válidos. Acumula todos os erros para
        // que o painel Admin exiba a lista completa de uma só vez.
        var erros = new List<string>();

        if (string.IsNullOrWhiteSpace(titulo))
            erros.Add("O título é obrigatório.");
        else if (titulo.Length > 100)
            erros.Add("O título deve ter no máximo 100 caracteres.");

        if (descricao is not null && descricao.Length > 300)
            erros.Add("A descrição deve ter no máximo 300 caracteres.");

        var quantidade = NivelSimulado.QuantidadeQuestoes(nivel);
        if (quantidade is null)
            erros.Add("Nível inválido. Use FACIL, MEDIO, DIFICIL ou EXTREMO.");

        if (erros.Count > 0)
            return CriarSimuladoResult.Invalido(erros);

        var simulado = new Simulado
        {
            Titulo = titulo,
            Descricao = descricao,
            Nivel = nivel,
            QtdQuestoes = quantidade!.Value, // derivada do nível — CHECK do DDL / RN04
            Publicado = false                // nasce rascunho: 0 questões (RN04)
        };

        _db.Simulados.Add(simulado);
        await _db.SaveChangesAsync(cancellationToken);

        return CriarSimuladoResult.ComSucesso(new SimuladoCriadoDto(
            simulado.Id, simulado.Titulo, simulado.Descricao,
            simulado.Nivel, simulado.QtdQuestoes, simulado.Publicado));
    }

    // ========================================================================
    // PUT /api/simulados/{id} → 200 / 400 / 404 (RF05 — Admin; 403 no controller)
    // ========================================================================

    public async Task<AtualizarSimuladoResult> AtualizarAsync(
        int id, AtualizarSimuladoRequestDto request, CancellationToken cancellationToken = default)
    {
        var titulo = request.Titulo?.Trim() ?? string.Empty;
        // PUT é substituição: descrição em branco/null limpa o campo (VARCHAR(300) NULL)
        var descricao = string.IsNullOrWhiteSpace(request.Descricao) ? null : request.Descricao.Trim();

        var erros = new List<string>();

        if (string.IsNullOrWhiteSpace(titulo))
            erros.Add("O título é obrigatório.");
        else if (titulo.Length > 100)
            erros.Add("O título deve ter no máximo 100 caracteres.");

        if (descricao is not null && descricao.Length > 300)
            erros.Add("A descrição deve ter no máximo 300 caracteres.");

        if (request.Publicado is null)
            erros.Add("Informe o campo publicado (true ou false).");

        if (erros.Count > 0)
            return AtualizarSimuladoResult.Invalido(erros);

        // Transação + lock FOR UPDATE: a contagem de questões ativas não pode mudar
        // entre a verificação da RN04 e a gravação (cadastro/inativação concorrentes).
        await using var transacao = await _db.Database.BeginTransactionAsync(cancellationToken);

        var simulado = (await _db.Simulados
            .FromSqlRaw("SELECT * FROM simulados WHERE id = {0} FOR UPDATE", id)
            .ToListAsync(cancellationToken)).FirstOrDefault();

        if (simulado is null)
            return AtualizarSimuladoResult.NaoEncontrado(); // 404

        // RN04: conta apenas questões ATIVAS (exclusão lógica não conta para publicação)
        var questoesAtivas = await _db.Questoes
            .CountAsync(q => q.SimuladoId == id && q.Ativo, cancellationToken);

        if (request.Publicado!.Value && questoesAtivas != simulado.QtdQuestoes)
        {
            // Contrato sem 409: violação de regra de publicação é dado inválido (400).
            // Cenário do Anexo II: simulado com 29 de 30 não pode ser publicado.
            return AtualizarSimuladoResult.Invalido(new[]
            {
                $"Não é possível publicar: o simulado possui {questoesAtivas} de {simulado.QtdQuestoes} " +
                $"questões ativas (nível {simulado.Nivel}). Complete o banco de questões antes de publicar."
            });
        }

        // nivel e qtd_questoes permanecem intactos: não fazem parte deste contrato.
        simulado.Titulo = titulo;
        simulado.Descricao = descricao;
        simulado.Publicado = request.Publicado.Value; // despublicar é sempre permitido

        await _db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);

        return AtualizarSimuladoResult.ComSucesso(new SimuladoAtualizadoDto(
            simulado.Id, simulado.Titulo, simulado.Descricao, simulado.Nivel,
            simulado.QtdQuestoes, simulado.Publicado, questoesAtivas));
    }
}