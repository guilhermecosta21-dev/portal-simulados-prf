using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Questoes;

/// <summary>
/// Corpo do PUT /api/questoes/{id} (Bloco 6):
/// { "disciplinaId": 0, "enunciado": "", "gabarito": true, "comentario": "" }.
/// NÃO existem "simuladoId", "ordem" nem "ativo": a questão não muda de simulado,
/// não é reordenada e não é inativada por este contrato (inativação = DELETE).
/// [JsonRequired] em Gabarito distingue ausência (400) de false explícito (Errado).
/// Comentario null/branco limpa o campo (semântica de PUT — TEXT Null no DDL).
/// </summary>
public sealed class AtualizarQuestaoRequestDto
{
    public int DisciplinaId { get; set; }
    public string? Enunciado { get; set; }

    [JsonRequired]
    public bool? Gabarito { get; set; }

    public string? Comentario { get; set; }
}