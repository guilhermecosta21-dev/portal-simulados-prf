using PrfSimulados.Web.Contracts.Simulados;
using PrfSimulados.Web.Services.Simulados;

namespace PrfSimulados.Web.Services.Simulados;

public interface ISimuladoService
{
    /// <summary>Catálogo de publicados com status do aluno (RF02 / RN04 / RN07).</summary>
    Task<IReadOnlyList<SimuladoCatalogoItemDto>> ListarCatalogoAsync(
        int usuarioId, string? nivel, CancellationToken cancellationToken = default);

    /// <summary>Detalha o simulado; null => 404 (inexistente ou rascunho para não-Admin).</summary>
    Task<SimuladoDetalheDto?> DetalharAsync(
        int id, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>Cria simulado em rascunho; quantidade derivada do nível (RF05 / RN04).</summary>
    Task<CriarSimuladoResult> CriarAsync(
        CriarSimuladoRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>
    /// Atualiza título/descrição e publica/despublica (RF05 / Admin — RN02).
    /// RN04: só publica com exatamente qtd_questoes ATIVAS do nível; caso contrário 400.
    /// </summary>
    Task<AtualizarSimuladoResult> AtualizarAsync(
        int id, AtualizarSimuladoRequestDto request, CancellationToken cancellationToken = default);
}