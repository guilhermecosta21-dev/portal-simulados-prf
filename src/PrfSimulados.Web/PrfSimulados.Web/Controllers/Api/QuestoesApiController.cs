using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PrfSimulados.Web.Contracts.Questoes;
using PrfSimulados.Web.Services.Questoes;

namespace PrfSimulados.Web.Controllers.Api;

/// <summary>
/// API de gestão do banco de questões (Bloco 6 / RF05). Em Controllers/Api,
/// separada dos controllers MVC que servem as Views Razor.
/// RN02: todo o recurso é exclusivo do perfil 'Admin' — Aluno autenticado => 403
/// sem gravar nada; sem token => 401 pelo middleware JWT Bearer.
/// </summary>
[ApiController]
[Route("api/questoes")]
[Authorize(Roles = "Admin")]
[Produces("application/json")]
public sealed class QuestoesApiController : ControllerBase
{
    private readonly IQuestaoService _questaoService;

    public QuestoesApiController(IQuestaoService questaoService)
    {
        _questaoService = questaoService;
    }

    /// <summary>POST /api/questoes — cria questão em um simulado (Admin): 201 / 400 / 403.</summary>
    /// <remarks>
    /// A ordem é sequenciada pelo servidor (UNIQUE simulado_id+ordem) e a questão
    /// nasce ativa. Simulado/disciplina inexistentes => 400 (o contrato não define 404).
    /// RN04: se o simulado publicado deixar de ter a quantidade exata do nível, ele
    /// volta a rascunho. 201 sem Location: a Spec não define GET /api/questoes/{id}.
    /// </remarks>
    [HttpPost]
    [ProducesResponseType(typeof(QuestaoCriadaDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> Criar(
        [FromBody] CriarQuestaoRequestDto? request, CancellationToken cancellationToken)
    {
        // Corpo ausente cai nas validações de campos (400), dentro do contrato
        var resultado = await _questaoService.CriarAsync(request ?? new CriarQuestaoRequestDto(), cancellationToken);

        if (resultado.Status == CriarQuestaoStatus.DadosInvalidos)
            return BadRequest(new { mensagem = "Dados inválidos", erros = resultado.Erros });

        return StatusCode(StatusCodes.Status201Created, resultado.Dados);
    }

    /// <summary>PUT /api/questoes/{id} — atualiza questão existente (Admin): 200 / 400 / 403 / 404.</summary>
    /// <remarks>
    /// RN02: somente 'Admin' (Aluno => 403 sem gravar; sem token => 401 do middleware).
    /// O contrato traz apenas disciplinaId, enunciado, gabarito e comentario:
    /// simuladoId, ordem e ativo NÃO são alteráveis (inativação é do DELETE).
    /// Editar conteúdo não muda a contagem de ativas, portanto não afeta a RN04.
    /// O histórico de respostas é preservado e o placar de tentativas finalizadas
    /// permanece imutável (RN04 / RN05).
    /// </remarks>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(QuestaoAtualizadaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> Atualizar(
        [FromRoute] int id,
        [FromBody] AtualizarQuestaoRequestDto? request,
        CancellationToken cancellationToken)
    {
        var resultado = await _questaoService.AtualizarAsync(
            id, request ?? new AtualizarQuestaoRequestDto(), cancellationToken);

        return resultado.Status switch
        {
            AtualizarQuestaoStatus.Sucesso => Ok(resultado.Dados),
            AtualizarQuestaoStatus.NaoEncontrada => NotFound(new { mensagem = "Questão não encontrada" }),
            _ => BadRequest(new { mensagem = "Dados inválidos", erros = resultado.Erros })
        };
    }

    /// <summary>DELETE /api/questoes/{id} — inativa questão (exclusão lógica): 204 / 403 / 404.</summary>
    /// <remarks>
    /// RN02: somente 'Admin' (Aluno => 403 sem gravar; sem token => 401 do middleware).
    /// RN04: exclusão LÓGICA (ativo = 0) — o histórico de respostas é preservado e o
    /// placar de tentativas FINALIZADAS permanece imutável (RN05). Se o simulado
    /// publicado deixar de ter exatamente a quantidade de questões ativas do nível,
    /// volta a rascunho automaticamente. Idempotente: questão já inativa => 204.
    /// </remarks>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT (Header Auth Bearer)
    public async Task<IActionResult> Inativar([FromRoute] int id, CancellationToken cancellationToken)
    {
        var status = await _questaoService.InativarAsync(id, cancellationToken);

        return status == InativarQuestaoStatus.Sucesso
            ? NoContent()                                                   // 204 sem corpo
            : NotFound(new { mensagem = "Questão não encontrada" });        // 404
    }
}