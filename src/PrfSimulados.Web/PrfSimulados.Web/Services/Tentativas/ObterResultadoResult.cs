using PrfSimulados.Web.Contracts.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

/// <summary>Desfecho da consulta, mapeado para 200/403/404 (Bloco 6).</summary>
public enum ObterResultadoStatus
{
    Sucesso,           // 200 OK
    TentativaAlheia,   // 403 Forbidden (RN07 — nenhum dado é retornado)
    NaoEncontrado      // 404 Not Found (inexistente OU ainda EM_ANDAMENTO)
}

public sealed record ObterResultadoResult(
    ObterResultadoStatus Status,
    ResultadoTentativaDto? Dados = null,
    string? Mensagem = null)
{
    public static ObterResultadoResult ComSucesso(ResultadoTentativaDto dados) =>
        new(ObterResultadoStatus.Sucesso, dados);

    public static ObterResultadoResult Proibido() => new(ObterResultadoStatus.TentativaAlheia);

    public static ObterResultadoResult NaoEncontrado(string mensagem) =>
        new(ObterResultadoStatus.NaoEncontrado, Mensagem: mensagem);
}