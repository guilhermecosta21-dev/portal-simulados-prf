namespace PrfSimulados.Web.Services.Questoes;

/// <summary>
/// Desfecho da inativação, mapeado pelo controller para os status do Bloco 6.
/// Sem DTO de dados: 204 No Content não tem corpo. O 403 é resolvido pelo
/// [Authorize(Roles = "Admin")] da classe (RN02).
/// </summary>
public enum InativarQuestaoStatus
{
    Sucesso,        // 204 No Content — questão inativada (ou já estava inativa: idempotente)
    NaoEncontrada   // 404 Not Found
}