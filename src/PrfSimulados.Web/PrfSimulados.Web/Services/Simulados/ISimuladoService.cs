using PrfSimulados.Web.Contracts.Simulados;

namespace PrfSimulados.Web.Services.Simulados;

public interface ISimuladoService
{
    /// <summary>
    /// Lista simulados publicados (filtro opcional por nível) com o status do
    /// aluno autenticado em cada um (RF02 / RN04 / RN07).
    /// </summary>
    Task<IReadOnlyList<SimuladoCatalogoItemDto>> ListarCatalogoAsync(
        int usuarioId, string? nivel, CancellationToken cancellationToken = default);

    /// <summary>
    /// Detalha um simulado com o status do aluno autenticado.
    /// Retorna null quando o simulado não existe OU é rascunho e o solicitante
    /// não é Admin (o controller converte null em 404, conforme Bloco 6).
    /// </summary>
    Task<SimuladoDetalheDto?> DetalharAsync(
        int id, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);
}