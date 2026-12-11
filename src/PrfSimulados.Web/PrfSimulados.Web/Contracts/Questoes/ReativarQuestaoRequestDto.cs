using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Questoes;

/// <summary>
/// Corpo do PATCH /api/questoes/{id} (ADITIVO ao Bloco 6): { "ativo": true }.
/// Destina-se APENAS à reativação. Para inativar, usa-se DELETE /api/questoes/{id}.
/// [JsonRequired] distingue ausência do campo (400) de um valor explícito.
/// </summary>
public sealed class ReativarQuestaoRequestDto
{
    [JsonRequired]
    public bool? Ativo { get; set; }
}