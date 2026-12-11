using PrfSimulados.Web.Contracts.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

/// <summary>Desfecho da listagem, mapeado pelo controller para 200/403/404 (Bloco 6).</summary>
public enum ListarQuestoesStatus
{
    Sucesso,           // 200 OK
    TentativaAlheia,   // 403 Forbidden (RN07: aluno só acessa o que é dele)
    NaoEncontrada      // 404 Not Found
}

public sealed record ListarQuestoesResult(
    ListarQuestoesStatus Status,
    QuestoesDaTentativaDto? Dados = null)
{
    public static ListarQuestoesResult ComSucesso(QuestoesDaTentativaDto dados) =>
        new(ListarQuestoesStatus.Sucesso, dados);

    public static ListarQuestoesResult Proibido() => new(ListarQuestoesStatus.TentativaAlheia);

    public static ListarQuestoesResult NaoEncontrado() => new(ListarQuestoesStatus.NaoEncontrada);
}