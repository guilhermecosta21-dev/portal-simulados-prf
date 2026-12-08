using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PrfSimulados.Web.Contracts.Simulados;
using PrfSimulados.Web.Services.Simulados;

namespace PrfSimulados.Web.Controllers.Api;

/// <summary>
/// API do catálogo de simulados (Bloco 6 / RF02). Em Controllers/Api, separada
/// dos controllers MVC que servem as Views Razor.
/// [Authorize]: qualquer perfil autenticado pode LER (RN02); o 401 sem
/// token/inválido é gerado pelo middleware JWT Bearer.
/// </summary>
[ApiController]
[Route("api/simulados")]
[Authorize]
[Produces("application/json")]
public sealed class SimuladosApiController : ControllerBase
{
    private readonly ISimuladoService _simuladoService;

    public SimuladosApiController(ISimuladoService simuladoService)
    {
        _simuladoService = simuladoService;
    }

    /// <summary>GET /api/simulados?nivel=FACIL|MEDIO|DIFICIL|EXTREMO — catálogo com status do aluno (200 / 401).</summary>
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
    /// <remarks>
    /// A constraint {id:int} faz ids não numéricos caírem em 404 pelo roteamento:
    /// o contrato deste endpoint define apenas 200/401/404 (sem 400).
    /// </remarks>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(SimuladoDetalheDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Detalhar([FromRoute] int id, CancellationToken cancellationToken)
    {
        if (!TryObterUsuarioId(out var usuarioId))
            return Unauthorized();

        // Perfil via claim "role" (Program.cs: RoleClaimType = "role"; valor 'Admin' do DDL)
        var isAdmin = User.IsInRole("Admin");

        var detalhe = await _simuladoService.DetalharAsync(id, usuarioId, isAdmin, cancellationToken);

        if (detalhe is null)
            return NotFound(new { mensagem = "Simulado não encontrado" });

        return Ok(detalhe);
    }

    /// <summary>
    /// Extrai o id do usuário do claim "sub" do JWT
    /// (Program.cs: MapInboundClaims = false, NameClaimType = "sub").
    /// Token sem identificação válida => 401, dentro do contrato.
    /// </summary>
    private bool TryObterUsuarioId(out int usuarioId)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        return int.TryParse(sub, out usuarioId);
    }
}