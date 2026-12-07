using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// Controller MVC das telas de autenticação (Views Razor).
/// Separado do AuthApiController (Controllers/Api), que serve a API REST.
/// Se este controller já existir no projeto, apenas adicione a action Login.
/// </summary>
public class AuthController : Controller
{
    // GET /Auth/Login — só serve a view; a autenticação acontece via fetch
    // no POST /api/auth/login (Bloco 6), nunca por post de formulário MVC.
    [HttpGet]
    public IActionResult Login() => View();

    // GET /Auth/Register — só serve a view; o cadastro acontece via fetch
    // no POST /api/auth/register (Bloco 6), nunca por post de formulário MVC.
    [HttpGet]
    public IActionResult Register() => View();
}