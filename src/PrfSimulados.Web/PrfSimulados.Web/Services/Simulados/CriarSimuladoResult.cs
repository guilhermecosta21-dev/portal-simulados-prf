using PrfSimulados.Web.Contracts.Simulados;

namespace PrfSimulados.Web.Services.Simulados;

/// <summary>Desfecho da criação, mapeado para 201/400 (Bloco 6). O 403 é do [Authorize].</summary>
public enum CriarSimuladoStatus
{
    Sucesso,         // 201 Created
    DadosInvalidos   // 400 Bad Request
}

public sealed record CriarSimuladoResult(
    CriarSimuladoStatus Status,
    SimuladoCriadoDto? Dados = null,
    IReadOnlyList<string>? Erros = null)
{
    public static CriarSimuladoResult ComSucesso(SimuladoCriadoDto dados) =>
        new(CriarSimuladoStatus.Sucesso, dados);

    public static CriarSimuladoResult Invalido(IReadOnlyList<string> erros) =>
        new(CriarSimuladoStatus.DadosInvalidos, Erros: erros);
}