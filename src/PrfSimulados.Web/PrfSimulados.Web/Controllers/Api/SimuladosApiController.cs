using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PrfSimulados.Web.Contracts.Simulados;
using PrfSimulados.Web.Contracts.Tentativas;
using PrfSimulados.Web.Services.Simulados;
using PrfSimulados.Web.Services.Tentativas;

namespace PrfSimulados.Web.Controllers.Api;

/// <summary>
/// API de simulados (Bloco 6 / RF02 / RF03). Em Controllers/Api, separada dos
/// controllers MVC que servem as Views Razor. [Authorize]: o 401 sem token/
/// inválido é gerado pelo middleware JWT Bearer (o contrato exige o header).
/// </summary>
[ApiController]
[Route("api/simulados")]
[Authorize]
[Produces("application/json")]
public sealed class SimuladosApiController : ControllerBase
{
    private readonly ISimuladoService _simuladoService;
    private readonly ITentativaService _tentativaService;

    public SimuladosApiController(ISimuladoService simuladoService, ITentativaService tentativaService)
    {
        _simuladoService = simuladoService;
        _tentativaService = tentativaService;
    }

    /// <summary>GET /api/simulados?nivel=... — catálogo com status do aluno (200 / 401).</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SimuladoCatalogoItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Listar([FromQuery] string? nivel, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var catalogo = await _simuladoService.ListarCatalogoAsync(usuarioId, nivel, cancellationToken);
        return Ok(catalogo);
    }

    /// <summary>GET /api/simulados/{id} — detalha o simulado com status do aluno (200 / 401 / 404).</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(SimuladoDetalheDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Detalhar([FromRoute] int id, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var detalhe = await _simuladoService.DetalharAsync(id, usuarioId, User.IsInRole("Admin"), cancellationToken);

        if (detalhe is null)
            return NotFound(new { mensagem = "Simulado não encontrado" });

        return Ok(detalhe);
    }

    /// <summary>POST /api/simulados/{id}/tentativas — inicia (201) ou retoma (200) tentativa; 404.</summary>
    /// <remarks>
    /// RN05: no máximo 1 EM_ANDAMENTO por aluno/simulado — POST repetido é idempotente
    /// e devolve a mesma tentativa com 200. A constraint {id:int} faz ids não numéricos
    /// caírem em 404 pelo roteamento (o contrato não define 400 aqui).
    /// </remarks>
    [HttpPost("{id:int}/tentativas")]
    [ProducesResponseType(typeof(TentativaIniciadaDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(TentativaIniciadaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> IniciarTentativa([FromRoute] int id, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        var resultado = await _tentativaService.IniciarOuRetomarAsync(
            id, usuarioId, User.IsInRole("Admin"), cancellationToken);

        if (resultado is null)
            return NotFound(new { mensagem = "Simulado não encontrado" });

        // 201 sem Location: a Spec não define GET /api/tentativas/{id} — sem rota inventada.
        return resultado.Retomada
            ? Ok(resultado)
            : StatusCode(StatusCodes.Status201Created, resultado);
    }

    /// <summary>Extrai o id do usuário do claim "sub" (Program.cs: NameClaimType = "sub").</summary>
    private bool TryObterUsuarioId(out int usuarioId)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        return int.TryParse(sub, out usuarioId);
    }
}