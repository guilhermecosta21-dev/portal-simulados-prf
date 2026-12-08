namespace PrfSimulados.Web.Services.Tentativas;

/// <summary>
/// Desfecho do reinício (DELETE /api/tentativas/{id}), mapeado pelo controller
/// para os status do Bloco 6. Sem DTO de dados: 204 No Content não tem corpo.
/// </summary>
public enum ReiniciarTentativaStatus
{
    Sucesso,             // 204 No Content — tentativa EM_ANDAMENTO apagada com as respostas
    TentativaAlheia,     // 403 Forbidden  — RN07: aluno só acessa o que é dele
    NaoEncontrada,       // 404 Not Found
    TentativaFinalizada  // 409 Conflict   — histórico preservado (RN04/RN05);
                         // refazer após finalizar = POST /api/simulados/{id}/tentativas
}