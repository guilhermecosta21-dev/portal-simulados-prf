using PrfSimulados.Web.Contracts.Simulados;

namespace PrfSimulados.Web.Services.Simulados;

/// <summary>Desfecho da atualização, mapeado para 200/400/404 (Bloco 6). O 403 é do [Authorize].</summary>
public enum AtualizarSimuladoStatus
{
    Sucesso,         // 200 OK
    DadosInvalidos,  // 400 Bad Request (inclui tentativa de publicar fora da RN04)
    NaoEncontrado    // 404 Not Found
}

public sealed record AtualizarSimuladoResult(
    AtualizarSimuladoStatus Status,
    SimuladoAtualizadoDto? Dados = null,
    IReadOnlyList<string>? Erros = null)
{
    public static AtualizarSimuladoResult ComSucesso(SimuladoAtualizadoDto dados) =>
        new(AtualizarSimuladoStatus.Sucesso, dados);

    public static AtualizarSimuladoResult Invalido(IReadOnlyList<string> erros) =>
        new(AtualizarSimuladoStatus.DadosInvalidos, Erros: erros);

    public static AtualizarSimuladoResult NaoEncontrado() => new(AtualizarSimuladoStatus.NaoEncontrado);
}