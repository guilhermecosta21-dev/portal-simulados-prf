namespace PrfSimulados.Web.Models.Entities;

/// <summary>Mapeia a tabela "questoes" (Bloco 4). Item de julgamento Certo/Errado.</summary>
public class Questao
{
    public int Id { get; set; }
    public int SimuladoId { get; set; }
    public int DisciplinaId { get; set; }
    public int Ordem { get; set; }              // UNIQUE (simulado_id, ordem) no DDL
    public string Enunciado { get; set; } = null!;
    public bool Gabarito { get; set; }          // 1 = Certo, 0 = Errado — NUNCA exposto em prova em andamento (RN07)
    public string? Comentario { get; set; }
    public bool Ativo { get; set; }             // exclusão lógica (RN04)
}