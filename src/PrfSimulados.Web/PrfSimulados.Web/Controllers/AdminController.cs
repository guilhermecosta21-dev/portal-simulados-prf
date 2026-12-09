using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// Controller MVC do painel Admin (Views Razor). Attribute routing explícito —
/// independe de MapControllerRoute. A segurança é da API: os endpoints de gestão
/// exigem [Authorize(Roles = "Admin")] (RN02); sem token/perfil válido a tela
/// exibe acesso restrito e a API responde 401/403.
/// </summary>
[Route("Admin")]
public class AdminController : Controller
{
    // GET /Admin/Questoes — gestão do banco de questões (RF05)
    [HttpGet("Questoes")]
    public IActionResult Questoes() => View();
}