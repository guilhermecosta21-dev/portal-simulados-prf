using PrfSimulados.Web.Contracts.Questoes;
using PrfSimulados.Web.Services.Questoes;

namespace PrfSimulados.Web.Services.Questoes;

public interface IQuestaoService
{
    /// <summary>Cadastra questão; ordem sequenciada; nasce ativa (RN04).</summary>
    Task<CriarQuestaoResult> CriarAsync(
        CriarQuestaoRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>Atualiza disciplina, enunciado, gabarito e comentário.</summary>
    Task<AtualizarQuestaoResult> AtualizarAsync(
        int id, AtualizarQuestaoRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>Inativa a questão (exclusão lógica) e rebaixa o simulado se necessário (RN04).</summary>
    Task<InativarQuestaoStatus> InativarAsync(
        int id, CancellationToken cancellationToken = default);

    /// <summary>
    /// ADITIVO ao Bloco 6 — lista TODAS as questões do simulado (ativas e inativas)
    /// com gabarito e comentário, para o painel de edição do Admin (RN02).
    /// Retorna null quando o simulado não existe (=> 404).
    /// </summary>
    Task<IReadOnlyList<QuestaoAdminDto>?> ListarPorSimuladoAsync(
        int simuladoId, CancellationToken cancellationToken = default);

    /// <summary>
    /// ADITIVO ao Bloco 6 — reativa uma questão inativada (exclusão lógica reversa).
    /// Aplica a RN04: se o simulado publicado deixar de ter exatamente a quantidade
    /// de questões ativas do nível, volta a rascunho. Idempotente: já ativa => 200.
    /// Retorna null quando a questão não existe (=> 404).
    /// </summary>
    Task<QuestaoAtualizadaDto?> ReativarAsync(
        int id, CancellationToken cancellationToken = default);
}