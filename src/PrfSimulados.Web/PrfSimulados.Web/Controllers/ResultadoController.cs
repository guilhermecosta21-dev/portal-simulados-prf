using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// Controller MVC da tela de Resultado e Diagnóstico (RF04). Attribute routing
/// explícito (mesma correção aplicada ao SimuladoController) — independe de
/// MapControllerRoute. A segurança é da API ([Authorize] + JWT); sem token
/// válido o auth.js redireciona ao login após o 401.
/// </summary>
[Route("Resultado")]
public class ResultadoController : Controller
{
    // GET /Resultado/{tentativaId} — destino do redirect pós-finalizar e dos
    // cards "Concluído" do catálogo (data-url-resultado).
    [HttpGet("{id:int}")]
    public IActionResult Index(int id)
    {
        ViewBag.TentativaId = id;
        return View();
    }
}