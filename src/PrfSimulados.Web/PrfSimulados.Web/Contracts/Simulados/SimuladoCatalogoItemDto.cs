namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>Status do aluno no simulado, conforme RF02.</summary>
public static class StatusAluno
{
    public const string NaoIniciado = "NAO_INICIADO";
    public const string EmAndamento = "EM_ANDAMENTO";
    public const string Concluido = "CONCLUIDO";
}

/// <summary>
/// Item do catálogo (GET /api/simulados).
/// Aluno: apenas publicados (RN04). Admin: TODOS, incluindo rascunhos (RN02) —
/// por isso o DTO expõe Publicado e QuestoesAtivas, que alimentam os selos
/// "RASCUNHO" e "X de Y ativas" e a aptidão para publicar do painel de edição.
/// </summary>
public sealed record SimuladoCatalogoItemDto(
    int Id,
    string Titulo,
    string? Descricao,
    string Nivel,
    int QtdQuestoes,
    string StatusAluno,
    int? TentativaId,
    bool Publicado,
    int QuestoesAtivas);