using PrfSimulados.Web.Contracts.Questoes;
using PrfSimulados.Web.Services.Questoes;

namespace PrfSimulados.Web.Services.Questoes;

public interface IQuestaoService
{
    /// <summary>
    /// Cadastra questão em um simulado (RF05 / Admin — RN02). Ordem sequenciada pelo
    /// servidor; nasce ativa. Simulado publicado fora da quantidade exata volta a
    /// rascunho (RN04). Referências/campos inválidos => 400 (contrato sem 404).
    /// </summary>
    Task<CriarQuestaoResult> CriarAsync(
        CriarQuestaoRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>
    /// Atualiza disciplina, enunciado, gabarito e comentário (RF05 / Admin — RN02).
    /// simuladoId, ordem e ativo não são alteráveis. Inexistente => 404; inválido => 400.
    /// </summary>
    Task<AtualizarQuestaoResult> AtualizarAsync(
        int id, AtualizarQuestaoRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>
    /// Inativa a questão — exclusão LÓGICA (RN04), preservando o histórico de respostas.
    /// Se o simulado publicado deixar de ter exatamente a quantidade de questões ativas
    /// do nível, volta a rascunho (RN04). Idempotente: já inativa => 204.
    /// </summary>
    Task<InativarQuestaoStatus> InativarAsync(
        int id, CancellationToken cancellationToken = default);
}