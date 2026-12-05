namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>
/// Resposta 200 OK do GET /api/simulados/{id}. A Spec fixa request/status; o corpo
/// detalha o simulado (dados do Bloco 4) + o status do aluno autenticado (RF02),
/// no mesmo padrão do catálogo. "Publicado" é sempre true para o Aluno (rascunhos
/// retornam 404); para o Admin, expõe o estado real de gestão (RF05).
/// </summary>
public sealed record SimuladoDetalheDto(
    int Id,
    string Titulo,
    string? Descricao,
    string Nivel,
    int QtdQuestoes,
    bool Publicado,
    string StatusAluno,
    int? TentativaId);