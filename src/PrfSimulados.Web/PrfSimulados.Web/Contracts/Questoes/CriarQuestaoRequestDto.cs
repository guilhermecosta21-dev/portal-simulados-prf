using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Questoes;

/// <summary>
/// Corpo do POST /api/questoes (Bloco 6):
/// { "simuladoId": 0, "disciplinaId": 0, "enunciado": "", "gabarito": true, "comentario": "" }.
/// NÃO existem "ordem" nem "ativo": a ordem é sequenciada pelo servidor
/// (UNIQUE simulado_id+ordem no DDL) e a questão nasce ativa.
/// [JsonRequired] em Gabarito distingue ausência (400) de false explícito (Errado).
/// </summary>
public sealed class CriarQuestaoRequestDto
{
    public int SimuladoId { get; set; }
    public int DisciplinaId { get; set; }
    public string? Enunciado { get; set; }

    [JsonRequired]
    public bool? Gabarito { get; set; }

    public string? Comentario { get; set; }
}