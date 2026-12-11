// ============================================================================
// wwwroot/js/simulado.js — Realização do Simulado (RF03).
// Layout: cabeçalho full-width + barra lateral STICKY (Filtrar Matéria, Placar
// ao Vivo, Cartão-Resposta) acompanhando o scroll da lista de questões.
// Correções mantidas:
//   (1) Modo Estudo libera gabarito de respostas dadas antes da alternância.
//   (2) Modo persiste em sessionStorage por simulado.
//   (3) Cronômetro persiste em sessionStorage por tentativa e reconcilia com o servidor.
//   (4) Reset limpa completamente a UI antes do re-boot.
// Endpoints (Bloco 6): POST /api/simulados/{id}/tentativas, GET /api/simulados/{id},
// GET /api/tentativas/{id}/questoes?disciplinaId=, PUT .../respostas/{questaoId},
// POST .../finalizar, DELETE /api/tentativas/{id}. localStorage SÓ o token.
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

    const SS_MODO = function () { return 'prf.modoEstudo.sim' + SIMULADO_ID; };
    const SS_TEMPO = function (tentativaId) { return 'prf.tempo.tentativa.' + tentativaId; };

    const estado = {
        tentativa: null, total: 0, todasQuestoes: [],
        confirmadas: new Map(), intencao: new Map(), feedback: new Map(),
        cards: new Map(), cartao: new Map(),
        emVoo: new Set(), falhas: new Set(),
        contagemServidor: null,
        filtroAtual: '', carregandoLista: false,
        modoEstudo: false, finalizada: false, reiniciando: false,
        segundos: 0, timer: null
    };

    const NIVEIS = {
        FACIL: { rotulo: '\u{1F7E2} Nível Fácil', classes: 'bg-green-50 text-green-700 border-green-200' },
        MEDIO: { rotulo: '\u{1F535} Nível Médio', classes: 'bg-blue-50 text-blue-700 border-blue-200' },
        DIFICIL: { rotulo: '\u{1F7E0} Nível Difícil', classes: 'bg-orange-50 text-orange-700 border-orange-200' },
        EXTREMO: { rotulo: '\u{1F534} Nível Extremo', classes: 'bg-red-50 text-red-700 border-red-200' }
    };

    const OPCAO_BASE = 'inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold uppercase tracking-wide transition-colors ';
    const OPCAO_NEUTRA = 'border-slate-200 bg-white text-slate-600 hover:border-blue-700 hover:bg-blue-50/60';
    const OPCAO_CERTO = 'border-green-600 bg-green-600 text-white hover:bg-green-600';
    const OPCAO_ERRADO = 'border-red-600 bg-red-600 text-white hover:bg-red-600';
    const CHIP_NEUTRO = 'opt-chip inline-flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold bg-slate-200 text-slate-600';
    const CHIP_ATIVO = 'opt-chip inline-flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold bg-white/25 text-white';

    // ------------------------------------------------------------ helpers --
    async function comTimeout(url, opcoes) {
        const c = new AbortController();
        const t = setTimeout(function () { c.abort(); }, 15000);
        try { return await api(url, Object.assign({}, opcoes, { signal: c.signal })); }
        finally { clearTimeout(t); }
    }

    function exibirAlerta(tipo, mensagem, extras) {
        extras = extras || {};
        const estilos = {
            sucesso: 'border-green-300 bg-green-50 text-green-800',
            erro: 'border-red-300 bg-red-50 text-red-800',
            aviso: 'border-amber-300 bg-amber-50 text-amber-800'
        };
        $('alerta-simulado').className =
            'mb-4 rounded-xl border px-4 py-3 text-sm ' + (estilos[tipo] || estilos.erro);
        $('alerta-mensagem').textContent = mensagem;

        const ul = $('alerta-lista');
        ul.replaceChildren();
        if (Array.isArray(extras.erros) && extras.erros.length) {
            extras.erros.forEach(function (e) {
                const li = document.createElement('li');
                li.textContent = String(e);
                ul.appendChild(li);
            });
            ul.classList.remove('hidden');
        } else ul.classList.add('hidden');

        const link = $('alerta-acao');
        if (extras.acao) { link.textContent = extras.acao.texto; link.href = extras.acao.href; link.classList.remove('hidden'); }
        else link.classList.add('hidden');

        $('alerta-retry').classList.toggle('hidden', !extras.comRetry);
    }
    function esconderAlerta() { $('alerta-simulado').classList.add('hidden'); }

    function mensagemDeErro(status, apiMsg) {
        switch (status) {
            case 400: return apiMsg || 'Dados inválidos. Verifique os campos.';
            case 403: return 'Acesso negado: esta tentativa pertence a outro usuário.';
            case 404: return apiMsg || 'Recurso não encontrado.';
            case 409: return apiMsg || 'Conflito: operação não permitida no estado atual.';
            default: return 'Erro inesperado. Tente novamente em instantes.';
        }
    }
    function mensagemDeExcecao(e, padrao) {
        if (e.message === 'Sessão expirada. Faça login novamente.') return e.message;
        if (e.name === 'AbortError') return 'A conexão demorou demais. Tente novamente.';
        return padrao;
    }

    function indicadorGeral(tipo) {
        const textos = {
            idle: '\u{1F4BE} Progresso salvo automaticamente',
            salvando: '\u23F3 Salvando resposta...',
            salvo: '\u2705 Resposta salva',
            erro: '\u26A0\uFE0F Falha ao salvar \u2014 tente novamente',
            retomada: '\u{1F504} Tentativa retomada',
            reiniciada: '\u{1F504} Prova reiniciada \u2014 do zero',
            resetando: '\u23F3 Resetando prova...'
        };
        const el = $('indicador-salvamento');
        el.textContent = textos[tipo] || textos.idle;
        el.className = 'text-xs font-medium ' +
            (tipo === 'erro' ? 'text-red-600'
                : (tipo === 'salvo' || tipo === 'reiniciada' || tipo === 'retomada') ? 'text-green-700'
                    : 'text-slate-500');
    }

    // -------------------------------------------------------- cronômetro --
    function fmtTempo(s) {
        const p = function (n) { return String(n).padStart(2, '0'); };
        return p(Math.floor(s / 3600)) + ':' + p(Math.floor((s % 3600) / 60)) + ':' + p(s % 60);
    }
    function iniciarCronometro() {
        pararCronometro();
        if (estado.tentativa) {
            const salvo = sessionStorage.getItem(SS_TEMPO(estado.tentativa.id));
            if (salvo !== null && !isNaN(parseInt(salvo, 10))) {
                estado.segundos = Math.max(estado.segundos, parseInt(salvo, 10));
            }
        }
        $('cronometro').textContent = fmtTempo(estado.segundos);
        estado.timer = setInterval(function () {
            estado.segundos++;
            $('cronometro').textContent = fmtTempo(estado.segundos);
            if (estado.segundos % 5 === 0 && estado.tentativa) {
                sessionStorage.setItem(SS_TEMPO(estado.tentativa.id), String(estado.segundos));
            }
        }, 1000);
    }
    function pararCronometro() {
        clearInterval(estado.timer); estado.timer = null;
        if (estado.tentativa) sessionStorage.setItem(SS_TEMPO(estado.tentativa.id), String(estado.segundos));
    }
    function limparTempoSalvo() {
        if (estado.tentativa) sessionStorage.removeItem(SS_TEMPO(estado.tentativa.id));
    }

    // ------------------------------------------------ modo (persistência) --
    function lerModoSalvo() {
        try { return sessionStorage.getItem(SS_MODO()) === '1'; } catch (e) { return false; }
    }
    function salvarModo(ativo) {
        try { sessionStorage.setItem(SS_MODO(), ativo ? '1' : '0'); } catch (e) { /* ignora */ }
    }
    function atualizarBotaoModo() {
        $('modo-rotulo').textContent = estado.modoEstudo
            ? 'Modo: Estudo (gabarito na hora)'
            : 'Modo: Prova Real (sem gabarito)';
        $('btn-modo').className = 'rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wide transition-colors ' +
            (estado.modoEstudo
                ? 'bg-amber-400 text-slate-900 hover:bg-amber-300'
                : 'bg-slate-900 text-white hover:bg-blue-900');
    }

    async function liberarGabaritosDasRespondidas() {
        const ids = Array.from(estado.confirmadas.keys());
        if (!ids.length || !estado.tentativa) return;

        $('modo-rotulo').textContent = 'Modo: Estudo (carregando gabaritos\u2026)';

        const resultados = await Promise.allSettled(ids.map(async function (id) {
            const valor = estado.confirmadas.get(id);
            try {
                const r = await comTimeout(
                    '/api/tentativas/' + estado.tentativa.id + '/respostas/' + id + '?modoEstudo=true',
                    {
                        method: 'PUT', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ resposta: valor })
                    });
                if (!r.ok) return null;
                return await r.json().catch(function () { return null; });
            } catch (e) { return null; }
        }));

        resultados.forEach(function (r, i) {
            if (r.status !== 'fulfilled' || !r.value) return;
            const dados = r.value, id = ids[i];
            if (typeof dados.gabarito === 'boolean') {
                estado.feedback.set(id, { gabarito: dados.gabarito, comentario: dados.comentario || null });
            }
            if (typeof dados.respondidas === 'number') {
                estado.contagemServidor = { respondidas: dados.respondidas, emBranco: dados.emBranco };
            }
        });

        estado.cards.forEach(function (_c, id) { renderFeedback(id); });
        atualizarPlacar();
        atualizarBotaoModo();
    }

    // ------------------------------------------------------- renderização --
    function valorUi(id) {
        if (estado.intencao.has(id)) return estado.intencao.get(id);
        return estado.confirmadas.has(id) ? estado.confirmadas.get(id) : null;
    }

    function pintarOpcao(botao, selecionado, tipo) {
        botao.className = OPCAO_BASE + (selecionado ? (tipo === 'certo' ? OPCAO_CERTO : OPCAO_ERRADO) : OPCAO_NEUTRA);
        const chip = botao.querySelector('.opt-chip');
        if (chip) chip.className = selecionado ? CHIP_ATIVO : CHIP_NEUTRO;
    }

    function aplicarSelecao(id) {
        const card = estado.cards.get(id);
        if (!card) return;
        const valor = valorUi(id);
        const fb = (estado.modoEstudo || estado.finalizada) ? estado.feedback.get(id) : null;

        const certo = card.querySelector('[data-opcao="certo"]');
        const errado = card.querySelector('[data-opcao="errado"]');
        pintarOpcao(certo, valor === true, 'certo');
        pintarOpcao(errado, valor === false, 'errado');

        const realce = ' ring-2 ring-green-400 ring-offset-1';
        if (fb && fb.gabarito === true) certo.className += realce;
        if (fb && fb.gabarito === false) errado.className += realce;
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
        const par = mapa[tipo] || mapa.idle;
        span.textContent = par[0]; span.className = par[1];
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

        painel.className = 'mt-3 rounded-xl border px-3 py-2 text-sm ' +
            (resposta === null ? 'border-slate-200 bg-slate-50 text-slate-600'
                : acertou ? 'border-green-300 bg-green-50 text-green-800'
                    : 'border-red-300 bg-red-50 text-red-800');
        painel.replaceChildren();

        const titulo = document.createElement('p');
        titulo.className = 'font-bold';
        titulo.textContent = 'Gabarito: ' + (fb.gabarito ? 'CERTO' : 'ERRADO') + ' \u2014 ' +
            (resposta === null ? 'item em branco (0)' : acertou ? 'você acertou (+1)' : 'você errou (\u22121)');
        painel.appendChild(titulo);

        if (fb.comentario) {
            const texto = document.createElement('p');
            texto.className = 'mt-1 leading-relaxed';
            texto.textContent = fb.comentario;
            painel.appendChild(texto);
        }
        aplicarSelecao(id);
    }

    function atualizarCartao() {
        estado.cartao.forEach(function (botao, id) {
            const pendente = estado.falhas.has(id) || estado.emVoo.has(id);
            const confirmada = estado.confirmadas.has(id);
            botao.className = 'h-9 w-full rounded-md text-xs font-bold tabular-nums transition-colors ' +
                (pendente ? 'bg-amber-500 text-white hover:bg-amber-400'
                    : confirmada ? 'bg-blue-900 text-white hover:bg-blue-800'
                        : 'border border-slate-300 bg-white text-slate-500 hover:border-blue-700 hover:text-blue-800');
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
                ? 'Tentativa finalizada \u2014 gabarito liberado para revisão (RN07).'
                : 'Acertos/Erros consideram os itens com gabarito liberado no Modo Estudo.';
        } else {
            $('stat-acertos').innerHTML = '&mdash;';
            $('stat-erros').innerHTML = '&mdash;';
            $('stat-nota').innerHTML = '&mdash;';
            $('placar-hint').textContent = 'Modo Prova Real: acertos, erros e nota só aparecem no Modo Estudo ou após finalizar.';
        }
    }

    function atualizarBannerPendentes() {
        const n = estado.falhas.size;
        $('pendentes-banner').classList.toggle('hidden', n === 0);
        if (n > 0) $('pendentes-texto').textContent = '\u26A0\uFE0F ' + n + ' resposta(s) ainda não foram salvas no servidor.';
    }

    function focarCard(id) {
        estado.cards.forEach(function (c) { c.removeAttribute('data-em-foco'); });
        const card = estado.cards.get(id);
        if (!card) return;
        card.setAttribute('data-em-foco', '1');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(function () { card.removeAttribute('data-em-foco'); }, 1600);
    }

    function renderizarLista(itens) {
        const lista = $('lista-questoes');
        lista.replaceChildren();
        estado.cards.clear();

        const template = $('template-questao');
        itens.forEach(function (q) {
            const card = template.content.cloneNode(true).querySelector('[data-questao-card]');
            card.id = 'questao-' + q.id;
            card.querySelector('[data-campo="numero"]').textContent = 'Questão ' + String(q.ordem).padStart(3, '0');
            card.querySelector('[data-campo="disciplina"]').textContent = q.disciplinaNome;
            card.querySelector('[data-campo="enunciado"]').textContent = q.enunciado;
            card.querySelector('[data-opcao="certo"]').addEventListener('click', function () { responder(q.id, true); });
            card.querySelector('[data-opcao="errado"]').addEventListener('click', function () { responder(q.id, false); });
            card.querySelector('[data-campo="retry"]').addEventListener('click', function () { enviar(q.id); });
            estado.cards.set(q.id, card);
            lista.appendChild(card);
        });

        itens.forEach(function (q) {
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
        estado.todasQuestoes.forEach(function (q) {
            if (!vistas.has(q.disciplinaId)) vistas.set(q.disciplinaId, q.disciplinaNome);
        });
        vistas.forEach(function (nome, id) { select.appendChild(new Option(nome, String(id))); });
        select.value = estado.filtroAtual;

        const grid = $('cartao-grid');
        grid.replaceChildren();
        estado.cartao.clear();

        const tplItem = $('template-cartao-item');
        estado.todasQuestoes.forEach(function (q) {
            const botao = tplItem.content.cloneNode(true).querySelector('[data-cartao-item]');
            botao.textContent = q.ordem;
            botao.title = 'Ir para a questão ' + q.ordem;
            botao.addEventListener('click', async function () {
                let card = estado.cards.get(q.id);
                if (!card) {
                    estado.filtroAtual = '';
                    $('filtro-disciplina').value = '';
                    await carregarQuestoes('');
                    card = estado.cards.get(q.id);
                }
                if (card) focarCard(q.id);
            });
            estado.cartao.set(q.id, botao);
            grid.appendChild(botao);
        });
    }

    function congelarOpcoes(congelar) {
        estado.cards.forEach(function (card) {
            card.querySelectorAll('[data-opcao], [data-campo="retry"]').forEach(function (b) {
                b.disabled = congelar;
                b.classList.toggle('opacity-60', congelar);
                b.classList.toggle('cursor-not-allowed', congelar);
            });
        });
    }

    // ---------------------------------------------------- carga de questões --
    async function carregarQuestoes(disciplinaId) {
        if (estado.carregandoLista || estado.reiniciando || !estado.tentativa) return;
        estado.carregandoLista = true;
        estado.filtroAtual = disciplinaId || '';
        $('filtro-disciplina').disabled = true;
        esqueletosNaLista();
        esconderAlerta();

        const url = '/api/tentativas/' + estado.tentativa.id + '/questoes' +
            (estado.filtroAtual ? '?disciplinaId=' + encodeURIComponent(estado.filtroAtual) : '');

        try {
            const resposta = await comTimeout(url);
            const dados = await resposta.json().catch(function () { return null; });

            if (!resposta.ok) {
                $('lista-questoes').replaceChildren();
                $('lista-questoes').setAttribute('aria-busy', 'false');
                exibirAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem), {
                    comRetry: true,
                    acao: (resposta.status === 403 || resposta.status === 404)
                        ? { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO } : null
                });
                return;
            }

            const itens = (dados && dados.questoes) || [];
            estado.contagemServidor = null;

            itens.forEach(function (q) {
                if (q.resposta === null || q.resposta === undefined) estado.confirmadas.delete(q.id);
                else estado.confirmadas.set(q.id, q.resposta);
                if (!estado.falhas.has(q.id) && !estado.emVoo.has(q.id)) estado.intencao.delete(q.id);
                if (typeof q.gabarito === 'boolean') {
                    estado.feedback.set(q.id, { gabarito: q.gabarito, comentario: q.comentario || null });
                }
            });

            if (!estado.todasQuestoes.length) {
                estado.todasQuestoes = itens;
                construirCartaoEDropdown();
            }

            renderizarLista(itens);
            atualizarCartao(); atualizarPlacar(); atualizarBannerPendentes();

            if (dados && dados.status === 'FINALIZADA' && !estado.finalizada) travarTentativaFinalizada();
        } catch (erro) {
            $('lista-questoes').replaceChildren();
            $('lista-questoes').setAttribute('aria-busy', 'false');
            exibirAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao carregar as questões.'), { comRetry: true });
        } finally {
            estado.carregandoLista = false;
            $('filtro-disciplina').disabled = false;
        }
    }

    // ---------------------------------------------------------------- boot --
    async function boot() {
        esconderAlerta();
        $('carregamento').classList.remove('hidden');
        $('conteudo').classList.add('hidden');

        estado.confirmadas.clear(); estado.intencao.clear(); estado.feedback.clear();
        estado.falhas.clear(); estado.emVoo.clear();
        estado.todasQuestoes = []; estado.cards.clear(); estado.cartao.clear();
        estado.finalizada = false; estado.contagemServidor = null;
        estado.filtroAtual = '';
        $('filtro-disciplina').value = '';
        $('lista-questoes').replaceChildren();
        $('cartao-grid').replaceChildren();
        atualizarBannerPendentes();

        estado.modoEstudo = lerModoSalvo();
        atualizarBotaoModo();

        try {
            const [rDet, rTen] = await Promise.all([
                comTimeout('/api/simulados/' + SIMULADO_ID),
                comTimeout('/api/simulados/' + SIMULADO_ID + '/tentativas', { method: 'POST' })
            ]);

            if (!rDet.ok || !rTen.ok) {
                const r = !rDet.ok ? rDet : rTen;
                const d = await r.json().catch(function () { return null; });
                $('carregamento').classList.add('hidden');
                exibirAlerta('erro', mensagemDeErro(r.status, d && d.mensagem), {
                    comRetry: r.status >= 500,
                    acao: (r.status === 403 || r.status === 404)
                        ? { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO } : null
                });
                return;
            }

            const detalhe = await rDet.json();
            const tentativa = await rTen.json();

            estado.tentativa = tentativa;
            estado.total = tentativa.qtdQuestoes;
            estado.segundos = tentativa.tempoSegundos || 0;

            const nivel = NIVEIS[detalhe.nivel] || { rotulo: detalhe.nivel, classes: 'bg-slate-50 text-slate-600 border-slate-200' };
            const selo = $('selo-nivel');
            selo.textContent = nivel.rotulo;
            selo.className = 'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ' + nivel.classes;

            $('info-qtd').textContent = estado.total + ' Questões Certo / Errado';
            $('sim-titulo').textContent = detalhe.titulo;
            $('tentativa-id').textContent = '#' + tentativa.id;

            $('carregamento').classList.add('hidden');
            $('conteudo').classList.remove('hidden');

            await carregarQuestoes('');
            iniciarCronometro();
            if (tentativa.retomada) indicadorGeral('retomada');

            if (estado.modoEstudo && estado.confirmadas.size > 0) {
                await liberarGabaritosDasRespondidas();
            }
        } catch (erro) {
            $('carregamento').classList.add('hidden');
            exibirAlerta('erro', mensagemDeExcecao(erro, 'Não foi possível conectar ao servidor.'), { comRetry: true });
        }
    }

    // ------------------------------------------------------------ auto-save --
    function responder(id, valor) {
        if (estado.finalizada || estado.reiniciando) return;
        const atual = valorUi(id);
        const novo = atual === valor ? null : valor;
        estado.intencao.set(id, novo);
        aplicarSelecao(id); atualizarCartao();
        if (!estado.emVoo.has(id)) enviar(id);
    }

    async function enviar(id) {
        if (estado.finalizada || estado.reiniciando || estado.emVoo.has(id)) return;
        estado.emVoo.add(id);
        const alvo = valorUi(id);
        estado.falhas.delete(id);
        badgeSalvamento(id, 'salvando');
        atualizarCartao(); atualizarBannerPendentes();
        indicadorGeral('salvando'); esconderAlerta();

        try {
            const resposta = await comTimeout(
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
                badgeSalvamento(id, 'salvo'); renderFeedback(id); indicadorGeral('salvo');
            } else if (resposta.status === 409) {
                estado.intencao.delete(id);
                travarTentativaFinalizada();
                return;
            } else {
                estado.falhas.add(id);
                badgeSalvamento(id, 'falha'); indicadorGeral('erro');
                exibirAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem), { erros: dados && dados.erros });
            }
        } catch (erro) {
            if (erro.message === 'Sessão expirada. Faça login novamente.') { exibirAlerta('erro', erro.message); return; }
            estado.falhas.add(id);
            badgeSalvamento(id, 'falha'); indicadorGeral('erro');
            exibirAlerta('erro', 'Falha de conexão: a resposta NÃO foi salva. Use "Tentar novamente" no item.');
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
        exibirAlerta('aviso', 'Esta tentativa já foi finalizada e não aceita alterações.', {
            acao: { texto: 'Ver resultado \u2192', href: URL_RESULTADO.replace('{id}', estado.tentativa.id) }
        });
    }

    // ---------------------------------------------------------------- reset --
    async function reiniciarTentativa() {
        estado.reiniciando = true;
        pararCronometro();
        congelarOpcoes(true);
        esconderAlerta();
        indicadorGeral('resetando');

        try {
            const resposta = await comTimeout('/api/tentativas/' + estado.tentativa.id, { method: 'DELETE' });

            if (resposta.status !== 204) {
                if (resposta.status === 409) { travarTentativaFinalizada(); return; }
                const d = await resposta.json().catch(function () { return null; });
                exibirAlerta('erro', mensagemDeErro(resposta.status, d && d.mensagem));
                return;
            }

            limparTempoSalvo();

            estado.confirmadas.clear(); estado.intencao.clear(); estado.feedback.clear();
            estado.falhas.clear(); estado.emVoo.clear();
            estado.contagemServidor = null; estado.todasQuestoes = [];
            $('lista-questoes').replaceChildren();
            $('cartao-grid').replaceChildren();
            estado.cards.clear(); estado.cartao.clear();

            $('stat-respondidas').textContent = '0';
            $('stat-brancas').textContent = String(estado.total);
            $('stat-acertos').innerHTML = estado.modoEstudo ? '0' : '&mdash;';
            $('stat-erros').innerHTML = estado.modoEstudo ? '0' : '&mdash;';
            $('stat-nota').innerHTML = estado.modoEstudo ? '0' : '&mdash;';
            $('cartao-contador').textContent = '0 / ' + estado.total;
            atualizarBannerPendentes();

            await boot();
            indicadorGeral('reiniciada');
        } catch (erro) {
            exibirAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao resetar. Nada foi apagado.'));
        } finally {
            estado.reiniciando = false;
            if (!estado.finalizada) congelarOpcoes(false);
        }
    }

    // ------------------------------------------------------------ finalizar --
    function pedirFinalizacao() {
        if (estado.finalizada || estado.reiniciando) return;
        if (estado.falhas.size > 0) {
            exibirAlerta('aviso', 'Há respostas não salvas. Reenvie-as antes de finalizar para não perdê-las.');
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
                    const resposta = await comTimeout('/api/tentativas/' + estado.tentativa.id + '/finalizar', { method: 'POST' });
                    if (resposta.ok) {
                        pararCronometro();
                        limparTempoSalvo();
                        window.location.href = URL_RESULTADO.replace('{id}', estado.tentativa.id);
                    } else if (resposta.status === 409) {
                        travarTentativaFinalizada();
                    } else {
                        const d = await resposta.json().catch(function () { return null; });
                        exibirAlerta('erro', mensagemDeErro(resposta.status, d && d.mensagem));
                    }
                } catch (erro) {
                    exibirAlerta('erro', mensagemDeExcecao(erro, 'Falha de conexão ao finalizar.'));
                }
            }
        });
    }

    // ---------------------------------------------------------------- modal --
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

    // ------------------------------------------------------------- ligações --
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

    $('btn-modo').addEventListener('click', async function () {
        if (estado.reiniciando) return;
        estado.modoEstudo = !estado.modoEstudo;
        salvarModo(estado.modoEstudo);
        atualizarBotaoModo();
        if (estado.modoEstudo) await liberarGabaritosDasRespondidas();
        else {
            estado.cards.forEach(function (_c, id) { renderFeedback(id); });
            atualizarPlacar();
        }
    });

    $('btn-resetar').addEventListener('click', function () {
        if (estado.finalizada || estado.reiniciando) return;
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

    $('btn-finalizar').addEventListener('click', pedirFinalizacao);

    $('btn-finalizar-rodape').addEventListener('click', pedirFinalizacao);
    $('btn-reenviar-todas').addEventListener('click', reenviarTodas);
    $('btn-topo').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

    $('filtro-disciplina').addEventListener('change', function () { carregarQuestoes(this.value); });

    $('alerta-retry').addEventListener('click', function () {
        if ($('conteudo').classList.contains('hidden')) boot();
        else carregarQuestoes(estado.filtroAtual);
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') fecharModal();
    });

    window.addEventListener('online', function () { if (estado.falhas.size > 0) reenviarTodas(); });
    window.addEventListener('beforeunload', function (e) {
        if (estado.falhas.size > 0 || estado.emVoo.size > 0) { e.preventDefault(); e.returnValue = ''; }
    });

    atualizarBotaoModo();
    boot();
})();