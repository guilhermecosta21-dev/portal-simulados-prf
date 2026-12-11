namespace PrfSimulados.Web.Contracts.Questoes;

/// <summary>
/// Item da listagem administrativa de questões (ADITIVO ao Bloco 6:
/// GET /api/questoes?simuladoId={n}). Exclusivo do Admin (RN02): expõe gabarito
/// e comentário independentemente de tentativa, pois é conteúdo de gestão.
/// Inclui questões INATIVAS (exclusão lógica — RN04) para auditoria do banco.
/// </summary>
public sealed record QuestaoAdminDto(
    int Id,
    int SimuladoId,
    int DisciplinaId,
    string DisciplinaNome,
    int Ordem,
    string Enunciado,
    bool Gabarito,
    string? Comentario,
    bool Ativo);