namespace PrfSimulados.Web.Contracts.Auth;

/// <summary>
/// Resposta 200 OK do login. A Spec fixa o request e os status; o corpo expõe
/// o token JWT (RF01: "armazena o token JWT") e os dados do usuário autenticado.
/// senha_hash NUNCA é retornado (RN07 / boas práticas de segurança).
/// </summary>
public sealed record LoginResponseDto(
    string Token,
    DateTime ExpiraEm,
    UsuarioAutenticadoDto Usuario);

public sealed record UsuarioAutenticadoDto(
    int Id,
    string Nome,
    string Email,
    string Perfil);