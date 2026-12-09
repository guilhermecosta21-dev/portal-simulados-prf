namespace PrfSimulados.Web.Contracts.Tentativas;

/// <summary>Classificação RN06 (o front mapeia para os rótulos da Spec).</summary>
public static class ClassificacaoDesempenho
{
    public const string Melhor = "MELHOR";                    // ≥ 70% — "Melhor Desempenho"
    public const string PrecisaMelhorar = "PRECISA_MELHORAR"; // 50–69% — "Precisa Melhorar"
    public const string Ruim = "RUIM";                        // < 50% — "Desempenho Ruim"
}

/// <summary>
/// Resposta 200 do GET /api/tentativas/{id}/resultado (RF04). A Spec fixa
/// request/status; o corpo entrega o boletim Cebraspe persistido (RN03/RN05)
/// e o diagnóstico por disciplina calculado (RN03/RN06) — sem tabela nova.
/// </summary>
public sealed record ResultadoTentativaDto(
    int TentativaId,
    int SimuladoId,
    string SimuladoTitulo,
    string Nivel,
    DateTime FinalizadaEm,
    int TempoSegundos,
    int TotalQuestoes,
    int Acertos,
    int Erros,
    int EmBranco,
    int NotaLiquida,
    int Aproveitamento,                          // % geral: max(0, nota ÷ total × 100), arredondado
    IReadOnlyList<DiagnosticoDisciplinaDto> Disciplinas);

/// <summary>Item do diagnóstico por disciplina (gráfico Chart.js da tela de Resultado).</summary>
public sealed record DiagnosticoDisciplinaDto(
    int DisciplinaId,
    string Codigo,
    string Nome,
    int TotalQuestoes,
    int Acertos,
    int Erros,
    int EmBranco,
    int NotaLiquida,
    int Aproveitamento,                          // RN03: max(0, nota ÷ total × 100), arredondado
    string Classificacao);                       // RN06: MELHOR | PRECISA_MELHORAR | RUIM