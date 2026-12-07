using PrfSimulados.Web.Contracts.Auth;

namespace PrfSimulados.Web.Services.Auth;

/// <summary>Resultado do cadastro, mapeado pelo controller para 201/400/409 (Bloco 6).</summary>
public enum RegisterStatus
{
    Sucesso,          // 201 Created
    DadosInvalidos,   // 400 Bad Request (RN01 / campos obrigatórios)
    EmailJaCadastrado // 409 Conflict   (RN01 / UNIQUE no DDL)
}

public sealed record RegisterResult(
    RegisterStatus Status,
    UsuarioCriadoDto? Usuario = null,
    IReadOnlyList<string>? Erros = null)
{
    public static RegisterResult ComSucesso(UsuarioCriadoDto usuario) =>
        new(RegisterStatus.Sucesso, usuario);

    public static RegisterResult Invalido(IReadOnlyList<string> erros) =>
        new(RegisterStatus.DadosInvalidos, Erros: erros);

    public static RegisterResult Conflito() =>
        new(RegisterStatus.EmailJaCadastrado);
}