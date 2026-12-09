using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Simulados;

/// <summary>
/// Corpo do PUT /api/simulados/{id} (Bloco 6): { "titulo": "", "descricao": "", "publicado": true }.
/// "nivel" e "qtdQuestoes" NÃO existem no contrato — não são alteráveis aqui.
/// [JsonRequired] em Publicado exige a presença do campo: ausente => 400 do binding
/// (evita despublicar por omissão). Descricao null limpa o campo (semântica de PUT).
/// </summary>
public sealed class AtualizarSimuladoRequestDto
{
    public string? Titulo { get; set; }
    public string? Descricao { get; set; }

    [JsonRequired]
    public bool? Publicado { get; set; }
}