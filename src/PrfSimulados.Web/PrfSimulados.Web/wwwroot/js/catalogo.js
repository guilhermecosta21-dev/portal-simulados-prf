// ============================================================================
// wwwroot/js/catalogo.js — Catálogo (RF02) + edição Admin (RF05).
// Aluno: só publicados, com status e progresso. Admin: TODOS (inclusive
// rascunhos) + painel de edição de dados e questões (gabarito/comentário).
// Endpoints: GET /api/simulados, GET /api/simulados/{id}, PUT /api/simulados/{id},
// GET /api/questoes?simuladoId= (ADITIVO ao Bloco 6), POST /api/questoes,
// PUT /api/questoes/{id}, DELETE /api/questoes/{id}.
// Bearer via Auth.fetchAutenticado; 401 → login. localStorage SÓ o token.
// ============================================================================
(function () {
    'use strict';

    const grid = document.getElementById('grid-simulados');
    if (!grid) return;

    const URL_SIMULADO = grid.dataset.urlSimulado || '/Simulado/{id}';
    const URL_RESULTADO = grid.dataset.urlResultado || '/Resultado/{id}';

    if (!window.Auth || !window.Auth.obterToken()) { window.location.href = '/Auth/Login'; return; }

    const $ = function (id) { return document.getElementById(id); };
    const api = function (url, opcoes) { return window.Auth.fetchAutenticado(url, opcoes); };

    // Perfil lido do payload do JWT apenas para ORIENTAR a UI; a autoridade é o
    // servidor ([Authorize(Roles="Admin")] → 403).
    function perfilDoToken() {
        try {
            const p = window.Auth.obterToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            return JSON.parse(atob(p)).role || null;
        } catch (e) { return null; }
    }

    const NIVEIS_VALIDOS = ['', 'FACIL', 'MEDIO', 'DIFICIL', 'EXTREMO'];
    const estado = {
        isAdmin: perfilDoToken() === 'Admin',
        nivelAtual: (new URLSearchParams(location.search).get('nivel') || '').toUpperCase(),
        carregando: false,
        editor: { simulado: null, ativas: 0, questoes: [], editandoId: null, salvando: false }
    };
    if (!NIVEIS_VALIDOS.includes(estado.nivelAtual)) estado.nivelAtual = '';

    const NIVEIS = {
        FACIL: { rotulo: '\u{1F7E2} Fácil', classes: 'bg-green-100 text-green-800 border-green-300' },
        MEDIO: { rotulo: '\u{1F535} Médio', classes: 'bg-blue-100 text-blue-800 border-blue-300' },
        DIFICIL: { rotulo: '\u{1F7E0} Difícil', classes: 'bg-orange-100 text-orange-800 border-orange-300' },
        EXTREMO: { rotulo: '\u{1F534} Extremo', classes: 'bg-red-100 text-red-800 border-red-300' }
    };
    const STATUS = {
        NAO_INICIADO: { rotulo: 'Não iniciado', classes: 'bg-slate-100 text-slate-600', acao: 'Iniciar simulado', acaoClasses: 'bg-blue-900 hover:bg-blue-800' },
        EM_ANDAMENTO: { rotulo: 'Em andamento', classes: 'bg-amber-100 text-amber-800', acao: 'Retomar simulado', acaoClasses: 'bg-amber-600 hover:bg-amber-500' },
        CONCLUIDO: { rotulo: 'Concluído', classes: 'bg-green-100 text-green-800', acao: 'Ver resultado', acaoClasses: 'bg-green-700 hover:bg-green-600' }
    };
    const CHIP_BASE = 'filtro-chip rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ';

    // ----------------------------------------------------------- helpers --
    async function comTimeout(url, opcoes) {
        const c = new AbortController();
        const t = setTimeout(function () { c.abort(); }, 15000);
        try { return await api(url, Object.assign({}, opcoes, { signal: c.signal })); }
        finally { clearTimeout(t); }
    }
    function msgErro(status, apiMsg) {
        switch (status) {
            case 400: return apiMsg || 'Dados inválidos. Verifique os campos:';
            case 403: return 'Acesso negado: apenas o perfil Admin pode gerenciar simulados e questões (RN02).';
            case 404: return apiMsg || 'Recurso não encontrado.';
            case 409: return apiMsg || 'Conflito: operação não permitida no estado atual.';
            default: return 'Erro inesperado. Tente novamente em instantes.';
        }
    }
    function msgExcecao(e, padrao) {
        if (e.message === 'Sessão expirada. Faça login novamente.') return e.message;
        if (e.name === 'AbortError') return 'A conexão demorou demais. Tente novamente.';
        return padrao;
    }
    function json(url, metodo, corpo) {
        return comTimeout(url, {
            method: metodo,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(corpo)
        });
    }

    // ==================================================== LISTAGEM (GET)
    function mostrarErro(msg) { $('alerta-mensagem').textContent = msg; $('alerta-catalogo').classList.remove('hidden'); }
    function esconderErro() { $('alerta-catalogo').classList.add('hidden'); }

    function atualizarChips() {
        document.querySelectorAll('.filtro-chip').forEach(function (chip) {
            const ativo = (chip.dataset.nivel || '') === estado.nivelAtual;
            chip.className = CHIP_BASE + (ativo ? 'bg-blue-900 text-white border-blue-900'
                : 'bg-white text-slate-600 border-slate-300 hover:border-blue-700 hover:text-blue-800');
            chip.setAttribute('aria-pressed', String(ativo));
        });
    }

    function montarCard(item) {
        const card = $('template-card').content.cloneNode(true);
        const nivel = NIVEIS[item.nivel] || { rotulo: item.nivel, classes: 'bg-slate-100 text-slate-700 border-slate-300' };
        const status = STATUS[item.statusAluno] || STATUS.NAO_INICIADO;

        const elNivel = card.querySelector('[data-campo="nivel"]');
        elNivel.textContent = nivel.rotulo;
        elNivel.className += ' ' + nivel.classes;

        card.querySelector('[data-campo="titulo"]').textContent = item.titulo;
        card.querySelector('[data-campo="descricao"]').textContent = item.descricao || 'Sem descrição.';
        card.querySelector('[data-campo="qtd"]').textContent = item.qtdQuestoes;

        const acao = card.querySelector('[data-campo="acao"]');
        const editar = card.querySelector('[data-campo="editar"]');
        const elStatus = card.querySelector('[data-campo="status"]');

        if (estado.isAdmin) {
            // Admin: selo de publicação + contagem de ativas + botão Editar
            const pub = card.querySelector('[data-campo="publicado"]');
            pub.textContent = item.publicado ? 'PUBLICADO' : 'RASCUNHO';
            pub.className = 'rounded-full px-2.5 py-0.5 text-xs font-semibold ' +
                (item.publicado ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700');

            const ativas = card.querySelector('[data-campo="ativas"]');
            const apto = item.questoesAtivas === item.qtdQuestoes;
            ativas.textContent = item.questoesAtivas + ' de ' + item.qtdQuestoes + ' questões ativas' +
                (apto ? ' \u2022 apto a publicar' : ' \u2022 incompleto (RN04)');
            ativas.className = 'mt-1 text-xs font-semibold ' + (apto ? 'text-green-700' : 'text-amber-700');

            acao.classList.add('hidden');
            editar.classList.remove('hidden');
            editar.addEventListener('click', function () { abrirEditor(item.id); });

            elStatus.classList.add('hidden'); // status do aluno não é relevante na gestão
        } else {
            elStatus.textContent = status.rotulo;
            elStatus.className += ' ' + status.classes;
            acao.textContent = status.acao;
            acao.className += ' ' + status.acaoClasses;
            acao.href = (item.statusAluno === 'CONCLUIDO' && item.tentativaId != null)
                ? URL_RESULTADO.replace('{id}', item.tentativaId)
                : URL_SIMULADO.replace('{id}', item.id);
        }
        return card;
    }

    function atualizarResumo(itens) {
        const total = itens.length;
        if (estado.isAdmin) {
            const publicados = itens.filter(function (i) { return i.publicado; }).length;
            const aptos = itens.filter(function (i) { return i.questoesAtivas === i.qtdQuestoes; }).length;
            $('resumo-1-label').textContent = 'Simulados (todos)';
            $('resumo-2-label').textContent = 'Publicados';
            $('resumo-3-label').textContent = 'Rascunhos';
            $('resumo-4-label').textContent = 'Aptos a publicar';
            $('resumo-1-valor').textContent = total;
            $('resumo-2-valor').textContent = publicados;
            $('resumo-3-valor').textContent = total - publicados;
            $('resumo-4-valor').textContent = aptos;
            const pct = total ? Math.round(publicados / total * 100) : 0;
            $('texto-progresso-label').textContent = 'Publicação (publicados nesta lista)';
            $('texto-progresso').textContent = publicados + ' de ' + total + ' publicados (' + pct + '%)';
            $('barra-progresso').style.width = pct + '%';
        } else {
            const concluidos = itens.filter(function (i) { return i.statusAluno === 'CONCLUIDO'; }).length;
            const andamento = itens.filter(function (i) { return i.statusAluno === 'EM_ANDAMENTO'; }).length;
            $('resumo-1-label').textContent = 'Exibidos';
            $('resumo-2-label').textContent = 'Concluídos';
            $('resumo-3-label').textContent = 'Em andamento';
            $('resumo-4-label').textContent = 'Não iniciados';
            $('resumo-1-valor').textContent = total;
            $('resumo-2-valor').textContent = concluidos;
            $('resumo-3-valor').textContent = andamento;
            $('resumo-4-valor').textContent = total - concluidos - andamento;
            const pct = total ? Math.round(concluidos / total * 100) : 0;
            $('texto-progresso-label').textContent = 'Progresso (concluídos nesta lista)';
            $('texto-progresso').textContent = concluidos + ' de ' + total + ' concluídos (' + pct + '%)';
            $('barra-progresso').style.width = pct + '%';
        }
    }

    function renderizar(itens) {
        grid.replaceChildren();
        grid.setAttribute('aria-busy', 'false');
        atualizarResumo(itens);

        if (!itens.length) {
            $('mensagem-vazio').textContent = estado.nivelAtual
                ? 'Nenhum simulado neste nível ainda.'
                : (estado.isAdmin ? 'Nenhum simulado cadastrado.' : 'Nenhum simulado publicado no momento.');
            $('btn-ver-todos').classList.toggle('hidden', !estado.nivelAtual);
            $('estado-vazio').classList.remove('hidden');
            return;
        }
        $('estado-vazio').classList.add('hidden');
        const frag = document.createDocumentFragment();
        itens.forEach(function (i) { frag.appendChild(montarCard(i)); });
        grid.appendChild(frag);
    }

    async function carregar() {
        if (estado.carregando) return;
        estado.carregando = true;
        esconderErro();
        $('estado-vazio').classList.add('hidden');
        grid.replaceChildren();
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 6; i++) frag.appendChild($('template-skeleton').content.cloneNode(true));
        grid.appendChild(frag);
        grid.setAttribute('aria-busy', 'true');

        const url = '/api/simulados' + (estado.nivelAtual ? '?nivel=' + encodeURIComponent(estado.nivelAtual) : '');
        try {
            const r = await comTimeout(url);
            const dados = await r.json().catch(function () { return null; });
            if (r.ok) renderizar(Array.isArray(dados) ? dados : []);
            else {
                grid.replaceChildren(); grid.setAttribute('aria-busy', 'false');
                atualizarResumo([]);
                mostrarErro(msgErro(r.status, dados && dados.mensagem));
            }
        } catch (e) {
            grid.replaceChildren(); grid.setAttribute('aria-busy', 'false');
            atualizarResumo([]);
            mostrarErro(msgExcecao(e, 'Não foi possível conectar ao servidor.'));
        } finally { estado.carregando = false; }
    }

    function definirFiltro(nivel) {
        if (estado.carregando || nivel === estado.nivelAtual) return;
        estado.nivelAtual = nivel;
        atualizarChips();
        const p = new URLSearchParams(location.search);
        if (nivel) p.set('nivel', nivel); else p.delete('nivel');
        history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
        carregar();
    }

    // ============================================ PAINEL DE EDIÇÃO (Admin)
    function alertaEditor(tipo, mensagem, erros) {
        const estilos = {
            sucesso: 'border-green-300 bg-green-50 text-green-800',
            erro: 'border-red-300 bg-red-50 text-red-800',
            aviso: 'border-amber-300 bg-amber-50 text-amber-800'
        };
        $('editor-alerta').className = 'mx-5 mt-4 rounded-lg border px-4 py-3 text-sm ' + (estilos[tipo] || estilos.erro);
        $('editor-alerta-msg').textContent = mensagem;
        const ul = $('editor-alerta-lista');
        ul.replaceChildren();
        if (Array.isArray(erros) && erros.length) {
            erros.forEach(function (e) { const li = document.createElement('li'); li.textContent = String(e); ul.appendChild(li); });
            ul.classList.remove('hidden');
        } else ul.classList.add('hidden');
    }
    function esconderAlertaEditor() { $('editor-alerta').classList.add('hidden'); }

    function selecionarAba(aba) {
        const dados = aba === 'dados';
        $('painel-dados').classList.toggle('hidden', !dados);
        $('painel-questoes').classList.toggle('hidden', dados);
        $('aba-dados').className = 'rounded-lg px-4 py-2 text-sm font-semibold ' +
            (dados ? 'bg-blue-900 text-white' : 'border border-slate-300 text-slate-600 hover:bg-slate-50');
        $('aba-questoes').className = 'rounded-lg px-4 py-2 text-sm font-semibold ' +
            (!dados ? 'bg-blue-900 text-white' : 'border border-slate-300 text-slate-600 hover:bg-slate-50');
    }

    function renderizarCabecalhoEditor() {
        const s = estado.editor.simulado;
        if (!s) return;
        const nivel = NIVEIS[s.nivel] || { rotulo: s.nivel, classes: 'bg-slate-100 text-slate-700 border-slate-300' };
        const nv = $('editor-nivel');
        nv.textContent = nivel.rotulo;
        nv.className = 'rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + nivel.classes;

        const pub = $('editor-publicado');
        pub.textContent = s.publicado ? 'PUBLICADO' : 'RASCUNHO';
        pub.className = 'rounded-full px-2.5 py-0.5 text-xs font-semibold ' +
            (s.publicado ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700');

        $('editor-titulo').textContent = s.titulo + ' (#' + s.id + ')';
        $('editor-contador').textContent = estado.editor.ativas + ' de ' + s.qtdQuestoes + ' questões ativas (exigência do nível — RN04)';

        const apto = estado.editor.ativas === s.qtdQuestoes;
        $('ed-aptidao').textContent = apto
            ? 'Banco completo: pode publicar.'
            : 'Faltam ' + (s.qtdQuestoes - estado.editor.ativas) + ' questões ativas para poder publicar.';
        $('ed-aptidao').className = 'block text-xs ' + (apto ? 'text-green-700' : 'text-amber-700');
    }

    async function abrirEditor(simuladoId) {
        estado.editor.simulado = null;
        estado.editor.questoes = [];
        cancelarQuestao();
        esconderAlertaEditor();
        selecionarAba('dados');
        $('modal-editor').classList.remove('hidden');
        $('editor-titulo').textContent = 'Carregando\u2026';
        $('editor-contador').textContent = '';

        try {
            const r = await comTimeout('/api/simulados/' + simuladoId);
            const d = await r.json().catch(function () { return null; });
            if (!r.ok) { alertaEditor('erro', msgErro(r.status, d && d.mensagem), d && d.erros); return; }

            estado.editor.simulado = d;
            $('ed-titulo').value = d.titulo;
            $('ed-descricao').value = d.descricao || '';
            $('ed-publicado').checked = !!d.publicado;
            await carregarQuestoesEditor();
        } catch (e) {
            alertaEditor('erro', msgExcecao(e, 'Falha de conexão ao abrir o simulado.'));
        }
    }

    async function carregarQuestoesEditor() {
        const s = estado.editor.simulado;
        if (!s) return;
        const lista = $('questoes-lista');
        lista.replaceChildren();
        lista.setAttribute('aria-busy', 'true');
        $('questoes-vazio').classList.add('hidden');

        try {
            // ADITIVO ao Bloco 6: listagem administrativa com gabarito/comentário
            const r = await comTimeout('/api/questoes?simuladoId=' + s.id);
            const d = await r.json().catch(function () { return null; });
            if (!r.ok) { alertaEditor('erro', msgErro(r.status, d && d.mensagem), d && d.erros); return; }

            estado.editor.questoes = Array.isArray(d) ? d : [];
            estado.editor.ativas = estado.editor.questoes.filter(function (q) { return q.ativo; }).length;
            renderizarQuestoesEditor();
            renderizarCabecalhoEditor();
        } catch (e) {
            alertaEditor('erro', msgExcecao(e, 'Falha de conexão ao carregar as questões.'));
        } finally { lista.setAttribute('aria-busy', 'false'); }
    }

    function renderizarQuestoesEditor() {
        const lista = $('questoes-lista');
        lista.replaceChildren();
        const itens = estado.editor.questoes;
        $('questoes-vazio').classList.toggle('hidden', itens.length > 0);

        const tpl = $('template-questao-row');
        itens.forEach(function (q) {
            const row = tpl.content.cloneNode(true).querySelector('[data-row]');
            row.querySelector('[data-campo="ordem"]').textContent = 'Questão ' + q.ordem;
            row.querySelector('[data-campo="disciplina"]').textContent = q.disciplinaNome;
            row.querySelector('[data-campo="enunciado"]').textContent = q.enunciado;

            const gab = row.querySelector('[data-campo="gabarito"]');
            gab.textContent = 'Gabarito: ' + (q.gabarito ? 'CERTO' : 'ERRADO');
            gab.className = 'rounded-full px-2 py-0.5 font-semibold ' +
                (q.gabarito ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800');

            const com = row.querySelector('[data-campo="comentario"]');
            com.textContent = q.comentario ? q.comentario : '(sem comentário)';

            const btnInativar = row.querySelector('[data-acao="inativar"]');
            const btnReativar = row.querySelector('[data-acao="reativar"]');

            if (!q.ativo) {
                // Questão INATIVA: mostra selo, oferece Reativar, oculta Inativar
                row.classList.add('bg-slate-50', 'opacity-70');
                row.querySelector('[data-campo="inativa"]').classList.remove('hidden');
                btnInativar.classList.add('hidden');
                btnReativar.classList.remove('hidden');
                btnReativar.addEventListener('click', function () { pedirReativacao(q); });
            } else {
                // Questão ATIVA: oferece Inativar, oculta Reativar
                btnReativar.classList.add('hidden');
                btnInativar.addEventListener('click', function () { pedirInativacao(q); });
            }

            row.querySelector('[data-acao="editar"]').addEventListener('click', function () { iniciarEdicaoQuestao(q); });
            lista.appendChild(row);
        });
    }

    // ------------------------------- Dados do simulado (PUT /api/simulados)
    async function salvarDados() {
        const s = estado.editor.simulado;
        if (!s || estado.editor.salvando) return;
        const titulo = $('ed-titulo').value.trim();
        const descricao = $('ed-descricao').value.trim();
        const publicado = $('ed-publicado').checked;

        if (!titulo) { alertaEditor('aviso', 'O título é obrigatório.'); return; }

        estado.editor.salvando = true;
        $('btn-salvar-dados').disabled = true;
        $('btn-salvar-dados').textContent = 'Salvando\u2026';
        esconderAlertaEditor();
        try {
            const r = await json('/api/simulados/' + s.id, 'PUT',
                { titulo: titulo, descricao: descricao || null, publicado: publicado });
            const d = await r.json().catch(function () { return null; });
            if (!r.ok) { alertaEditor('erro', msgErro(r.status, d && d.mensagem), d && d.erros); return; }

            estado.editor.simulado = d;
            estado.editor.ativas = d.questoesAtivas;
            $('ed-titulo').value = d.titulo;
            $('ed-descricao').value = d.descricao || '';
            $('ed-publicado').checked = !!d.publicado;
            renderizarCabecalhoEditor();
            alertaEditor('sucesso', d.publicado
                ? 'Dados salvos. Simulado PUBLICADO e visível no catálogo dos alunos.'
                : 'Dados salvos. Simulado em rascunho (não aparece para os alunos).');
            await carregar(); // atualiza selos/contadores do catálogo
        } catch (e) {
            alertaEditor('erro', msgExcecao(e, 'Falha de conexão ao salvar os dados.'));
        } finally {
            estado.editor.salvando = false;
            $('btn-salvar-dados').disabled = false;
            $('btn-salvar-dados').textContent = 'Salvar dados';
        }
    }

    // --------------------------- Questões (POST / PUT / DELETE /api/questoes)
    function cancelarQuestao() {
        estado.editor.editandoId = null;
        $('form-questao').reset();
        $('form-questao').classList.add('hidden');
        $('questao-form-modo').textContent = 'Nova questão';
        $('questao-form-modo').className = 'rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800';
        $('btn-salvar-questao').textContent = 'Salvar questão';
    }

    function iniciarEdicaoQuestao(q) {
        estado.editor.editandoId = q.id;
        $('form-questao').classList.remove('hidden');
        $('questao-form-modo').textContent = 'Editando questão #' + q.id + ' (ordem ' + q.ordem + ')';
        $('questao-form-modo').className = 'rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800';
        $('btn-salvar-questao').textContent = 'Salvar alterações';
        $('q-disciplina').value = String(q.disciplinaId);
        $('q-enunciado').value = q.enunciado;
        $('q-comentario').value = q.comentario || '';
        const radio = document.querySelector('input[name="q-gabarito"][value="' + q.gabarito + '"]');
        if (radio) radio.checked = true;
        $('form-questao').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    async function salvarQuestao(evento) {
        evento.preventDefault();
        const s = estado.editor.simulado;
        if (!s || estado.editor.salvando) return;

        const disciplinaId = parseInt($('q-disciplina').value, 10);
        const enunciado = $('q-enunciado').value.trim();
        const comentario = $('q-comentario').value.trim();
        const marcado = document.querySelector('input[name="q-gabarito"]:checked');

        const problemas = [];
        if (!Number.isInteger(disciplinaId) || disciplinaId <= 0) problemas.push('Selecione a disciplina.');
        if (!enunciado) problemas.push('O enunciado é obrigatório.');
        if (!marcado) problemas.push('Selecione o gabarito (CERTO ou ERRADO).');
        if (problemas.length) { alertaEditor('aviso', 'Antes de salvar, verifique:', problemas); return; }

        const gabarito = marcado.value === 'true';
        const editando = estado.editor.editandoId;
        const url = editando ? '/api/questoes/' + editando : '/api/questoes';
        const corpo = editando
            ? { disciplinaId: disciplinaId, enunciado: enunciado, gabarito: gabarito, comentario: comentario || null }
            : { simuladoId: s.id, disciplinaId: disciplinaId, enunciado: enunciado, gabarito: gabarito, comentario: comentario || null };

        estado.editor.salvando = true;
        $('btn-salvar-questao').disabled = true;
        $('btn-salvar-questao').textContent = 'Salvando\u2026';
        esconderAlertaEditor();
        try {
            const r = await json(url, editando ? 'PUT' : 'POST', corpo);
            const d = await r.json().catch(function () { return null; });
            if (!r.ok) { alertaEditor('erro', msgErro(r.status, d && d.mensagem), d && d.erros); return; }

            cancelarQuestao();
            await carregarQuestoesEditor();
            // O POST/PUT pode rebaixar o simulado (RN04): revalida o estado real
            const rDet = await comTimeout('/api/simulados/' + s.id);
            if (rDet.ok) {
                estado.editor.simulado = await rDet.json();
                $('ed-publicado').checked = !!estado.editor.simulado.publicado;
            }
            renderizarCabecalhoEditor();
            alertaEditor('sucesso', editando
                ? 'Questão #' + d.id + ' atualizada.'
                : 'Questão criada (#' + d.id + ', ordem ' + d.ordem + '). ' + d.questoesAtivas + ' de ' + d.qtdQuestoes + ' ativas.' +
                (d.questoesAtivas === d.qtdQuestoes ? ' Simulado apto a publicar!' : ''));
            await carregar();
        } catch (e) {
            alertaEditor('erro', msgExcecao(e, 'Falha de conexão ao salvar a questão.'));
        } finally {
            estado.editor.salvando = false;
            $('btn-salvar-questao').disabled = false;
            $('btn-salvar-questao').textContent = estado.editor.editandoId ? 'Salvar alterações' : 'Salvar questão';
        }
    }

    let acaoConfirma = null, confirmaOcupado = false;
    function abrirConfirma(titulo, mensagem, aoConfirmar, variante) {
        $('confirma-titulo').textContent = titulo;
        $('confirma-mensagem').textContent = mensagem;
        const ok = $('confirma-ok');
        ok.className = 'rounded-lg px-4 py-2 text-sm font-semibold text-white ' +
            (variante === 'sucesso' ? 'bg-green-700 hover:bg-green-600' : 'bg-red-700 hover:bg-red-600');
        acaoConfirma = aoConfirmar;
        $('modal-confirma').classList.remove('hidden');
    }
    function fecharConfirma() {
        if (confirmaOcupado) return;
        $('modal-confirma').classList.add('hidden');
        acaoConfirma = null;
    }

    function pedirInativacao(q) {
        abrirConfirma('Inativar questão #' + q.id + '?',
            'Exclusão LÓGICA (RN04): o item sai das provas, mas o histórico de respostas dos alunos é preservado. ' +
            'Se o simulado publicado deixar de ter a quantidade exata do nível, ele volta a rascunho.',
            async function () {
                try {
                    const r = await comTimeout('/api/questoes/' + q.id, { method: 'DELETE' });
                    if (r.status !== 204) {
                        const d = await r.json().catch(function () { return null; });
                        alertaEditor('erro', msgErro(r.status, d && d.mensagem), d && d.erros);
                        return;
                    }
                    if (estado.editor.editandoId === q.id) cancelarQuestao();
                    await carregarQuestoesEditor();
                    const rDet = await comTimeout('/api/simulados/' + estado.editor.simulado.id);
                    if (rDet.ok) {
                        estado.editor.simulado = await rDet.json();
                        $('ed-publicado').checked = !!estado.editor.simulado.publicado;
                    }
                    renderizarCabecalhoEditor();
                    alertaEditor('sucesso', 'Questão #' + q.id + ' inativada. Histórico preservado (RN04).' +
                        (estado.editor.simulado && !estado.editor.simulado.publicado
                            ? ' O simulado voltou a RASCUNHO por sair da quantidade do nível.' : ''));
                    await carregar();
                } catch (e) {
                    alertaEditor('erro', msgExcecao(e, 'Falha de conexão ao inativar a questão.'));
                }
            });
    }

    function pedirReativacao(q) {
        abrirConfirma('Reativar questão #' + q.id + '?',
            'A questão voltará ao banco ativo do simulado (ordem ' + q.ordem + '). ' +
            'Se o simulado estiver publicado e a contagem de questões ativas deixar de ser ' +
            'exatamente a do nível, ele voltará a rascunho (RN04).',
            async function () {
                try {
                    const r = await json('/api/questoes/' + q.id, 'PATCH', { ativo: true });
                    const d = await r.json().catch(function () { return null; });
                    if (!r.ok) {
                        alertaEditor('erro', msgErro(r.status, d && d.mensagem), d && d.erros);
                        return;
                    }
                    // Recarrega questões + estado real do simulado (pode ter sido rebaixado)
                    await carregarQuestoesEditor();
                    const rDet = await comTimeout('/api/simulados/' + estado.editor.simulado.id);
                    if (rDet.ok) {
                        estado.editor.simulado = await rDet.json();
                        $('ed-publicado').checked = !!estado.editor.simulado.publicado;
                    }
                    renderizarCabecalhoEditor();
                    alertaEditor('sucesso', 'Questão #' + q.id + ' reativada. ' +
                        d.questoesAtivas + ' de ' + d.qtdQuestoes + ' questões ativas.' +
                        (d.questoesAtivas === d.qtdQuestoes ? ' Simulado apto a publicar!' : ''));
                    await carregar(); // atualiza selos/contadores do catálogo
                } catch (e) {
                    alertaEditor('erro', msgExcecao(e, 'Falha de conexão ao reativar a questão.'));
                }
            },
            'sucesso'); // variante verde do modal de confirmação
    }

    // ------------------------------------------------------------ ligações --
    document.querySelectorAll('.filtro-chip').forEach(function (chip) {
        chip.addEventListener('click', function () { definirFiltro(chip.dataset.nivel || ''); });
    });
    $('btn-ver-todos').addEventListener('click', function () { definirFiltro(''); });
    $('btn-tentar-novamente').addEventListener('click', carregar);
    $('btn-sair').addEventListener('click', function () { window.Auth.limparToken(); window.location.href = '/Auth/Login'; });

    $('aba-dados').addEventListener('click', function () { selecionarAba('dados'); });
    $('aba-questoes').addEventListener('click', function () { selecionarAba('questoes'); });
    $('btn-salvar-dados').addEventListener('click', salvarDados);
    $('btn-nova-questao').addEventListener('click', function () {
        cancelarQuestao();
        $('form-questao').classList.remove('hidden');
        $('q-enunciado').focus();
    });
    $('btn-cancelar-questao').addEventListener('click', cancelarQuestao);
    $('form-questao').addEventListener('submit', salvarQuestao);
    $('editor-fechar').addEventListener('click', function () { $('modal-editor').classList.add('hidden'); });
    $('modal-editor').addEventListener('click', function (e) { if (e.target === this) this.classList.add('hidden'); });

    $('confirma-cancelar').addEventListener('click', fecharConfirma);
    $('modal-confirma').addEventListener('click', function (e) { if (e.target === this) fecharConfirma(); });
    $('confirma-ok').addEventListener('click', async function () {
        if (!acaoConfirma || confirmaOcupado) return;
        confirmaOcupado = true;
        const b = $('confirma-ok'), c = $('confirma-cancelar'), t = b.textContent;
        b.disabled = true; c.disabled = true; b.textContent = 'Aguarde...';
        try { await acaoConfirma(); }
        finally { b.disabled = false; c.disabled = false; b.textContent = t; confirmaOcupado = false; fecharConfirma(); }
    });

    // ------------------------------------------------------------- início --
    if (estado.isAdmin) $('admin-hint').classList.remove('hidden');
    atualizarChips();
    selecionarAba('dados');
    carregar();
})();