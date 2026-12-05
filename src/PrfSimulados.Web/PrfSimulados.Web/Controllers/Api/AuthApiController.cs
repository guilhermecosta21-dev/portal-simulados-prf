using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PrfSimulados.Web.Contracts.Auth;
using PrfSimulados.Web.Services.Auth;

namespace PrfSimulados.Web.Controllers.Api;

/// <summary>
/// API de autenticação (Bloco 6: /api/auth/login e /api/auth/register).
/// Fica em Controllers/Api, separada dos controllers MVC que servem as Views Razor.
/// </summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public sealed class AuthApiController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthApiController(IAuthService authService)
    {
        _authService = authService;
    }

    /// <summary>POST /api/auth/login — autentica e gera token JWT (200 OK / 401).</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto? request, CancellationToken cancellationToken)
    {
        // Corpo ausente também é credencial inválida (contrato do login só define 200/401)
        var resultado = await _authService.LoginAsync(request ?? new LoginRequestDto(), cancellationToken);

        if (resultado is null)
            return Unauthorized(new { mensagem = "Credenciais inválidas" }); // mensagem exata do Anexo II

        return Ok(resultado);
    }

    /// <summary>POST /api/auth/register — cadastra usuário 'Aluno' (201 Created / 400 / 409).</summary>
    [HttpPost("register")]
    [AllowAnonymous] // cadastro é público (RF01)
    [ProducesResponseType(typeof(UsuarioCriadoDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register([FromBody] RegisterRequestDto? request, CancellationToken cancellationToken)
    {
        // Aqui o contrato prevê 400: corpo ausente cai nas validações de campos
        var resultado = await _authService.RegisterAsync(request ?? new RegisterRequestDto(), cancellationToken);

        return resultado.Status switch
        {
            RegisterStatus.Sucesso =>
                // 201 sem header Location: a Spec não define endpoint GET de usuário,
                // e não devemos inventar rotas fora do Bloco 6.
                StatusCode(StatusCodes.Status201Created, resultado.Usuario),

            RegisterStatus.EmailJaCadastrado =>
                Conflict(new { mensagem = "E-mail já cadastrado" }), // mensagem exata do Anexo II

            _ => BadRequest(new { mensagem = "Dados inválidos", erros = resultado.Erros })
        };
    }
}