using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Tentativas;

/// <summary>
/// Resposta 200 do GET /api/tentativas/{id}/questoes. A Spec fixa request/status;
/// o corpo entrega as questões na ordem da prova + respostas já marcadas (RF03),
/// com status/tempo da tentativa para a tela (cronômetro e modo revisão).
/// </summary>
public sealed record QuestoesDaTentativaDto(
    int TentativaId,
    int SimuladoId,
    string Status,           // EM_ANDAMENTO | FINALIZADA
    int TempoSegundos,       // cronômetro acumulado (retomada — RF03)
    IReadOnlyList<QuestaoDaTentativaItemDto> Questoes);

/// <summary>
/// Item da lista. RN07: com a tentativa EM_ANDAMENTO, Gabarito e Comentario são
/// null e o JsonIgnore abaixo os REMOVE do JSON (não trafegam nem como null).
/// Com a tentativa FINALIZADA, ambos são liberados para a revisão comentada (RF04).
/// Resposta: true = Certo, false = Errado, null = em branco (sem linha em respostas).
/// DisciplinaId/Nome permitem ao front montar o "Filtrar Matéria" sem endpoint extra.
/// </summary>
public sealed record QuestaoDaTentativaItemDto(
    int Id,
    int Ordem,
    int DisciplinaId,
    string DisciplinaNome,
    string Enunciado,
    bool? Resposta,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? Gabarito,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Comentario);