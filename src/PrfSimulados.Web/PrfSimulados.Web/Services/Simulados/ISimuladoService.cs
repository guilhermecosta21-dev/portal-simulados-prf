using PrfSimulados.Web.Contracts.Simulados;
using PrfSimulados.Web.Services.Simulados;

namespace PrfSimulados.Web.Services.Simulados;

public interface ISimuladoService
{
    /// <summary>
    /// Catálogo (RF02). Aluno: somente publicados. Admin: todos, inclusive
    /// rascunhos (RN02), com contagem de questões ativas para gestão (RN04).
    /// </summary>
    Task<IReadOnlyList<SimuladoCatalogoItemDto>> ListarCatalogoAsync(
        int usuarioId, string? nivel, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>Detalha o simulado; null => 404 (inexistente ou rascunho para não-Admin).</summary>
    Task<SimuladoDetalheDto?> DetalharAsync(
        int id, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>Cria simulado em rascunho; quantidade derivada do nível (RN04).</summary>
    Task<CriarSimuladoResult> CriarAsync(
        CriarSimuladoRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>Atualiza título/descrição e publica/despublica (RN04).</summary>
    Task<AtualizarSimuladoResult> AtualizarAsync(
        int id, AtualizarSimuladoRequestDto request, CancellationToken cancellationToken = default);
}