using PrfSimulados.Web.Contracts.Tentativas;
using PrfSimulados.Web.Services.Tentativas;

namespace PrfSimulados.Web.Services.Tentativas;

public interface ITentativaService
{
    /// <summary>
    /// Inicia uma tentativa (201) ou retoma a EM_ANDAMENTO existente (200) — RN05.
    /// Retorna null quando o simulado não existe ou é rascunho para não-Admin
    /// (o controller converte null em 404, conforme Bloco 6).
    /// </summary>
    Task<TentativaIniciadaDto?> IniciarOuRetomarAsync(
        int simuladoId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);

    /// <summary>
    /// Lista as questões da tentativa (filtro opcional por disciplina) com as
    /// respostas já marcadas (RF03). RN07: gabarito/comentário só com a tentativa
    /// FINALIZADA; aluno só acessa tentativas próprias (Admin acessa todas).
    /// </summary>
    Task<ListarQuestoesResult> ListarQuestoesAsync(
        int tentativaId, int usuarioId, bool isAdmin,
        int? disciplinaId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Salva/altera a resposta de uma questão (RN05: upsert enquanto EM_ANDAMENTO).
    /// resposta null = deixar em branco (remove a linha — Bloco 4). modoEstudo
    /// acrescenta gabarito/comentário ao retorno (RN07). Finalizada => 409.
    /// </summary>
    Task<SalvarRespostaResult> SalvarRespostaAsync(
        int tentativaId, int questaoId, int usuarioId, bool isAdmin,
        bool? resposta, bool modoEstudo, CancellationToken cancellationToken = default);

    /// <summary>
    /// Reinicia o simulado: apaga a tentativa EM_ANDAMENTO e suas respostas (RN05).
    /// A confirmação prévia é responsabilidade da UI. Tentativa FINALIZADA => 409
    /// (histórico preservado); alheia => 403; inexistente => 404.
    /// </summary>
    Task<ReiniciarTentativaStatus> ReiniciarAsync(
        int tentativaId, int usuarioId, bool isAdmin, CancellationToken cancellationToken = default);
}