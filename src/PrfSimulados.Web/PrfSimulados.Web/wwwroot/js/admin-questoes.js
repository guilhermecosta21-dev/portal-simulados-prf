// ============================================================================
// wwwroot/js/admin-questoes.js — Gestão de Questões (RF05 / Admin).
// ENDPOINT FOCO: DELETE /api/questoes/{id} (Bloco 6: 204 / 403 / 404)
// → exclusão LÓGICA (ativo = 0), histórico de respostas preservado (RN04).
// Fluxos completos: POST criar, PUT editar, DELETE inativar.
// Demais calls: GET /api/simulados (entrada, só publicados),
// GET /api/simulados/{id} (abre rascunhos), PUT /api/simulados/{id}
// (publicar/despublicar — usado também para rebaixamento pós-inativação).
// Bearer via Auth.fetchAutenticado; 401 → login. localStorage SÓ para o token.
// ============================================================================
(function () {
    'use strict';

    const pagina = document.getElementById('pagina-admin-questoes');
    if (!pagina) return;

    const URL_CATALOGO = pagina.dataset.urlCatalogo || '/Catalogo';
    const URL_LOGIN = pagina.dataset.urlLogin || '/Auth/Login';

    if (!window.Auth || !window.Auth.obterToken()) { window.location.href = URL_LOGIN; return; }

    const $ = function (id) { return document.getElementById(id); };
    const api = function (url, opcoes) { return window.Auth.fetchAutenticado(url, opcoes); };

    const estado = {
        simulado: null,
        ativas: null,
        sessao: new Map(),
        editandoId: null,
        salvando: false,
        inativando: false
    };

    const NIVEIS = {
        FACIL: { rotulo: '\u{1F7E2} Fácil', classes: 'bg-green-100 text-green-800 border-green-300' },
        MEDIO: { rotulo: '\u{1F535} Médio', classes: 'bg-blue-100 text-blue-800 border-blue-300' },
        DIFICIL: { rotulo: '\u{1F7E0} Difícil', classes: 'bg-orange-100 text-orange-800 border-orange-300' },
        EXTREMO: { rotulo: '\u{1F534} Extremo', classes: 'bg-red-100 text-red-800 border-red-300' }
    };

    // ------------------------------------------------------ Perfil (UI) ----
    function perfilDoToken() {
        try {
            const payload = window.Auth.obterToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const dados = JSON.parse(atob(payload));
            return dados.role || null;
        } catch (e) { return null; }
    }

    function acessoRestrito() {
        $('carregamento').classList.add('hidden');
        $('conteudo').classList.add('hidden');
        $('painel-restrito').classList.remove('hidden');
    }

    // ------------------------------------------------------------------ UI --
    function mostrarAlerta(tipo, mensagem, extras) {
        extras = extras || {};
        const estilos = {
            sucesso: 'border-green-300 bg-green-50 text-green-800',
            erro: 'border-red-300 bg-red-50 text-red-800',
            aviso: 'border-amber-300 bg-amber-50 text-amber-800'
        };
        $('alerta-admin').className = 'mb-4 rounded-lg border px-4 py-3 text-sm ' + (estilos[tipo] || estilos.erro);
        $('alerta-mensagem').textContent = mensagem;

        const lista = $('alerta-lista');
        lista.replaceChildren();
        if (Array.isArray(extras.erros) && extras.erros.length) {
            extras.erros.forEach(function (e) {
                const li = document.createElement('li');
                li.textContent = String(e);
                lista.appendChild(li);
            });
            lista.classList.remove('hidden');
        } else lista.classList.add('hidden');

        const link = $('alerta-acao');
        if (extras.acao) { link.textContent = extras.acao.texto; link.href = extras.acao.href; link.classList.remove('hidden'); }
        else link.classList.add('hidden');

        $('alerta-retry').classList.toggle('hidden', !extras.comRetry);
    }
    function esconderAlerta() { $('alerta-admin').classList.add('hidden'); }

    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 400: return mensagemApi || 'Dados inválidos. Corrija os campos:';
            case 403: return 'Acesso negado: apenas o perfil Admin pode gerenciar questões (RN02).';
            case 404: return mensagemApi || 'Recurso não encontrado.';
            case 409: return mensagemApi || 'Conflito: operação não permitida no estado atual.';
            default: return 'Erro inesperado. Tente novamente em instantes.';
        }
    }

    async function comTimeout(url, opcoes) {
        const controlador = new AbortController();
        const t = setTimeout(function () { controlador.abort(); }, 15000);
        try { return await api(url, Object.assign({}, opcoes, { signal: controlador.signal })); }
        finally { clearTimeout(t); }
    }
    function mensagemDeExcecao(erro, padrao) {
        if (erro.message === 'Sessão expirada. Faça login novamente.') return erro.message;
        if (erro.name === 'AbortError') return 'A conexão demorou demais. Tente novamente.';
        return padrao;
    }

    function sugerirRebaixamento(qtdAtivas, qtdNivel) {
        const alerta = $('alerta-rebaixar');
        if (estado.simulado && estado.simulado.publicado && qtdAtivas < qtdNivel) {
            $('rebaixar-mensagem').textContent =
                '\u26A0\uFE0F O simulado está PUBLICADO mas tem apenas ' + qtdAtivas + ' de ' + qtdNivel +
                ' questões ativas (RN04). O catálogo não pode exibí-lo corretamente.';
            alerta.classList.remove('hidden');
        } else {
            alerta.classList.add('hidden');
        }
    }

    // ==================== GET /api/simulados (entrada) ======================
    async function carregarCatalogo() {
        esconderAlerta();
        $('carregamento').classList.remove('hidden');
        $('conteudo').classList.add('hidden');
        try {
            const resposta = await comTimeout('/api/simulados');
            const dados = await resposta.json().catch(function () { return null; });
            $('carregamento').classList.add('hidden');

            if (!resposta.ok) {
                mostrarAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem),
                    { comRetry: resposta.status >= 500 });
                if (resposta.status === 403) acessoRestrito();
                return;
            }

            const select = $('select-simulados');
            select.replaceChildren(new Option('Selecione\u2026', ''));
            (Array.isArray(dados) ? dados : []).forEach(function (s) {
                select.appendChild(new Option(s.titulo + ' \u2022 ' + s.nivel + ' (' + s.qtdQuestoes + 'q)', String(s.id)));
            });
            $('conteudo').classList.remove('hidden');
        } catch (erro) {
            $('carregamento').classList.add('hidden');
            mostrarAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao carregar os simulados.'), { comRetry: true });
        }
    }

    async function abrirSimulado(id) {
        if (!Number.isInteger(id) || id <= 0) {
            mostrarAlerta('aviso', 'Informe um ID de simulado válido.'); return;
        }
        esconderAlerta();
        try {
            const resposta = await comTimeout('/api/simulados/' + id);
            const dados = await resposta.json().catch(function () { return null; });
            if (!resposta.ok) {
                mostrarAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem),
                    { acao: resposta.status === 404 ? { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO } : null });
                if (resposta.status === 403) acessoRestrito();
                return;
            }
            estado.simulado = dados;
            estado.ativas = null;
            estado.sessao.clear();
            cancelarEdicao();
            renderizarSimulado();
            renderizarSessao();
            $('cartao-simulado').classList.remove('hidden');
            $('input-simulado-id').value = String(id);
            sugerirRebaixamento(0, dados.qtdQuestoes); // será corrigido após PUT de situação
        } catch (erro) {
            mostrarAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao abrir o simulado.'));
        }
    }

    function renderizarSimulado() {
        const s = estado.simulado;
        if (!s) return;
        const nivel = NIVEIS[s.nivel] || { rotulo: s.nivel, classes: 'bg-slate-100 text-slate-700 border-slate-300' };
        const selo = $('sim-nivel');
        selo.textContent = nivel.rotulo;
        selo.className = 'rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + nivel.classes;

        const badge = $('sim-publicado');
        badge.textContent = s.publicado ? 'PUBLICADO' : 'RASCUNHO';
        badge.className = 'rounded-full px-2.5 py-0.5 text-xs font-semibold ' +
            (s.publicado ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600');

        $('sim-titulo').textContent = s.titulo + ' (#' + s.id + ')';
        $('sim-qtd').textContent = s.qtdQuestoes;
        $('sim-ativas').textContent = estado.ativas === null ? '\u2014' : estado.ativas;
        if (estado.ativas !== null) sugerirRebaixamento(estado.ativas, s.qtdQuestoes);
    }

    async function atualizarSituacao() {
        if (!estado.simulado) return;
        esconderAlerta();
        try {
            const rDet = await comTimeout('/api/simulados/' + estado.simulado.id);
            const det = await rDet.json().catch(function () { return null; });
            if (!rDet.ok) {
                mostrarAlerta('erro', mensagemDeErro(rDet.status, det && det.mensagem));
                if (rDet.status === 403) acessoRestrito();
                return;
            }
            estado.simulado = det;

            // PUT idempotente: único caminho previsto na Spec que devolve a contagem de ativas
            const rPut = await comTimeout('/api/simulados/' + det.id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ titulo: det.titulo, descricao: det.descricao, publicado: det.publicado })
            });
            const atualizado = await rPut.json().catch(function () { return null; });

            if (rPut.ok) {
                estado.ativas = atualizado.questoesAtivas;
                estado.simulado.publicado = atualizado.publicado;
                estado.simulado.titulo = atualizado.titulo;
                estado.simulado.descricao = atualizado.descricao;
                renderizarSimulado();
                mostrarAlerta('sucesso',
                    'Situação atualizada: ' + atualizado.questoesAtivas + ' de ' + atualizado.qtdQuestoes + ' questões ativas.');
            } else if (rPut.status === 400 && atualizado && atualizado.erros) {
                // 400 da RN04: publicado sem a quantidade exata (ex.: após inativação manual)
                estado.simulado.publicado = false; // o servidor manteve rascunho
                renderizarSimulado();
                mostrarAlerta('erro', 'Dados inválidos:', { erros: atualizado.erros });
            } else {
                mostrarAlerta('erro', mensagemDeErro(rPut.status, atualizado && atualizado.mensagem));
                if (rPut.status === 403) acessoRestrito();
            }
        } catch (erro) {
            mostrarAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao atualizar a situação.'));
        }
    }

    async function alterarPublicacao(publicar) {
        if (!estado.simulado) return;
        esconderAlerta();
        try {
            const resposta = await comTimeout('/api/simulados/' + estado.simulado.id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    titulo: estado.simulado.titulo,
                    descricao: estado.simulado.descricao,
                    publicado: publicar
                })
            });
            const dados = await resposta.json().catch(function () { return null; });
            if (!resposta.ok) {
                mostrarAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem),
                    { erros: dados && dados.erros });
                if (resposta.status === 403) acessoRestrito();
                return;
            }
            estado.simulado.publicado = dados.publicado;
            estado.simulado.titulo = dados.titulo;
            estado.simulado.descricao = dados.descricao;
            estado.ativas = dados.questoesAtivas;
            renderizarSimulado();
            mostrarAlerta('sucesso', publicar
                ? 'Simulado publicado! Ele já aparece no catálogo dos alunos.'
                : 'Simulado despublicado (rascunho). O histórico dos alunos é preservado.');
        } catch (erro) {
            mostrarAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao alterar a publicação.'));
        }
    }

    // ==================== POST / PUT /api/questoes ==========================
    function alternarSalvando(ativo) {
        estado.salvando = ativo;
        $('btn-salvar').disabled = ativo || estado.inativando;
        $('btn-spinner').classList.toggle('hidden', !ativo);
        $('btn-salvar').classList.toggle('opacity-70', ativo);
        $('btn-salvar-texto').textContent = ativo
            ? 'Salvando\u2026'
            : (estado.editandoId ? 'Salvar alterações (PUT)' : 'Cadastrar questão (POST)');
    }

    function gabaritoSelecionado() {
        const marcado = document.querySelector('input[name="gabarito"]:checked');
        return marcado ? marcado.value === 'true' : null;
    }

    function cancelarEdicao() {
        estado.editandoId = null;
        $('form-questao').reset();
        $('form-modo').textContent = 'Nova questão (POST)';
        $('form-modo').className = 'rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800';
        $('btn-cancelar-edicao').classList.add('hidden');
        $('btn-salvar-texto').textContent = 'Cadastrar questão';
        $('aviso-edicao').classList.add('hidden');
    }

    function iniciarEdicao(id, dados) {
        estado.editandoId = id;
        $('form-modo').textContent = 'Editando questão #' + id + ' (PUT)';
        $('form-modo').className = 'rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800';
        $('btn-cancelar-edicao').classList.remove('hidden');
        $('btn-salvar-texto').textContent = 'Salvar alterações (PUT)';
        $('aviso-edicao').classList.remove('hidden');

        if (dados) {
            $('input-disciplina').value = dados.disciplinaId;
            $('input-enunciado').value = dados.enunciado;
            $('input-comentario').value = dados.comentario || '';
            const radio = document.querySelector('input[name="gabarito"][value="' + dados.gabarito + '"]');
            if (radio) radio.checked = true;
        } else {
            $('form-questao').reset();
            mostrarAlerta('aviso', 'Editando a questão #' + id + '. Preencha TODOS os campos: o PUT substitui completamente o conteúdo.');
        }
        $('form-questao').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    $('form-questao').addEventListener('submit', async function (evento) {
        evento.preventDefault();
        if (estado.salvando || estado.inativando) return;
        esconderAlerta();

        if (!estado.editandoId && !estado.simulado) {
            mostrarAlerta('aviso', 'Selecione o simulado antes de cadastrar a questão.'); return;
        }

        const disciplinaId = parseInt($('input-disciplina').value, 10);
        const enunciado = $('input-enunciado').value.trim();
        const comentario = $('input-comentario').value.trim();
        const gabarito = gabaritoSelecionado();

        const problemas = [];
        if (!Number.isInteger(disciplinaId) || disciplinaId <= 0) problemas.push('Informe o ID da disciplina.');
        if (!enunciado) problemas.push('O enunciado é obrigatório.');
        if (gabarito === null) problemas.push('Selecione o gabarito (CERTO ou ERRADO).');
        if (problemas.length) { mostrarAlerta('aviso', 'Antes de salvar, verifique:', { erros: problemas }); return; }

        const editando = estado.editandoId;
        const url = editando ? '/api/questoes/' + editando : '/api/questoes';
        const corpo = editando
            ? { disciplinaId: disciplinaId, enunciado: enunciado, gabarito: gabarito, comentario: comentario || null }
            : { simuladoId: estado.simulado.id, disciplinaId: disciplinaId, enunciado: enunciado, gabarito: gabarito, comentario: comentario || null };

        alternarSalvando(true);
        try {
            const resposta = await comTimeout(url, {
                method: editando ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(corpo)
            });
            const dados = await resposta.json().catch(function () { return null; });

            if (!resposta.ok) {
                mostrarAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem),
                    { erros: dados && dados.erros });
                if (resposta.status === 403) acessoRestrito();
                return;
            }

            estado.sessao.set(dados.id, dados);
            estado.ativas = dados.questoesAtivas;
            if (estado.simulado && dados.simuladoId === estado.simulado.id) {
                estado.simulado.publicado = typeof dados.simuladoPublicado === 'boolean'
                    ? dados.simuladoPublicado : estado.simulado.publicado;
            }
            renderizarSimulado();
            renderizarSessao();
            cancelarEdicao();

            const tipoMsg = editando ? 'atualizada' : 'cadastrada';
            mostrarAlerta('sucesso',
                'Questão ' + tipoMsg + ' (#' + dados.id + (dados.ordem ? ', ordem ' + dados.ordem : '') + '). ' +
                dados.questoesAtivas + ' de ' + dados.qtdQuestoes + ' ativas.' +
                (dados.questoesAtivas === dados.qtdQuestoes ? ' Simulado apto a publicar!' : ''));
        } catch (erro) {
            mostrarAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao salvar a questão.'));
        } finally {
            alternarSalvando(false);
        }
    });

    // ==================== DELETE /api/questoes/{id} — FOCO ==================
    function pedirInativacao(id) {
        if (estado.inativando || estado.salvando) return;

        abrirModal({
            titulo: 'Inativar questão #' + id + '?',
            mensagem:
                'Exclusão LÓGICA (RN04): o item deixa de aparecer em novas provas (ativo = 0), ' +
                'mas o histórico de respostas dos alunos é PRESERVADO. Se o simulado publicado ' +
                'deixar de ter a quantidade exata de questões ativas do nível, ele VOLTARÁ A RASCUNHO ' +
                'automaticamente após a operação.',
            textoConfirmar: 'Inativar questão',
            variante: 'perigo',
            aoConfirmar: async function () {
                estado.inativando = true;
                $('btn-inativar-id').disabled = true;
                $('btn-inativar-id').classList.add('opacity-70');
                esconderAlerta();

                try {
                    const resposta = await comTimeout('/api/questoes/' + id, { method: 'DELETE' });

                    if (resposta.status === 204) {
                        // Sem corpo: a contagem precisa ser revalidada via PUT idempotente
                        estado.sessao.delete(id);
                        if (estado.editandoId === id) cancelarEdicao();
                        renderizarSessao();
                        mostrarAlerta('sucesso',
                            'Questão #' + id + ' inativada (ativo = 0). Histórico preservado. Revalidando o simulado\u2026');

                        // RN04: revalida a situação e sugere despublicar se necessário
                        await atualizarSituacao();
                        return;
                    }

                    if (resposta.status === 404) {
                        mostrarAlerta('erro', 'Questão #' + id + ' não encontrada.',
                            { acao: { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO } });
                        return;
                    }
                    if (resposta.status === 403) { acessoRestrito(); return; }

                    const d = await resposta.json().catch(function () { return null; });
                    mostrarAlerta('erro', mensagemDeErro(resposta.status, d && d.mensagem));
                } catch (erro) {
                    mostrarAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao inativar a questão.'));
                } finally {
                    estado.inativando = false;
                    $('btn-inativar-id').disabled = false;
                    $('btn-inativar-id').classList.remove('opacity-70');
                }
            }
        });
    }

    // ------------------------- Lista da sessão -----------------------------
    function renderizarSessao() {
        const tbody = $('lista-sessao');
        tbody.replaceChildren();
        const itens = Array.from(estado.sessao.values()).sort(function (a, b) { return a.ordem - b.ordem; });

        $('sessao-contador').textContent = itens.length + ' item(ns)';
        $('sessao-vazio').classList.toggle('hidden', itens.length > 0);

        itens.forEach(function (q) {
            const tr = document.createElement('tr');
            tr.className = 'border-b border-slate-100 align-top';

            [q.id, q.ordem, q.disciplinaNome].forEach(function (valor) {
                const td = document.createElement('td');
                td.className = 'py-2 pr-3 text-slate-600';
                td.textContent = valor;
                tr.appendChild(td);
            });

            const tdEnun = document.createElement('td');
            tdEnun.className = 'py-2 pr-3 text-slate-700';
            tdEnun.textContent = q.enunciado.length > 90 ? q.enunciado.slice(0, 90) + '\u2026' : q.enunciado;
            tr.appendChild(tdEnun);

            const tdGab = document.createElement('td');
            tdGab.className = 'py-2 pr-3';
            const badge = document.createElement('span');
            badge.className = 'rounded-full px-2 py-0.5 text-xs font-semibold ' +
                (q.gabarito ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800');
            badge.textContent = q.gabarito ? 'CERTO' : 'ERRADO';
            tdGab.appendChild(badge);
            tr.appendChild(tdGab);

            const tdAcoes = document.createElement('td');
            tdAcoes.className = 'py-2 whitespace-nowrap';
            const btnEditar = document.createElement('button');
            btnEditar.type = 'button';
            btnEditar.className = 'mr-2 rounded-lg border border-blue-900 px-2 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50';
            btnEditar.textContent = 'Editar';
            btnEditar.addEventListener('click', function () { iniciarEdicao(q.id, q); });
            const btnInativar = document.createElement('button');
            btnInativar.type = 'button';
            btnInativar.className = 'rounded-lg border border-red-300 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50';
            btnInativar.textContent = 'Inativar';
            btnInativar.addEventListener('click', function () { pedirInativacao(q.id); });
            tdAcoes.appendChild(btnEditar);
            tdAcoes.appendChild(btnInativar);
            tr.appendChild(tdAcoes);

            tbody.appendChild(tr);
        });
    }

    // ----------------------------- Modal -----------------------------------
    let acaoConfirmacao = null;
    let modalOcupado = false;

    function abrirModal(opcoes) {
        $('modal-titulo').textContent = opcoes.titulo;
        $('modal-mensagem').textContent = opcoes.mensagem;
        const btn = $('modal-confirmar');
        btn.textContent = opcoes.textoConfirmar || 'Confirmar';
        btn.className = 'rounded-lg px-4 py-2 text-sm font-semibold text-white ' +
            (opcoes.variante === 'perigo' ? 'bg-red-700 hover:bg-red-600' : 'bg-blue-900 hover:bg-blue-800');
        acaoConfirmacao = opcoes.aoConfirmar;
        $('modal-confirmacao').classList.remove('hidden');
    }
    function fecharModal() {
        if (modalOcupado) return;
        $('modal-confirmacao').classList.add('hidden');
        acaoConfirmacao = null;
    }
    $('modal-cancelar').addEventListener('click', fecharModal);
    $('modal-confirmacao').addEventListener('click', function (e) { if (e.target === this) fecharModal(); });
    $('modal-confirmar').addEventListener('click', async function () {
        if (!acaoConfirmacao || modalOcupado) return;
        modalOcupado = true;
        const btn = $('modal-confirmar'), cancelar = $('modal-cancelar'), texto = btn.textContent;
        btn.disabled = true; cancelar.disabled = true; btn.textContent = 'Aguarde...';
        try { await acaoConfirmacao(); }
        finally {
            btn.disabled = false; cancelar.disabled = false; btn.textContent = texto;
            modalOcupado = false; fecharModal();
        }
    });

    // ----------------------------- Ligações --------------------------------
    $('select-simulados').addEventListener('change', function () {
        if (this.value) abrirSimulado(parseInt(this.value, 10));
    });
    $('btn-abrir-id').addEventListener('click', function () {
        abrirSimulado(parseInt($('input-simulado-id').value, 10));
    });
    $('btn-atualizar-situacao').addEventListener('click', atualizarSituacao);
    $('btn-publicar').addEventListener('click', function () { alterarPublicacao(true); });
    $('btn-despublicar').addEventListener('click', function () { alterarPublicacao(false); });
    $('btn-rebaixar-agora').addEventListener('click', function () { alterarPublicacao(false); });
    $('btn-cancelar-edicao').addEventListener('click', function () { cancelarEdicao(); esconderAlerta(); });
    $('alerta-retry').addEventListener('click', carregarCatalogo);
    $('btn-sair').addEventListener('click', function () { window.Auth.limparToken(); window.location.href = URL_LOGIN; });

    $('referencia-disciplinas').addEventListener('click', function (e) {
        const botao = e.target.closest('[data-disciplina-id]');
        if (botao) $('input-disciplina').value = botao.dataset.disciplinaId;
    });

    $('btn-editar-id').addEventListener('click', function () {
        const id = parseInt($('input-questao-id').value, 10);
        if (!Number.isInteger(id) || id <= 0) { mostrarAlerta('aviso', 'Informe um ID de questão válido.'); return; }
        iniciarEdicao(id, estado.sessao.get(id) || null);
    });
    $('btn-inativar-id').addEventListener('click', function () {
        const id = parseInt($('input-questao-id').value, 10);
        if (!Number.isInteger(id) || id <= 0) { mostrarAlerta('aviso', 'Informe um ID de questão válido.'); return; }
        pedirInativacao(id);
    });

    // ------------------------------------------------------------- Início --
    if (perfilDoToken() !== 'Admin') { acessoRestrito(); return; }
    carregarCatalogo();
})();