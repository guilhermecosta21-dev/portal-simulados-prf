namespace PrfSimulados.Web.Models.Entities;

/// <summary>Valores válidos de tentativas.status (CHECK no DDL do Bloco 4).</summary>
public static class StatusTentativa
{
    public const string EmAndamento = "EM_ANDAMENTO";
    public const string Finalizada = "FINALIZADA";
}

/// <summary>Mapeia a tabela "tentativas" (Bloco 4 da Spec).</summary>
public class Tentativa
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }
    public int SimuladoId { get; set; }
    public string Status { get; set; } = null!;
    public DateTime IniciadaEm { get; set; }
    public DateTime? FinalizadaEm { get; set; }
    public int TempoSegundos { get; set; }
    public int? Acertos { get; set; }               // nulos até finalizar (Bloco 4)
    public int? Erros { get; set; }
    public int? EmBranco { get; set; }
    public int? NotaLiquida { get; set; }
}