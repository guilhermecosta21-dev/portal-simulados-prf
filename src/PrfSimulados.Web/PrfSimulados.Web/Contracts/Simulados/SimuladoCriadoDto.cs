namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>
/// Resposta 201 Created do POST /api/simulados. A Spec fixa request/status; o corpo
/// devolve o simulado criado com a quantidade derivada do nível e publicado = false.
/// O header Location aponta para GET /api/simulados/{id} (endpoint existente na Spec).
/// </summary>
public sealed record SimuladoCriadoDto(
    int Id,
    string Titulo,
    string? Descricao,
    string Nivel,
    int QtdQuestoes,
    bool Publicado);