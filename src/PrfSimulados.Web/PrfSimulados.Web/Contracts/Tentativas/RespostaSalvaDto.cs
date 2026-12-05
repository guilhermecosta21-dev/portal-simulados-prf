using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Tentativas;

/// <summary>
/// Resposta 200 do salvamento automático (RF03). A Spec fixa request/status e diz
/// que "no Modo Estudo retorna também gabarito e comentário" — cumprido à risca.
/// Respondidas/EmBranco/TotalQuestoes alimentam cartão-resposta e placar ao vivo
/// SEM vazar gabarito no Modo Prova Real (acertos/erros ao vivo entregariam a
/// correção de cada item — RN07). Gabarito/Comentario só existem no JSON quando
/// modoEstudo=true; no Prova Real são removidos pelo JsonIgnore (nem como null).
/// </summary>
public sealed record RespostaSalvaDto(
    int QuestaoId,
    bool? Resposta,        // valor salvo; null = ficou em branco (linha removida)
    int Respondidas,       // questões ativas com resposta gravada
    int EmBranco,          // total - respondidas
    int TotalQuestoes,     // questões ativas do simulado (cartão-resposta "X / N")
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? Gabarito,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Comentario);