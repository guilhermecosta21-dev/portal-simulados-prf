namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>
/// Corpo do POST /api/simulados (Bloco 6): { "titulo": "", "descricao": "", "nivel": "FACIL" }.
/// NÃO existem campos "qtdQuestoes" nem "publicado" de propósito: a quantidade é
/// derivada do nível (CHECK do DDL / RN04) e todo simulado nasce como rascunho.
/// A validação é centralizada no serviço para mensagens padronizadas (400).
/// </summary>
public sealed class CriarSimuladoRequestDto
{
    public string? Titulo { get; set; }
    public string? Descricao { get; set; }
    public string? Nivel { get; set; }
}