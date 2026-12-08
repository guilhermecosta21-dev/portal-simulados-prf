using System.Text.Json.Serialization;

namespace PrfSimulados.Web.Contracts.Tentativas;

/// <summary>
/// Corpo do PUT /api/tentativas/{id}/respostas/{questaoId} (Bloco 6): { "resposta": true }.
/// true = Certo | false = Errado | null explícito = em branco (Bloco 4: "ausência de
/// linha = em branco"; no protótipo, clicar de novo na opção desmarca o item).
/// [JsonRequired] exige a PRESENÇA do campo no JSON: corpo {} ou malformado cai no
/// 400 do binding (status previsto no contrato); null explícito é valor válido.
/// </summary>
public sealed class SalvarRespostaRequestDto
{
    [JsonRequired]
    public bool? Resposta { get; set; }
}