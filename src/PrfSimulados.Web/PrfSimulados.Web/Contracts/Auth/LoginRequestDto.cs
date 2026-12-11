namespace PrfSimulados.Web.Contracts.Auth;

/// <summary>
/// Corpo da requisição do POST /api/auth/login (Bloco 6): { "email": "", "senha": "" }.
/// Sem anotações [Required] de propósito: o contrato define apenas 200/401,
/// então campos ausentes são tratados como credenciais inválidas (401) no serviço,
/// e não como 400 automático do [ApiController].
/// </summary>
public sealed class LoginRequestDto
{
    public string? Email { get; set; }
    public string? Senha { get; set; }
}