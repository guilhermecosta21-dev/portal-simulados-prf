using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PrfSimulados.Web.Contracts.Tentativas;
using PrfSimulados.Web.Services.Tentativas;

namespace PrfSimulados.Web.Controllers.Api;

/// <summary>
/// API de tentativas (Bloco 6 / RF03 / RF04). Em Controllers/Api, separada dos
/// controllers MVC que servem as Views Razor. [Authorize]: o 401 sem token/
/// inválido é gerado pelo middleware JWT Bearer (o contrato exige o header).
/// </summary>
[ApiController]
[Route("api/tentativas")]
[Authorize]
[Produces("application/json")]
public sealed class TentativasApiController : ControllerBase
{
    private readonly ITentativaService _tentativaService;

    public TentativasApiController(ITentativaService tentativaService)
    {
        _tentativaService = tentativaService;
    }

    /// <summary>GET /api/tentativas/{id}/questoes?disciplinaId={n} — questões + respostas marcadas (200 / 403 / 404).</summary>
    [HttpGet("{id:int}/questoes")]
    [ProducesResponseType(typeof(QuestoesDaTentativaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> ListarQuestoes(
        [FromRoute] int id, [FromQuery] int? disciplinaId, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var resultado = await _tentativaService.ListarQuestoesAsync(
            id, usuarioId, User.IsInRole("Admin"), disciplinaId, cancellationToken);

        return resultado.Status switch
        {
            ListarQuestoesStatus.Sucesso => Ok(resultado.Dados),
            ListarQuestoesStatus.TentativaAlheia => StatusCode(StatusCodes.Status403Forbidden,
                new { mensagem = "Você não tem permissão para acessar esta tentativa" }),
            _ => NotFound(new { mensagem = "Tentativa não encontrada" })
        };
    }

    /// <summary>PUT /api/tentativas/{id}/respostas/{questaoId}?modoEstudo={bool} — salva/altera resposta (200 / 400 / 403 / 409).</summary>
    /// <remarks>
    /// Contrato SEM 404: tentativa/questão inexistentes ou questão inativa/de outro
    /// simulado => 400. { "resposta": null } = deixar em branco (Bloco 4).
    /// 409 = tentativa FINALIZADA (Anexo II: resposta original mantida).
    /// RN07: gabarito/comentário só no Modo Estudo.
    /// </remarks>
    [HttpPut("{id:int}/respostas/{questaoId:int}")]
    [ProducesResponseType(typeof(RespostaSalvaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> SalvarResposta(
        [FromRoute] int id,
        [FromRoute] int questaoId,
        [FromQuery] bool modoEstudo,
        [FromBody] SalvarRespostaRequestDto request,
        CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var resultado = await _tentativaService.SalvarRespostaAsync(
            id, questaoId, usuarioId, User.IsInRole("Admin"),
            request.Resposta, modoEstudo, cancellationToken);

        return resultado.Status switch
        {
            SalvarRespostaStatus.Sucesso => Ok(resultado.Dados),
            SalvarRespostaStatus.TentativaAlheia => StatusCode(StatusCodes.Status403Forbidden,
                new { mensagem = "Você não tem permissão para acessar esta tentativa" }),
            SalvarRespostaStatus.TentativaFinalizada => Conflict(
                new { mensagem = "Tentativa finalizada não aceita alterações" }),
            _ => BadRequest(new { mensagem = resultado.Mensagem })
        };
    }

    /// <summary>DELETE /api/tentativas/{id} — reinicia o simulado: apaga a tentativa EM_ANDAMENTO (204 / 403 / 404 / 409).</summary>
    /// <remarks>
    /// RN05: as respostas são apagadas junto (CASCADE no DDL + remoção explícita).
    /// A confirmação prévia ("mediante confirmação") é um diálogo da UI — o contrato
    /// não define corpo/flag. 409 = tentativa FINALIZADA (histórico preservado);
    /// para refazer após finalizar, usar POST /api/simulados/{id}/tentativas.
    /// DELETE repetido => 404 (o recurso já não existe), dentro do contrato.
    /// </remarks>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> Reiniciar([FromRoute] int id, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var resultado = await _tentativaService.ReiniciarAsync(
            id, usuarioId, User.IsInRole("Admin"), cancellationToken);

        return resultado switch
        {
            ReiniciarTentativaStatus.Sucesso => NoContent(), // 204 sem corpo
            ReiniciarTentativaStatus.TentativaAlheia => StatusCode(StatusCodes.Status403Forbidden,
                new { mensagem = "Você não tem permissão para acessar esta tentativa" }),
            ReiniciarTentativaStatus.TentativaFinalizada => Conflict(
                new { mensagem = "Tentativa finalizada não pode ser apagada; para refazer, inicie uma nova tentativa" }),
            _ => NotFound(new { mensagem = "Tentativa não encontrada" })
        };
    }

    /// <summary>Extrai o id do usuário do claim "sub" (Program.cs: NameClaimType = "sub").</summary>
    private bool TryObterUsuarioId(out int usuarioId)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        return int.TryParse(sub, out usuarioId);
    }

    /// <summary>POST /api/tentativas/{id}/finalizar — finaliza e calcula a nota líquida (200 / 403 / 409).</summary>
    /// <remarks>
    /// RN03: acerto +1, erro −1, branco 0; nota = acertos − erros. RN05: após FINALIZADA
    /// não aceita alterações (novo finalizar => 409). RN07: aluno só finaliza as próprias.
    /// O contrato NÃO define 404/400: tentativa inexistente também resulta em 409
    /// (estado não permite a transição). O diagnóstico por disciplina (RN06) é do
    /// GET /api/tentativas/{id}/resultado.
    /// </remarks>
    [HttpPost("{id:int}/finalizar")]
    [ProducesResponseType(typeof(TentativaFinalizadaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> Finalizar([FromRoute] int id, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var resultado = await _tentativaService.FinalizarAsync(
            id, usuarioId, User.IsInRole("Admin"), cancellationToken);

        return resultado.Status switch
        {
            FinalizarTentativaStatus.Sucesso => Ok(resultado.Dados),
            FinalizarTentativaStatus.TentativaAlheia => StatusCode(StatusCodes.Status403Forbidden,
                new { mensagem = "Você não tem permissão para acessar esta tentativa" }),
            _ => Conflict(new { mensagem = resultado.Mensagem })
        };
    }

    /// <summary>GET /api/tentativas/{id}/resultado — boletim + diagnóstico por disciplina (200 / 403 / 404).</summary>
    /// <remarks>
    /// RN03: nota líquida = acertos − erros; aproveitamento = max(0, nota ÷ total × 100).
    /// RN06: ≥70% MELHOR, 50–69% PRECISA_MELHORAR, &lt;50% RUIM.
    /// RN07: aluno só acessa resultados próprios (403 sem vazar dados); Admin acessa todos.
    /// Tentativa inexistente ou ainda EM_ANDAMENTO => 404 (contrato sem 409/400).
    /// </remarks>
    [HttpGet("{id:int}/resultado")]
    [ProducesResponseType(typeof(ResultadoTentativaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> ObterResultado([FromRoute] int id, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var resultado = await _tentativaService.ObterResultadoAsync(
            id, usuarioId, User.IsInRole("Admin"), cancellationToken);

        return resultado.Status switch
        {
            ObterResultadoStatus.Sucesso => Ok(resultado.Dados),
            ObterResultadoStatus.TentativaAlheia => StatusCode(StatusCodes.Status403Forbidden,
                new { mensagem = "Você não tem permissão para acessar esta tentativa" }),
            _ => NotFound(new { mensagem = resultado.Mensagem })
        };
    }
}