namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>
/// Resposta 200 OK do PUT /api/simulados/{id}. A Spec fixa request/status; o corpo
/// devolve o simulado atualizado e a contagem de questões ATIVAS, para o painel
/// Admin exibir "X de Y" e saber se está apto a publicar (RN04).
/// </summary>
public sealed record SimuladoAtualizadoDto(
    int Id,
    string Titulo,
    string? Descricao,
    string Nivel,
    int QtdQuestoes,
    bool Publicado,
    int QuestoesAtivas);