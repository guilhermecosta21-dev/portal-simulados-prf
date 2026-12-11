namespace PrfSimulados.Web.Contracts.Tentativas;

/// <summary>
/// Resposta 200 do POST /api/tentativas/{id}/finalizar. A Spec fixa request/status;
/// o corpo confirma a consolidação do placar Cebraspe (RN03) gravado em tentativas.
/// O diagnóstico por disciplina (RN06) é do GET /api/tentativas/{id}/resultado.
/// </summary>
public sealed record TentativaFinalizadaDto(
    int Id,
    int SimuladoId,
    string Status,            // sempre FINALIZADA
    DateTime FinalizadaEm,
    int TempoSegundos,        // cronômetro consolidado
    int TotalQuestoes,        // conjunto da prova (ativas + inativadas com resposta — RN04)
    int Acertos,
    int Erros,
    int EmBranco,
    int NotaLiquida);         // acertos − erros