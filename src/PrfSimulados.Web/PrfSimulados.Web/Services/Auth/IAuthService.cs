using PrfSimulados.Web.Contracts.Auth;
using PrfSimulados.Web.Services.Auth;

namespace PrfSimulados.Web.Services.Auth;

public interface IAuthService
{
    /// <summary>
    /// Autentica por e-mail/senha (RF01).
    /// Retorna o token JWT em caso de sucesso ou null quando as credenciais
    /// são inválidas (o controller converte null em 401, conforme Bloco 6).
    /// </summary>
    Task<LoginResponseDto?> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default);

    /// <summary>
    /// Cadastra novo usuário com perfil 'Aluno' (RF01 / RN01).
    /// Retorna o resultado tipado que o controller mapeia para 201/400/409.
    /// </summary>
    Task<RegisterResult> RegisterAsync(RegisterRequestDto request, CancellationToken cancellationToken = default);
}