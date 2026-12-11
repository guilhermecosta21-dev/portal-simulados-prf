using Microsoft.AspNetCore.Mvc;

namespace PrfSimulados.Web.Controllers;

/// <summary>
/// A home pública do portal é a tela de Login. Qualquer acesso ao controller
/// Home redireciona para lá, evitando duas telas disputando a raiz do site.
/// </summary>
public class HomeController : Controller
{
    [HttpGet("/Home")]
    [HttpGet("/Home/Index")]
    public IActionResult Index() => Redirect("/");
}