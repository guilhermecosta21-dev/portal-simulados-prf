using PrfSimulados.Web.Contracts.Questoes;

namespace PrfSimulados.Web.Services.Questoes;

/// <summary>Desfecho da atualização, mapeado para 200/400/404 (Bloco 6). O 403 é do [Authorize].</summary>
public enum AtualizarQuestaoStatus
{
    Sucesso,         // 200 OK
    DadosInvalidos,  // 400 Bad Request (campos ou disciplina inexistente)
    NaoEncontrada    // 404 Not Found (questão inexistente)
}

public sealed record AtualizarQuestaoResult(
    AtualizarQuestaoStatus Status,
    QuestaoAtualizadaDto? Dados = null,
    IReadOnlyList<string>? Erros = null)
{
    public static AtualizarQuestaoResult ComSucesso(QuestaoAtualizadaDto dados) =>
        new(AtualizarQuestaoStatus.Sucesso, dados);

    public static AtualizarQuestaoResult Invalido(IReadOnlyList<string> erros) =>
        new(AtualizarQuestaoStatus.DadosInvalidos, Erros: erros);

    public static AtualizarQuestaoResult NaoEncontrado() => new(AtualizarQuestaoStatus.NaoEncontrada);
}