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

    /// <summary>
    /// GET /api/questoes?simuladoId={n} — ADITIVO ao Bloco 6.
    /// Lista todas as questões do simulado (ativas e inativas) com gabarito e
    /// comentário, para o painel de edição do Admin no catálogo (RF05 / RN02).
    /// </summary>
    /// <remarks>
    /// 400: simuladoId ausente/inválido. 404: simulado inexistente.
    /// 403: perfil Aluno (RN02 — o [Authorize(Roles="Admin")] da classe).
    /// Diferente do GET de tentativa, aqui o gabarito é SEMPRE exposto: é conteúdo
    /// de gestão, não prova em andamento (não viola a RN07).
    /// </remarks>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<QuestaoAdminDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ListarPorSimulado(
        [FromQuery] int simuladoId, CancellationToken cancellationToken)
    {
        if (simuladoId <= 0)
            return BadRequest(new { mensagem = "Informe o simuladoId." });

        var dados = await _questaoService.ListarPorSimuladoAsync(simuladoId, cancellationToken);

        if (dados is null)
            return NotFound(new { mensagem = "Simulado não encontrado" });

        return Ok(dados);
    }

    /// <summary>
    /// PATCH /api/questoes/{id} — ADITIVO ao Bloco 6: reativa questão inativada (Admin).
    /// </summary>
    /// <remarks>
    /// RN02: somente 'Admin' ([Authorize(Roles="Admin")] da classe). 400: campo ausente
    /// ou "ativo: false" (para inativar usa-se o DELETE). 404: questão inexistente.
    /// RN04: se a reativação fizer a contagem de ativas sair da quantidade exata do
    /// nível, o simulado publicado volta a rascunho. Idempotente: já ativa => 200.
    /// </remarks>
    [HttpPatch("{id:int}")]
    [ProducesResponseType(typeof(QuestaoAtualizadaDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)] // middleware JWT
    public async Task<IActionResult> Reativar(
        [FromRoute] int id,
        [FromBody] ReativarQuestaoRequestDto? request,
        CancellationToken cancellationToken)
    {
        if (request is null || request.Ativo is null)
            return BadRequest(new { mensagem = "Dados inválidos", erros = new[] { "Informe o campo ativo." } });

        if (request.Ativo.Value == false)
            return BadRequest(new
            {
                mensagem = "Dados inválidos",
                erros = new[] { "Este endpoint destina-se apenas à reativação (ativo: true). Para inativar, utilize DELETE /api/questoes/{id}." }
            });

        var resultado = await _questaoService.ReativarAsync(id, cancellationToken);

        if (resultado is null)
            return NotFound(new { mensagem = "Questão não encontrada" });

        return Ok(resultado);
    }
}