namespace PrfSimulados.Web.Contracts.Questoes;

/// <summary>
/// Resposta 201 Created do POST /api/questoes. A Spec fixa request/status; o corpo
/// devolve a questão criada (com a ordem atribuída) e o estado do simulado pai,
/// para o painel Admin mostrar "X de Y" e se está apto a publicar (RN04).
/// SimuladoPublicado reflete eventual rebaixamento automático a rascunho.
/// </summary>
public sealed record QuestaoCriadaDto(
    int Id,
    int SimuladoId,
    int DisciplinaId,
    string DisciplinaNome,
    int Ordem,
    string Enunciado,
    bool Gabarito,
    string? Comentario,
    bool Ativo,
    int QuestoesAtivas,
    int QtdQuestoes,
    bool SimuladoPublicado);