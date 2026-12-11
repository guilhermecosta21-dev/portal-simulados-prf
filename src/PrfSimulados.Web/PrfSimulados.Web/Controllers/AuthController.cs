using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// Controller MVC das telas de autenticação (Views Razor).
/// Rotas por atributo absolutas: "/" (página inicial do site) e "/Auth/Login"
/// servem a mesma tela de Login. Independe de MapControllerRoute.
/// A autenticação em si acontece via fetch no POST /api/auth/login (Bloco 6).
/// </summary>
public class AuthController : Controller
{
    // GET /  → página inicial do site é o Login (RF01)
    // GET /Auth/Login → mesma tela, rota nominal
    [HttpGet("/")]
    [HttpGet("/Auth/Login")]
    public IActionResult Login() => View();

    // GET /Auth/Register — tela de cadastro
    [HttpGet("/Auth/Register")]
    public IActionResult Register() => View();
}