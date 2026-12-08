namespace PrfSimulados.Web.Models.Entities;

/// <summary>Mapeia a tabela "disciplinas" (Bloco 4). Matérias do edital.</summary>
public class Disciplina
{
    public int Id { get; set; }
    public string Codigo { get; set; } = null!;  // ex.: PORT, DIR_ADM, RLM (UNIQUE)
    public string Nome { get; set; } = null!;    // ex.: Língua Portuguesa
}