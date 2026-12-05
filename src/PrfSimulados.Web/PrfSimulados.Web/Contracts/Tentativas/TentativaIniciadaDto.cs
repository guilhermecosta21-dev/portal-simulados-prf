namespace PrfSimulados.Web.Contracts.Tentativas;

/// <summary>
/// Resposta do POST /api/simulados/{id}/tentativas (201 nova / 200 retomada).
/// A Spec fixa request/status; o corpo entrega o que a tela do simulado precisa
/// de imediato: id da tentativa, cronômetro acumulado e progresso (RF03).
/// "Retomada" diferencia os dois fluxos para a UI (ex.: toast "Tentativa retomada").
/// </summary>
public sealed record TentativaIniciadaDto(
    int Id,
    int SimuladoId,
    string Status,          // sempre EM_ANDAMENTO neste endpoint
    DateTime IniciadaEm,
    int TempoSegundos,      // cronômetro continua de onde parou (cenário RF03)
    int Respondidas,        // respostas preservadas na retomada
    int QtdQuestoes,        // total do nível (30/50/80/120) para o cartão-resposta
    bool Retomada);