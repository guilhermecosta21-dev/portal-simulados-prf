namespace PrfSimulados.Web.Models.Entities;

/// <summary>
/// Mapeia a tabela "respostas" (Bloco 4). Ausência de linha = questão em branco.
/// Obs.: a propriedade chama-se "Valor" porque C# proíbe membro com o mesmo
/// nome da classe (CS0542); o mapeamento aponta para a coluna "resposta".
/// </summary>
public class Resposta
{
    public int Id { get; set; }
    public int TentativaId { get; set; }
    public int QuestaoId { get; set; }

    /// <summary>Coluna "resposta": true = Certo (1), false = Errado (0).</summary>
    public bool Valor { get; set; }
}