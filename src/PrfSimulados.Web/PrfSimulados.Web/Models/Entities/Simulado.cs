namespace PrfSimulados.Web.Models.Entities;

/// <summary>Mapeia a tabela "simulados" (Bloco 4 da Spec).</summary>
public class Simulado
{
    public int Id { get; set; }
    public string Titulo { get; set; } = null!;
    public string? Descricao { get; set; }
    public string Nivel { get; set; } = null!;      // FACIL | MEDIO | DIFICIL | EXTREMO (CHECK no DDL)
    public int QtdQuestoes { get; set; }            // 30 | 50 | 80 | 120 conforme o nível (RN04)
    public bool Publicado { get; set; }             // TINYINT(1): rascunho não aparece no catálogo
}