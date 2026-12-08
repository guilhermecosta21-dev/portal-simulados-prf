using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// Controller MVC da tela de execução do simulado.
/// Usa attribute routing ([Route]) para funcionar independente de MapControllerRoute.
/// </summary>
[Route("Simulado")]
public class SimuladoController : Controller
{
    // GET /Simulado/1, /Simulado/2, etc.
    [HttpGet("{id:int}")]
    public IActionResult Index(int id)
    {
        ViewBag.SimuladoId = id;
        return View();
    }

    // Fallback sem id também — redireciona ao catálogo
    [HttpGet("")]
    public IActionResult SemId() => RedirectToAction("Index", "Catalogo");
}