namespace PrfSimulados.Web.Models.Entities;

/// <summary>
/// Mapeia a tabela "usuarios" (Bloco 4 da Spec).
/// Usada aqui apenas para leitura no login; o cadastro (register) virá no próximo passo.
/// </summary>
public class Usuario
{
    public int Id { get; set; }
    public string Nome { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string SenhaHash { get; set; } = null!;   // Hash BCrypt — nunca exposto na API
    public string Perfil { get; set; } = null!;      // 'Admin' | 'Aluno' (RN02)
    public DateTime CriadoEm { get; set; }
}