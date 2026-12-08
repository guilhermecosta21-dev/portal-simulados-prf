// ============================================================================
// wwwroot/js/simulado.js — Realização do Simulado (RF03).
// FOCO: REINÍCIO no DELETE /api/tentativas/{id} (Bloco 6: 204/403/404/409).
// RN05: apaga a tentativa EM_ANDAMENTO + respostas, MEDIANTE CONFIRMAÇÃO (modal
// com resumo de impacto). 204 não tem corpo; a confirmação é 100% da UI.
// Demais calls (todos do Bloco 6): POST /api/simulados/{id}/tentativas (boot),
// GET /api/simulados/{id}, GET /api/tentativas/{id}/questoes?disciplinaId=,
// PUT .../respostas/{questaoId}?modoEstudo=, POST /api/tentativas/{id}/finalizar.
// Bearer via Auth.fetchAutenticado; 401 → login. localStorage SÓ para o token.
// Estado: confirmadas (verdade do servidor) × intencao (escolha do usuário).
// ============================================================================
(function () {
    'use strict';

    const pagina = document.getElementById('pagina-simulado');
    if (!pagina) return;

    const SIMULADO_ID = parseInt(pagina.dataset.simuladoId, 10);
    const URL_RESULTADO = pagina.dataset.urlResultado || '/Resultado/{id}';
    const URL_CATALOGO = pagina.dataset.urlCatalogo || '/Catalogo';

    if (!window.Auth || !window.Auth.obterToken()) { window.location.href = '/Auth/Login'; return; }
    if (!Number.isInteger(SIMULADO_ID)) { window.location.href = URL_CATALOGO; return; }

    const $ = function (id) { return document.getElementById(id); };
    const api = function (url, opcoes) { return window.Auth.fetchAutenticado(url, opcoes); };

    const estado = {
        tentativa: null, total: 0, todasQuestoes: [],
        confirmadas: new Map(), intencao: new Map(), feedback: new Map(),
        cards: new Map(), cartao: new Map(),
        emVoo: new Set(), falhas: new Set(),
        contagemServidor: null,
        filtroAtual: '', carregandoLista: false,
        modoEstudo: false, finalizada: false,
        reiniciando: false,           // DELETE em curso: congela julgamentos
        segundos: 0, timer: null
    };

    const NIVEIS = {
        FACIL: { rotulo: '\u{1F7E2} Fácil', classes: 'bg-green-100 text-green-800 border-green-300' },
        MEDIO: { rotulo: '\u{1F535} Médio', classes: 'bg-blue-100 text-blue-800 border-blue-300' },
        DIFICIL: { rotulo: '\u{1F7E0} Difícil', classes: 'bg-orange-100 text-orange-800 border-orange-300' },
        EXTREMO: { rotulo: '\u{1F534} Extremo', classes: 'bg-red-100 text-red-800 border-red-300' }
    };
    const OPCAO_BASE = 'flex-1 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ';
    const OPCAO_NEUTRA = 'border-slate-300 text-slate-600 hover:border-blue-700';

    // ------------------------------------------------------ Estado / UI ----
    function valorUi(id) {
        if (estado.intencao.has(id)) return estado.intencao.get(id);
        return estado.confirmadas.has(id) ? estado.confirmadas.get(id) : null;
    }

    function mostrarErro(mensagem, acao, comRetry) {
        $('alerta-mensagem').textContent = mensagem;
        const link = $('alerta-acao');
        if (acao) { link.textContent = acao.texto; link.href = acao.href; link.classList.remove('hidden'); }
        else link.classList.add('hidden');
        $('alerta-retry').classList.toggle('hidden', !comRetry);
        $('alerta-simulado').classList.remove('hidden');
    }
    function esconderErro() { $('alerta-simulado').classList.add('hidden'); }

    let timerIndicador = null;
    function indicador(tipo) {
        const textos = {
            idle: '\u{1F4BE} Progresso salvo automaticamente',
            salvando: '\u23F3 Salvando resposta...',
            salvo: '\u2705 Resposta salva',
            erro: '\u26A0\uFE0F Falha ao salvar — reenvie o item',
            retomada: '\u{1F504} Tentativa retomada — respostas preservadas',
            reiniciada: '\u{1F504} Prova reiniciada — tentativa nova, do zero'
        };
        const el = $('indicador-salvamento');
        el.textContent = textos[tipo] || textos.idle;
        el.className = 'text-xs font-medium ' + (tipo === 'erro' ? 'text-red-600' : tipo === 'salvo' ? 'text-green-700' : 'text-slate-500');
        clearTimeout(timerIndicador);
        if (tipo !== 'idle') timerIndicador = setTimeout(function () { indicador('idle'); }, 3000);
    }

    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 400: return mensagemApi || 'Dados inválidos. Verifique e tente novamente.';
            case 403: return 'Acesso negado: esta tentativa pertence a outro usuário.';
            case 404: return mensagemApi || 'Tentativa não encontrada. Ela pode ter sido reiniciada ou removida.';
            case 409: return mensagemApi || 'Conflito: a tentativa não aceita esta operação no estado atual.';
            default: return 'Erro inesperado. Tente novamente em instantes.';
        }
    }

    function fmtTempo(s) {
        const p = function (n) { return String(n).padStart(2, '0'); };
        return p(Math.floor(s / 3600)) + ':' + p(Math.floor((s % 3600) / 60)) + ':' + p(s % 60);
    }
    function iniciarCronometro() {
        pararCronometro();
        $('cronometro').textContent = fmtTempo(estado.segundos);
        estado.timer = setInterval(function () { estado.segundos++; $('cronometro').textContent = fmtTempo(estado.segundos); }, 1000);
    }
    function pararCronometro() { clearInterval(estado.timer); estado.timer = null; }

    function congelarOpcoes(congelar) {
        estado.cards.forEach(function (card) {
            card.querySelectorAll('[data-opcao], [data-campo="retry"]').forEach(function (b) {
                b.disabled = congelar;
                b.classList.toggle('opacity-60', congelar);
                b.classList.toggle('cursor-not-allowed', congelar);
            });
        });
    }

    // ------------------------------------------------------- Renderização --
    function aplicarSelecao(id) {
        const card = estado.cards.get(id);
        if (!card) return;
        const valor = valorUi(id);
        const fb = (estado.modoEstudo || estado.finalizada) ? estado.feedback.get(id) : null;
        card.querySelector('[data-opcao="certo"]').className =
            OPCAO_BASE + (valor === true ? 'border-green-600 bg-green-600 text-white' : OPCAO_NEUTRA) +
            (fb && fb.gabarito === true ? ' ring-2 ring-green-400 ring-offset-1' : '');
        card.querySelector('[data-opcao="errado"]').className =
            OPCAO_BASE + (valor === false ? 'border-red-600 bg-red-600 text-white' : OPCAO_NEUTRA) +
            (fb && fb.gabarito === false ? ' ring-2 ring-green-400 ring-offset-1' : '');
    }

    function badgeSalvamento(id, tipo) {
        const card = estado.cards.get(id);
        if (!card) return;
        const span = card.querySelector('[data-campo="save"]');
        const retry = card.querySelector('[data-campo="retry"]');
        const mapa = {
            salvando: ['\u23F3 Salvando...', 'text-xs font-medium text-slate-500'],
            salvo: ['\u2705 Salvo no servidor', 'text-xs font-medium text-green-700'],
            falha: ['\u26A0\uFE0F Não salvo', 'text-xs font-medium text-amber-700'],
            idle: ['', 'text-xs font-medium text-slate-400']
        };
        const [texto, classe] = mapa[tipo] || mapa.idle;
        span.textContent = texto; span.className = classe;
        retry.classList.toggle('hidden', tipo !== 'falha');
        card.classList.toggle('border-amber-300', tipo === 'falha');
    }

    function renderFeedback(id) {
        const card = estado.cards.get(id);
        if (!card) return;
        const painel = card.querySelector('[data-campo="feedback"]');
        const fb = estado.feedback.get(id);
        if ((!estado.modoEstudo && !estado.finalizada) || !fb) {
            painel.classList.add('hidden'); painel.replaceChildren(); aplicarSelecao(id); return;
        }
        const resposta = estado.confirmadas.has(id) ? estado.confirmadas.get(id) : null;
        const acertou = resposta !== null && resposta === fb.gabarito;
        painel.className = 'mt-3 rounded-lg border px-3 py-2 text-sm ' +
            (resposta === null ? 'border-slate-300 bg-slate-50 text-slate-600'
                : acertou ? 'border-green-300 bg-green-50 text-green-800' : 'border-red-300 bg-red-50 text-red-800');
        painel.replaceChildren();
        const titulo = document.createElement('p');
        titulo.className = 'font-semibold';
        titulo.textContent = 'Gabarito: ' + (fb.gabarito ? 'CERTO' : 'ERRADO') + ' — ' +
            (resposta === null ? 'item em branco (0)' : acertou ? 'você acertou (+1)' : 'você errou (\u22121)');
        painel.appendChild(titulo);
        if (fb.comentario) {
            const texto = document.createElement('p');
            texto.className = 'mt-1'; texto.textContent = fb.comentario;
            painel.appendChild(texto);
        }
        aplicarSelecao(id);
    }

    function atualizarCartao() {
        estado.cartao.forEach(function (botao, id) {
            const pendente = estado.falhas.has(id) || estado.emVoo.has(id);
            const confirmada = estado.confirmadas.has(id);
            botao.className = 'h-9 w-9 rounded-md text-xs font-bold transition-colors ' +
                (pendente ? 'bg-amber-500 text-white'
                    : confirmada ? 'bg-blue-900 text-white'
                        : 'border border-slate-300 text-slate-500 hover:border-blue-700');
        });
        $('cartao-contador').textContent = estado.confirmadas.size + ' / ' + estado.total;
    }

    function atualizarPlacar() {
        const respondidas = estado.contagemServidor ? estado.contagemServidor.respondidas : estado.confirmadas.size;
        const brancas = estado.contagemServidor ? estado.contagemServidor.emBranco : estado.total - respondidas;
        $('stat-respondidas').textContent = respondidas;
        $('stat-brancas').textContent = brancas;
        if (estado.modoEstudo || estado.finalizada) {
            let acertos = 0, erros = 0;
            estado.feedback.forEach(function (fb, id) {
                if (!estado.confirmadas.has(id)) return;
                if (estado.confirmadas.get(id) === fb.gabarito) acertos++; else erros++;
            });
            $('stat-acertos').textContent = acertos;
            $('stat-erros').textContent = erros;
            $('stat-nota').textContent = acertos - erros;
            $('placar-hint').textContent = estado.finalizada
                ? 'Tentativa finalizada — gabarito liberado para revisão (RN07).'
                : 'Acertos/Erros consideram os itens com gabarito liberado no Modo Estudo nesta sessão.';
        } else {
            $('stat-acertos').innerHTML = '&mdash;';
            $('stat-erros').innerHTML = '&mdash;';
            $('stat-nota').innerHTML = '&mdash;';
            $('placar-hint').textContent = 'Modo Prova Real: acertos/erros e nota só aparecem no Modo Estudo ou após finalizar (critério Cebraspe).';
        }
    }

    function atualizarBannerPendentes() {
        const n = estado.falhas.size;
        $('pendentes-banner').classList.toggle('hidden', n === 0);
        if (n > 0) $('pendentes-texto').textContent = '\u26A0\uFE0F ' + n + ' resposta(s) ainda não foram salvas no servidor.';
    }

    function renderizarLista(itens) {
        const lista = $('lista-questoes');
        lista.replaceChildren();
        estado.cards.clear();
        const template = $('template-questao');
        itens.forEach(function (q) {
            const card = template.content.cloneNode(true).querySelector('[data-questao-card]');
            card.id = 'questao-' + q.id;
            card.querySelector('[data-campo="numero"]').textContent = 'Questão ' + q.ordem + ' de ' + estado.total;
            card.querySelector('[data-campo="disciplina"]').textContent = q.disciplinaNome;
            card.querySelector('[data-campo="enunciado"]').textContent = q.enunciado; // XSS-safe
            card.querySelector('[data-opcao="certo"]').addEventListener('click', function () { responder(q.id, true); });
            card.querySelector('[data-opcao="errado"]').addEventListener('click', function () { responder(q.id, false); });
            card.querySelector('[data-campo="retry"]').addEventListener('click', function () { enviar(q.id); });
            estado.cards.set(q.id, card);
            lista.appendChild(card);
            aplicarSelecao(q.id);
            renderFeedback(q.id);
            badgeSalvamento(q.id, estado.falhas.has(q.id) ? 'falha' : estado.confirmadas.has(q.id) ? 'salvo' : 'idle');
        });
        lista.setAttribute('aria-busy', 'false');
        if (estado.finalizada || estado.reiniciando) congelarOpcoes(true);
    }

    function esqueletosNaLista() {
        const lista = $('lista-questoes');
        lista.replaceChildren();
        const tpl = $('template-skeleton-questao');
        for (let i = 0; i < 3; i++) lista.appendChild(tpl.content.cloneNode(true));
        lista.setAttribute('aria-busy', 'true');
    }

    function construirCartaoEDropdown() {
        const select = $('filtro-disciplina');
        select.replaceChildren(new Option('Todas as Disciplinas', ''));
        const vistas = new Map();
        estado.todasQuestoes.forEach(function (q) { if (!vistas.has(q.disciplinaId)) vistas.set(q.disciplinaId, q.disciplinaNome); });
        vistas.forEach(function (nome, id) { select.appendChild(new Option(nome, String(id))); });

        const grid = $('cartao-grid');
        grid.replaceChildren();
        estado.cartao.clear();
        const tplItem = $('template-cartao-item');
        estado.todasQuestoes.forEach(function (q) {
            const botao = tplItem.content.cloneNode(true).querySelector('[data-cartao-item]');
            botao.textContent = q.ordem;
            botao.addEventListener('click', async function () {
                let card = estado.cards.get(q.id);
                if (!card) {
                    $('filtro-disciplina').value = '';
                    await carregarQuestoes('');
                    card = estado.cards.get(q.id);
                }
                if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
            estado.cartao.set(q.id, botao);
            grid.appendChild(botao);
        });
    }

    // ------------------------- Carga da lista (GET questoes, filtro server) --
    async function carregarQuestoes(disciplinaId) {
        if (estado.carregandoLista || estado.reiniciando) return;
        estado.carregandoLista = true;
        estado.filtroAtual = disciplinaId || '';
        $('filtro-disciplina').disabled = true;
        esqueletosNaLista();
        esconderErro();

        const url = '/api/tentativas/' + estado.tentativa.id + '/questoes' +
            (estado.filtroAtual ? '?disciplinaId=' + encodeURIComponent(estado.filtroAtual) : '');
        try {
            const resposta = await api(url);
            const dados = await resposta.json().catch(function () { return null; });
            if (!resposta.ok) {
                $('lista-questoes').replaceChildren();
                const acao = resposta.status === 403 || resposta.status === 404
                    ? { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO } : null;
                mostrarErro(mensagemDeErro(resposta.status, dados && dados.mensagem), acao, true);
                return;
            }
            const itens = (dados && dados.questoes) || [];
            estado.contagemServidor = null;
            itens.forEach(function (q) {
                if (q.resposta === null || q.resposta === undefined) estado.confirmadas.delete(q.id);
                else estado.confirmadas.set(q.id, q.resposta);
                if (!estado.falhas.has(q.id) && !estado.emVoo.has(q.id)) estado.intencao.delete(q.id);
                if (typeof q.gabarito === 'boolean') { // RN07: só vem com FINALIZADA
                    estado.feedback.set(q.id, { gabarito: q.gabarito, comentario: q.comentario || null });
                }
            });
            if (!estado.todasQuestoes.length) { estado.todasQuestoes = itens; construirCartaoEDropdown(); }
            renderizarLista(itens);
            atualizarCartao(); atualizarPlacar(); atualizarBannerPendentes();
            if (dados && dados.status === 'FINALIZADA' && !estado.finalizada) travarTentativaFinalizada();
        } catch (erro) {
            $('lista-questoes').replaceChildren();
            mostrarErro(erro.message === 'Sessão expirada. Faça login novamente.'
                ? erro.message : 'Falha de conexão ao carregar as questões.', null, true);
        } finally {
            estado.carregandoLista = false;
            $('filtro-disciplina').disabled = false;
        }
    }

    // ------------------------------------------------------------ Boot -----
    async function boot() {
        esconderErro();
        $('conteudo').classList.add('hidden');
        $('carregamento').classList.remove('hidden');
        estado.confirmadas.clear(); estado.intencao.clear(); estado.feedback.clear();
        estado.falhas.clear(); estado.emVoo.clear();
        estado.todasQuestoes = []; estado.finalizada = false; estado.contagemServidor = null;
        $('filtro-disciplina').value = '';
        atualizarBannerPendentes();

        try {
            const [rDet, rTen] = await Promise.all([
                api('/api/simulados/' + SIMULADO_ID),
                api('/api/simulados/' + SIMULADO_ID + '/tentativas', { method: 'POST' })
            ]);
            if (!rDet.ok || !rTen.ok) {
                const r = !rDet.ok ? rDet : rTen;
                const d = await r.json().catch(function () { return null; });
                $('carregamento').classList.add('hidden');
                mostrarErro(mensagemDeErro(r.status, d && d.mensagem), { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO }, true);
                return;
            }
            const detalhe = await rDet.json();
            const tentativa = await rTen.json();
            estado.tentativa = tentativa;
            estado.total = tentativa.qtdQuestoes;
            estado.segundos = tentativa.tempoSegundos || 0;

            const nivel = NIVEIS[detalhe.nivel] || { rotulo: detalhe.nivel, classes: 'bg-slate-100 text-slate-700 border-slate-300' };
            const selo = $('selo-nivel');
            selo.textContent = nivel.rotulo;
            selo.className = 'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ' + nivel.classes;
            $('titulo-simulado').textContent = detalhe.titulo;
            $('info-qtd').textContent = estado.total + ' questões \u2022 Certo/Errado (Cebraspe) \u2022 tentativa #' + tentativa.id;

            $('carregamento').classList.add('hidden');
            $('conteudo').classList.remove('hidden');
            await carregarQuestoes('');
            iniciarCronometro();
            if (tentativa.retomada) indicador('retomada');
        } catch (erro) {
            $('carregamento').classList.add('hidden');
            mostrarErro(erro.message === 'Sessão expirada. Faça login novamente.'
                ? erro.message : 'Não foi possível conectar ao servidor.', null, true);
        }
    }

    // ============================ AUTO-SAVE (PUT respostas) =================
    function responder(id, valor) {
        if (estado.finalizada || estado.reiniciando) return;
        const atual = valorUi(id);
        const novo = atual === valor ? null : valor; // clique repetido = branco (Bloco 4)
        estado.intencao.set(id, novo);
        aplicarSelecao(id); atualizarCartao();
        if (!estado.emVoo.has(id)) enviar(id); // coalescing: voo em curso reavalia ao terminar
    }

    async function enviar(id) {
        if (estado.finalizada || estado.reiniciando || estado.emVoo.has(id)) return;
        estado.emVoo.add(id);
        const alvo = valorUi(id);
        estado.falhas.delete(id);
        badgeSalvamento(id, 'salvando');
        atualizarCartao(); atualizarBannerPendentes();
        indicador('salvando'); esconderErro();

        try {
            const resposta = await api(
                '/api/tentativas/' + estado.tentativa.id + '/respostas/' + id + '?modoEstudo=' + estado.modoEstudo,
                { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resposta: alvo }) });
            const dados = await resposta.json().catch(function () { return null; });

            if (resposta.ok) {
                if (alvo === null) estado.confirmadas.delete(id); else estado.confirmadas.set(id, alvo);
                if (valorUi(id) === alvo) estado.intencao.delete(id);
                if (dados && typeof dados.respondidas === 'number') {
                    estado.contagemServidor = { respondidas: dados.respondidas, emBranco: dados.emBranco };
                }
                if (estado.modoEstudo && dados && typeof dados.gabarito === 'boolean') {
                    estado.feedback.set(id, { gabarito: dados.gabarito, comentario: dados.comentario || null });
                }
                badgeSalvamento(id, 'salvo'); renderFeedback(id); indicador('salvo');
            } else if (resposta.status === 409) {
                estado.intencao.delete(id);
                travarTentativaFinalizada();
                return;
            } else {
                estado.falhas.add(id);
                badgeSalvamento(id, 'falha'); indicador('erro');
                mostrarErro(mensagemDeErro(resposta.status, dados && dados.mensagem), null, false);
            }
        } catch (erro) {
            if (erro.message === 'Sessão expirada. Faça login novamente.') { mostrarErro(erro.message); return; }
            estado.falhas.add(id);
            badgeSalvamento(id, 'falha'); indicador('erro');
            mostrarErro('Falha de conexão: a resposta NÃO foi salva. Use "Tentar novamente" no item ou "Reenviar todas".', null, false);
        } finally {
            estado.emVoo.delete(id);
            atualizarCartao(); atualizarPlacar(); atualizarBannerPendentes();
            if (!estado.finalizada && !estado.reiniciando && !estado.falhas.has(id) && valorUi(id) !== alvo) enviar(id);
        }
    }

    function reenviarTodas() { Array.from(estado.falhas).forEach(function (id) { enviar(id); }); }

    function travarTentativaFinalizada() {
        estado.finalizada = true;
        pararCronometro();
        congelarOpcoes(true);
        estado.cards.forEach(function (_c, id) { renderFeedback(id); });
        atualizarPlacar();
        mostrarErro('Esta tentativa já foi finalizada e não aceita alterações. Para refazer, inicie uma nova tentativa pelo catálogo.',
            { texto: 'Ver resultado \u2192', href: URL_RESULTADO.replace('{id}', estado.tentativa.id) }, false);
    }

    // ======================= REINÍCIO (DELETE /api/tentativas/{id}) ==========
    // Contrato: 204 (apagada) / 403 (alheia) / 404 (inexistente) / 409 (FINALIZADA).
    // RN05: "mediante confirmação" — modal com resumo do que será perdido.
    $('btn-resetar').addEventListener('click', function () {
        if (estado.finalizada || estado.reiniciando || !estado.tentativa) return;
        const salvas = estado.confirmadas.size;
        const naoSalvas = estado.falhas.size;
        let impacto = salvas + ' resposta(s) salva(s)';
        if (naoSalvas > 0) impacto += ' + ' + naoSalvas + ' não salva(s)';
        abrirModal({
            titulo: 'Resetar prova?',
            mensagem: 'A tentativa #' + estado.tentativa.id + ' será apagada com ' + impacto +
                ' e o cronômetro (' + fmtTempo(estado.segundos) + '). Você começará do zero. Esta ação não pode ser desfeita.',
            textoConfirmar: 'Apagar e reiniciar',
            variante: 'perigo',
            aoConfirmar: reiniciarTentativa
        });
    });

    async function reiniciarTentativa() {
        estado.reiniciando = true;   // congela julgamentos: nenhum PUT corre contra o DELETE
        congelarOpcoes(true);
        esconderErro();
        try {
            const resposta = await api('/api/tentativas/' + estado.tentativa.id, { method: 'DELETE' });

            if (resposta.status === 204) {
                // 204 sem corpo: tentativa + respostas apagadas (RN05). Re-boot cria a nova (201).
                pararCronometro();
                await boot();
                indicador('reiniciada');
                return;
            }
            if (resposta.status === 409) {
                // FINALIZADA (ex.: outra aba): histórico preservado — nada é apagado.
                travarTentativaFinalizada();
                return;
            }
            if (resposta.status === 404) {
                // Já não existe (reiniciada em outra aba): recuperação automática com nova tentativa.
                mostrarErro('A tentativa já não existia (pode ter sido reiniciada em outra aba). Iniciando uma nova tentativa\u2026', null, false);
                pararCronometro();
                await boot();
                indicador('reiniciada');
                return;
            }
            // 403 e demais: nada apagado, estado local intacto
            const d = await resposta.json().catch(function () { return null; });
            mostrarErro(mensagemDeErro(resposta.status, d && d.mensagem), null, false);
        } catch (erro) {
            mostrarErro(erro.message === 'Sessão expirada. Faça login novamente.'
                ? erro.message
                : 'Falha de conexão ao resetar. Nada foi apagado — tente novamente.', null, false);
        } finally {
            estado.reiniciando = false;
            if (!estado.finalizada) congelarOpcoes(false);
        }
    }

    // ----------------------------- Modal parametrizável (perigo / primário) --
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
        if (modalOcupado) return; // não fecha durante DELETE/finalizar em curso
        $('modal-confirmacao').classList.add('hidden');
        acaoConfirmacao = null;
    }

    $('modal-cancelar').addEventListener('click', fecharModal);
    $('modal-confirmacao').addEventListener('click', function (e) {
        if (e.target === this) fecharModal(); // clique no backdrop
    });
    $('modal-confirmar').addEventListener('click', async function () {
        if (!acaoConfirmacao || modalOcupado) return; // impede duplo envio
        modalOcupado = true;
        const btn = $('modal-confirmar');
        const cancelar = $('modal-cancelar');
        const textoOriginal = btn.textContent;
        btn.disabled = true; cancelar.disabled = true;
        btn.textContent = 'Aguarde...';
        try { await acaoConfirmacao(); }
        finally {
            btn.disabled = false; cancelar.disabled = false;
            btn.textContent = textoOriginal;
            modalOcupado = false;
            fecharModal();
        }
    });

    // ------------------------------------- Finalizar (POST finalizar — RF04) --
    function pedirFinalizacao() {
        if (estado.finalizada || estado.reiniciando) return;
        if (estado.falhas.size > 0) {
            mostrarErro('Há respostas não salvas. Reenvie-as antes de finalizar para não perdê-las.', null, false);
            return;
        }
        const brancas = estado.total - estado.confirmadas.size;
        abrirModal({
            titulo: 'Encerrar simulado?',
            mensagem: brancas > 0
                ? 'Você ainda tem ' + brancas + ' item(ns) em branco (0 ponto). Após finalizar, as respostas não podem mais ser alteradas. Encerrar mesmo assim?'
                : 'Após finalizar, as respostas não podem mais ser alteradas. Encerrar e gerar o resultado?',
            textoConfirmar: 'Finalizar',
            variante: 'primario',
            aoConfirmar: async function () {
                try {
                    // Endpoint do Bloco 6 (back-end é o próximo passo pendente)
                    const resposta = await api('/api/tentativas/' + estado.tentativa.id + '/finalizar', { method: 'POST' });
                    if (resposta.ok) {
                        pararCronometro();
                        window.location.href = URL_RESULTADO.replace('{id}', estado.tentativa.id);
                    } else if (resposta.status === 409) travarTentativaFinalizada();
                    else {
                        const d = await resposta.json().catch(function () { return null; });
                        mostrarErro(mensagemDeErro(resposta.status, d && d.mensagem), null, false);
                    }
                } catch (erro) {
                    mostrarErro(erro.message === 'Sessão expirada. Faça login novamente.'
                        ? erro.message : 'Falha de conexão ao finalizar.', null, false);
                }
            }
        });
    }
    $('btn-finalizar').addEventListener('click', pedirFinalizacao);
    $('btn-finalizar-topo').addEventListener('click', pedirFinalizacao);

    // ------------------------------------------- Modo Prova Real / Estudo --
    $('btn-modo').addEventListener('click', function () {
        estado.modoEstudo = !estado.modoEstudo;
        $('modo-rotulo').textContent = estado.modoEstudo ? 'Modo: Estudo (gabarito na hora)' : 'Modo: Prova Real';
        $('btn-modo').classList.toggle('border-amber-500', estado.modoEstudo);
        $('btn-modo').classList.toggle('text-amber-700', estado.modoEstudo);
        estado.cards.forEach(function (_c, id) { renderFeedback(id); });
        atualizarPlacar();
    });

    $('filtro-disciplina').addEventListener('change', function () { carregarQuestoes(this.value); });
    $('btn-reenviar-todas').addEventListener('click', reenviarTodas);
    $('alerta-retry').addEventListener('click', function () {
        if ($('conteudo').classList.contains('hidden')) boot();
        else carregarQuestoes(estado.filtroAtual);
    });
    $('btn-topo').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

    // Recuperação automática de rede e proteção contra saída com pendências
    window.addEventListener('online', function () { if (estado.falhas.size > 0) reenviarTodas(); });
    window.addEventListener('beforeunload', function (e) {
        if (estado.falhas.size > 0 || estado.emVoo.size > 0) { e.preventDefault(); e.returnValue = ''; }
    });

    boot();
})();