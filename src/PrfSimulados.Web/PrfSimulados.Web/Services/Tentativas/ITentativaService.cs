using PrfSimulados.Web.Contracts.Tentativas;
using PrfSimulados.Web.Services.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

public interface ITentativaService
{
    /// <summary>Inicia (201) ou retoma (200) a tentativa EM_ANDAMENTO — RN05.</summary>
    Task<TentativaIniciadaDto?> IniciarOuRetomarAsync(
        int simuladoId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>Lista questões + respostas marcadas; gabarito só com FINALIZADA (RN07).</summary>
    Task<ListarQuestoesResult> ListarQuestoesAsync(
        int tentativaId, int usuarioId, bool isAdmin,
        int? disciplinaId, CancellationToken cancellationToken = default);

    /// <summary>Salva/altera resposta (upsert). null = branco. Finalizada => 409.</summary>
    Task<SalvarRespostaResult> SalvarRespostaAsync(
        int tentativaId, int questaoId, int usuarioId, bool isAdmin,
        bool? resposta, bool modoEstudo, CancellationToken cancellationToken = default);

    /// <summary>Reinicia: apaga a tentativa EM_ANDAMENTO e suas respostas (RN05).</summary>
    Task<ReiniciarTentativaStatus> ReiniciarAsync(
        int tentativaId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>Finaliza e consolida o placar Cebraspe (RN03). Alheia => 403; demais => 409.</summary>
    Task<FinalizarTentativaResult> FinalizarAsync(
        int tentativaId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>
    /// Boletim + diagnóstico por disciplina (RF04 / RN03 / RN06).
    /// RN07: aluno só acessa resultados próprios (Admin acessa todos) => 403.
    /// Inexistente ou ainda EM_ANDAMENTO => 404 (o contrato não define 409/400).
    /// </summary>
    Task<ObterResultadoResult> ObterResultadoAsync(
        int tentativaId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);
}