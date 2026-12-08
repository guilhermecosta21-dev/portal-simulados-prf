using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// Controller MVC do catálogo (Views Razor). Separado dos controllers de API.
/// A segurança é da API ([Authorize] + JWT Bearer): a view é apenas o "casco" HTML.
/// Sem token válido, o auth.js redireciona ao login após o 401 (cenário RF02).
/// </summary>
public class CatalogoController : Controller
{
    // GET /Catalogo — rota padrão {controller}/{action=Index}; é o destino do pós-login.
    [HttpGet]
    public IActionResult Index() => View();
}