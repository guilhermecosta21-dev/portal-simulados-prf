namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>Status do aluno no simulado, conforme RF02 (não iniciado / em andamento / concluído).</summary>
public static class StatusAluno
{
    public const string NaoIniciado = "NAO_INICIADO";
    public const string EmAndamento = "EM_ANDAMENTO";
    public const string Concluido = "CONCLUIDO";
}

/// <summary>
/// Item do catálogo (GET /api/simulados). A Spec fixa request/status; o corpo
/// expõe os dados do simulado publicado + o status do aluno autenticado.
/// TentativaId aponta a tentativa em andamento (retomar) ou a última concluída
/// (ver resultado); null quando o aluno nunca iniciou o simulado.
/// </summary>
public sealed record SimuladoCatalogoItemDto(
    int Id,
    string Titulo,
    string? Descricao,
    string Nivel,
    int QtdQuestoes,
    string StatusAluno,
    int? TentativaId);