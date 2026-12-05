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
        int usuarioId, string? nivel, CancellationToken cancellationToken = default)
    {
        // RN04: somente publicados — rascunhos são exclusivos da gestão Admin
        var consulta = _db.Simulados.AsNoTracking().Where(s => s.Publicado);

        if (!string.IsNullOrWhiteSpace(nivel))
        {
            var nivelNormalizado = nivel.Trim().ToUpperInvariant();
            consulta = consulta.Where(s => s.Nivel == nivelNormalizado);
            // Nível inexistente => 200 com lista vazia (semântica natural do filtro).
            // O contrato do Bloco 6 define apenas 200/401 — não há 400 aqui.
        }

        var simulados = await consulta.ToListAsync(cancellationToken);
        if (simulados.Count == 0)
            return Array.Empty<SimuladoCatalogoItemDto>();

        var simuladoIds = simulados.Select(s => s.Id).ToList();

        // RN07: apenas tentativas do PRÓPRIO usuário autenticado (nunca de terceiros).
        // Consulta única para todos os simulados do catálogo — sem N+1.
        var tentativas = await _db.Tentativas.AsNoTracking()
            .Where(t => t.UsuarioId == usuarioId && simuladoIds.Contains(t.SimuladoId))
            .Select(t => new { t.Id, t.SimuladoId, t.Status })
            .ToListAsync(cancellationToken);

        var porSimulado = tentativas
            .GroupBy(t => t.SimuladoId)
            .ToDictionary(g => g.Key, g => g.ToList());

        return simulados
            .OrderBy(s => OrdemDoNivel(s.Nivel)) // RF02:organizados Fácil → Médio → Difícil → Extremo
            .ThenBy(s => s.Id)
            .Select(s =>
            {
                porSimulado.TryGetValue(s.Id, out var doUsuario);

                // RN05: no máximo 1 EM_ANDAMENTO por simulado — prioridade para retomada.
                var emAndamento = doUsuario?.FirstOrDefault(t => t.Status == StatusTentativa.EmAndamento);
                var ultimaFinalizada = doUsuario?
                    .Where(t => t.Status == StatusTentativa.Finalizada)
                    .OrderByDescending(t => t.Id)
                    .FirstOrDefault();

                string status;
                int? tentativaId;

                if (emAndamento is not null)
                {
                    status = StatusAluno.EmAndamento;
                    tentativaId = emAndamento.Id;
                }
                else if (ultimaFinalizada is not null)
                {
                    status = StatusAluno.Concluido;
                    tentativaId = ultimaFinalizada.Id;
                }
                else
                {
                    status = StatusAluno.NaoIniciado;
                    tentativaId = null;
                }

                return new SimuladoCatalogoItemDto(
                    s.Id, s.Titulo, s.Descricao, s.Nivel, s.QtdQuestoes, status, tentativaId);
            })
            .ToList();
    }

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

    /// <summary>Ordenação lógica dos níveis (a ordem alfabética do SQL não serve).</summary>
    private static int OrdemDoNivel(string nivel) => nivel switch
    {
        "FACIL" => 0,
        "MEDIO" => 1,
        "DIFICIL" => 2,
        "EXTREMO" => 3,
        _ => 4
    };
}