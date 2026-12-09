namespace PrfSimulados.Web.Contracts.Questoes;

/// <summary>
/// Resposta 200 OK do PUT /api/questoes/{id}. A Spec fixa request/status; o corpo
/// devolve a questão atualizada + contexto para o painel Admin:
/// - QuestoesAtivas/QtdQuestoes: situação do simulado frente à RN04 (informativo);
/// - RespostasExistentes: quantas respostas de alunos já referenciam o item.
///   O histórico é preservado (RN04); o placar de tentativas FINALIZADAS é imutável
///   (RN05). O painel pode usar este número para alertar o Admin antes de confirmar
///   uma mudança de gabarito.
/// </summary>
public sealed record QuestaoAtualizadaDto(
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
    int RespostasExistentes);