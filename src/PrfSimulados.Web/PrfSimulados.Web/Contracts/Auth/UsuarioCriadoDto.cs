namespace PrfSimulados.Web.Contracts.Auth;

/// <summary>
/// Resposta 201 Created do cadastro. A Spec fixa request/status; o corpo
/// expõe apenas dados públicos do usuário — senha_hash NUNCA é retornado.
/// </summary>
public sealed record UsuarioCriadoDto(
    int Id,
    string Nome,
    string Email,
    string Perfil,
    DateTime CriadoEm);