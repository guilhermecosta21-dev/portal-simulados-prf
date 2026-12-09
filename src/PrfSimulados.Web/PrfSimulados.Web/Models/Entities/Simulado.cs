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

/// <summary>
/// Níveis válidos e a quantidade fixa de questões de cada um
/// (Bloco 4: CHECK ck_simulados_nivel / ck_simulados_nivel_qtd — RN04).
/// </summary>
public static class NivelSimulado
{
    public const string Facil = "FACIL";
    public const string Medio = "MEDIO";
    public const string Dificil = "DIFICIL";
    public const string Extremo = "EXTREMO";

    /// <summary>Retorna a quantidade do nível, ou null se o nível for inválido.</summary>
    public static int? QuantidadeQuestoes(string nivel) => nivel switch
    {
        Facil => 30,
        Medio => 50,
        Dificil => 80,
        Extremo => 120,
        _ => null
    };
}