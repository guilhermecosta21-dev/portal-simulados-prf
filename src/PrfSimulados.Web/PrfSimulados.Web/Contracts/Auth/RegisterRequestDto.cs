namespace PrfSimulados.Web.Contracts.Auth;

/// <summary>
/// Corpo da requisição do POST /api/auth/register (Bloco 6):
/// { "nome": "", "email": "", "senha": "" }.
/// O campo "perfil" NÃO existe de propósito: o cadastro público cria sempre
/// um usuário 'Aluno' (RN02). Admin só via seed/gestão interna.
/// A validação (RN01) é centralizada no serviço para mensagens padronizadas.
/// </summary>
public sealed class RegisterRequestDto
{
    public string? Nome { get; set; }
    public string? Email { get; set; }
    public string? Senha { get; set; }
}