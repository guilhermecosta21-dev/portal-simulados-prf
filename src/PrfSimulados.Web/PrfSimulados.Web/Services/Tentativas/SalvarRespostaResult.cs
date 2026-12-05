using PrfSimulados.Web.Contracts.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

/// <summary>Desfecho do salvamento, mapeado pelo controller para 200/400/403/409 (Bloco 6).</summary>
public enum SalvarRespostaStatus
{
    Sucesso,             // 200 OK
    DadosInvalidos,      // 400 Bad Request (o contrato deste endpoint NÃO tem 404)
    TentativaAlheia,     // 403 Forbidden (RN07)
    TentativaFinalizada  // 409 Conflict  (RN05 / Anexo II)
}

public sealed record SalvarRespostaResult(
    SalvarRespostaStatus Status,
    RespostaSalvaDto? Dados = null,
    string? Mensagem = null)
{
    public static SalvarRespostaResult ComSucesso(RespostaSalvaDto dados) =>
        new(SalvarRespostaStatus.Sucesso, dados);

    public static SalvarRespostaResult Invalido(string mensagem) =>
        new(SalvarRespostaStatus.DadosInvalidos, Mensagem: mensagem);

    public static SalvarRespostaResult Proibido() => new(SalvarRespostaStatus.TentativaAlheia);

    public static SalvarRespostaResult Conflito() => new(SalvarRespostaStatus.TentativaFinalizada);
}