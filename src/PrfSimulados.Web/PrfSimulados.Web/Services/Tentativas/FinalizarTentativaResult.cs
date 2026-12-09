using PrfSimulados.Web.Contracts.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

/// <summary>Desfecho da finalização, mapeado para 200/403/409 (Bloco 6 — sem 404/400).</summary>
public enum FinalizarTentativaStatus
{
    Sucesso,           // 200 OK
    TentativaAlheia,   // 403 Forbidden (RN07)
    Conflito           // 409 Conflict  (já FINALIZADA ou inexistente)
}

public sealed record FinalizarTentativaResult(
    FinalizarTentativaStatus Status,
    TentativaFinalizadaDto? Dados = null,
    string? Mensagem = null)
{
    public static FinalizarTentativaResult ComSucesso(TentativaFinalizadaDto dados) =>
        new(FinalizarTentativaStatus.Sucesso, dados);

    public static FinalizarTentativaResult Proibido() => new(FinalizarTentativaStatus.TentativaAlheia);

    public static FinalizarTentativaResult Conflito(string mensagem) =>
        new(FinalizarTentativaStatus.Conflito, Mensagem: mensagem);
}