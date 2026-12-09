using PrfSimulados.Web.Contracts.Questoes;

namespace PrfSimulados.Web.Services.Questoes;

/// <summary>Desfecho do cadastro, mapeado para 201/400 (Bloco 6). O 403 é do [Authorize].</summary>
public enum CriarQuestaoStatus
{
    Sucesso,         // 201 Created
    DadosInvalidos   // 400 Bad Request (inclui simulado/disciplina inexistentes — contrato sem 404)
}

public sealed record CriarQuestaoResult(
    CriarQuestaoStatus Status,
    QuestaoCriadaDto? Dados = null,
    IReadOnlyList<string>? Erros = null)
{
    public static CriarQuestaoResult ComSucesso(QuestaoCriadaDto dados) =>
        new(CriarQuestaoStatus.Sucesso, dados);

    public static CriarQuestaoResult Invalido(IReadOnlyList<string> erros) =>
        new(CriarQuestaoStatus.DadosInvalidos, Erros: erros);
}