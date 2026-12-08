// ============================================================================
// wwwroot/js/catalogo.js — Catálogo de Simulados (RF02).
// Consome GET /api/simulados?nivel=... (Bloco 6: 200 OK / 401) via fetch puro,
// com Authorization: Bearer através do Auth.fetchAutenticado (auth.js).
// Em 401 o auth.js limpa o token e redireciona ao login (cenário do Anexo II).
// REGRA: nada de dados no localStorage — o filtro ativo vive apenas na URL.
// ============================================================================
(function () {
    'use strict';

    const grid = document.getElementById('grid-simulados');
    if (!grid) return; // script só age na tela de catálogo

    const alerta = document.getElementById('alerta-catalogo');
    const alertaMensagem = document.getElementById('alerta-mensagem');
    const btnTentar = document.getElementById('btn-tentar-novamente');
    const estadoVazio = document.getElementById('estado-vazio');
    const mensagemVazio = document.getElementById('mensagem-vazio');
    const btnVerTodos = document.getElementById('btn-ver-todos');
    const btnSair = document.getElementById('btn-sair');
    const barraProgresso = document.getElementById('barra-progresso');
    const textoProgresso = document.getElementById('texto-progresso');

    const URL_API = '/api/simulados';
    const URL_SIMULADO = grid.dataset.urlSimulado || '/Simulado/{id}';  // view MVC (RF03, próxima etapa)
    const URL_RESULTADO = grid.dataset.urlResultado || '/Resultado/{id}'; // view MVC (RF04, próxima etapa)

    const NIVEIS_VALIDOS = ['', 'FACIL', 'MEDIO', 'DIFICIL', 'EXTREMO'];
    let nivelAtual = (new URLSearchParams(window.location.search).get('nivel') || '').toUpperCase();
    if (!NIVEIS_VALIDOS.includes(nivelAtual)) nivelAtual = '';
    let carregando = false;

    // Sem token nem chega a chamar a API: direto ao login (RF02)
    if (!window.Auth || !window.Auth.obterToken()) {
        window.location.href = '/Auth/Login';
        return;
    }

    // ----------------------------------------------------------- Aparência --
    const NIVEIS = {
        FACIL: { rotulo: '\u{1F7E2} Fácil', classes: 'bg-green-100 text-green-800 border-green-300' },
        MEDIO: { rotulo: '\u{1F535} Médio', classes: 'bg-blue-100 text-blue-800 border-blue-300' },
        DIFICIL: { rotulo: '\u{1F7E0} Difícil', classes: 'bg-orange-100 text-orange-800 border-orange-300' },
        EXTREMO: { rotulo: '\u{1F534} Extremo', classes: 'bg-red-100 text-red-800 border-red-300' }
    };
    const STATUS = {
        NAO_INICIADO: {
            rotulo: 'Não iniciado', classes: 'bg-slate-100 text-slate-600',
            acao: 'Iniciar simulado', acaoClasses: 'bg-blue-900 hover:bg-blue-800'
        },
        EM_ANDAMENTO: {
            rotulo: 'Em andamento', classes: 'bg-amber-100 text-amber-800',
            acao: 'Retomar simulado', acaoClasses: 'bg-amber-600 hover:bg-amber-500'
        },
        CONCLUIDO: {
            rotulo: 'Concluído', classes: 'bg-green-100 text-green-800',
            acao: 'Ver resultado', acaoClasses: 'bg-green-700 hover:bg-green-600'
        }
    };
    const CHIP_BASE = 'filtro-chip rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ';
    const CHIP_ATIVO = 'bg-blue-900 text-white border-blue-900';
    const CHIP_INATIVO = 'bg-white text-slate-600 border-slate-300 hover:border-blue-700 hover:text-blue-800';

    // ------------------------------------------------------------------ UI --
    function mostrarErro(mensagem) {
        alertaMensagem.textContent = mensagem;
        alerta.classList.remove('hidden');
    }
    function esconderErro() { alerta.classList.add('hidden'); }

    function limparGrid() {
        grid.replaceChildren();
        grid.setAttribute('aria-busy', 'false');
    }

    function renderizarEsqueletos() {
        grid.replaceChildren();
        const fragmento = document.createDocumentFragment();
        const template = document.getElementById('template-skeleton');
        for (let i = 0; i < 6; i++) fragmento.appendChild(template.content.cloneNode(true));
        grid.appendChild(fragmento);
        grid.setAttribute('aria-busy', 'true');
    }

    // Contrato define 200/401; demais status são tratados defensivamente.
    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 403: return 'Acesso negado: você não tem permissão para ver este conteúdo.';
            case 404: return 'Serviço não encontrado no momento. Tente novamente mais tarde.';
            case 409: return mensagemApi || 'Conflito de dados. Atualize a página e tente novamente.';
            default: return 'Erro inesperado ao carregar o catálogo. Tente novamente em instantes.';
        }
    }

    function atualizarChips() {
        document.querySelectorAll('.filtro-chip').forEach(function (chip) {
            const ativo = (chip.dataset.nivel || '') === nivelAtual;
            chip.className = CHIP_BASE + (ativo ? CHIP_ATIVO : CHIP_INATIVO);
            chip.setAttribute('aria-pressed', String(ativo));
        });
    }

    // ------------------------------------------------------- Renderização --
    function montarCard(item) {
        const card = document.getElementById('template-card').content.cloneNode(true);
        const nivel = NIVEIS[item.nivel] || { rotulo: item.nivel, classes: 'bg-slate-100 text-slate-700 border-slate-300' };
        const status = STATUS[item.statusAluno] || STATUS.NAO_INICIADO;

        const elNivel = card.querySelector('[data-campo="nivel"]');
        elNivel.textContent = nivel.rotulo;
        elNivel.className += ' ' + nivel.classes;

        const elStatus = card.querySelector('[data-campo="status"]');
        elStatus.textContent = status.rotulo;
        elStatus.className += ' ' + status.classes;

        // textContent sempre: dados da API nunca entram via innerHTML (XSS-safe)
        card.querySelector('[data-campo="titulo"]').textContent = item.titulo;
        card.querySelector('[data-campo="descricao"]').textContent = item.descricao || 'Sem descrição.';
        card.querySelector('[data-campo="qtd"]').textContent = item.qtdQuestoes;

        const acao = card.querySelector('[data-campo="acao"]');
        acao.textContent = status.acao;
        acao.className += ' ' + status.acaoClasses;
        // Concluído → resultado da última tentativa; senão → tela do simulado (iniciar/retomar)
        acao.href = (item.statusAluno === 'CONCLUIDO' && item.tentativaId != null)
            ? URL_RESULTADO.replace('{id}', item.tentativaId)
            : URL_SIMULADO.replace('{id}', item.id);

        return card;
    }

    function atualizarResumo(itens) {
        const total = itens.length;
        const concluidos = itens.filter(function (i) { return i.statusAluno === 'CONCLUIDO'; }).length;
        const andamento = itens.filter(function (i) { return i.statusAluno === 'EM_ANDAMENTO'; }).length;

        document.getElementById('resumo-exibidos').textContent = total;
        document.getElementById('resumo-concluidos').textContent = concluidos;
        document.getElementById('resumo-andamento').textContent = andamento;
        document.getElementById('resumo-nao-iniciados').textContent = total - concluidos - andamento;

        const pct = total ? Math.round((concluidos / total) * 100) : 0;
        barraProgresso.style.width = pct + '%';
        textoProgresso.textContent = concluidos + ' de ' + total + ' concluídos (' + pct + '%)';
    }

    function renderizar(itens) {
        limparGrid();
        atualizarResumo(itens);

        if (itens.length === 0) {
            mensagemVazio.textContent = nivelAtual
                ? 'Nenhum simulado publicado neste nível ainda. A gestão publica novos simulados assim que o banco de questões do nível é completado.'
                : 'Nenhum simulado publicado no momento. Volte em breve!';
            btnVerTodos.classList.toggle('hidden', !nivelAtual);
            estadoVazio.classList.remove('hidden');
            return;
        }

        estadoVazio.classList.add('hidden');
        const fragmento = document.createDocumentFragment();
        itens.forEach(function (item) { fragmento.appendChild(montarCard(item)); });
        grid.appendChild(fragmento);
    }

    // ------------------------------------------------------------ Carga ----
    async function carregar() {
        if (carregando) return;
        carregando = true;
        esconderErro();
        estadoVazio.classList.add('hidden');
        renderizarEsqueletos();

        const url = nivelAtual ? URL_API + '?nivel=' + encodeURIComponent(nivelAtual) : URL_API;

        // Timeout defensivo (15s) para a UI não travar com a API fora do ar
        const controlador = new AbortController();
        const temporizador = setTimeout(function () { controlador.abort(); }, 15000);

        try {
            // Bearer enviado pelo auth.js; 401 → limpa token e redireciona ao login
            const resposta = await window.Auth.fetchAutenticado(url, { signal: controlador.signal });
            const dados = await resposta.json().catch(function () { return null; });

            if (resposta.ok) {
                renderizar(Array.isArray(dados) ? dados : []);
            } else {
                limparGrid();
                atualizarResumo([]);
                mostrarErro(mensagemDeErro(resposta.status, dados && dados.mensagem));
            }
        } catch (erro) {
            limparGrid();
            atualizarResumo([]);
            if (erro.name === 'AbortError') {
                mostrarErro('A conexão demorou demais. Verifique sua internet e tente novamente.');
            } else if (erro.message === 'Sessão expirada. Faça login novamente.') {
                mostrarErro(erro.message); // auth.js já está redirecionando ao login
            } else {
                mostrarErro('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
            }
        } finally {
            clearTimeout(temporizador);
            carregando = false;
        }
    }

    // ------------------------------------------------------------ Filtros --
    function definirFiltro(nivel) {
        if (carregando || nivel === nivelAtual) return;
        nivelAtual = nivel;
        atualizarChips();

        // Filtro persiste na URL (sobrevive ao F5) — nunca no localStorage
        const params = new URLSearchParams(window.location.search);
        if (nivelAtual) params.set('nivel', nivelAtual); else params.delete('nivel');
        const query = params.toString();
        history.replaceState(null, '', window.location.pathname + (query ? '?' + query : ''));

        carregar();
    }

    document.querySelectorAll('.filtro-chip').forEach(function (chip) {
        chip.addEventListener('click', function () { definirFiltro(chip.dataset.nivel || ''); });
    });
    btnVerTodos.addEventListener('click', function () { definirFiltro(''); });
    btnTentar.addEventListener('click', carregar);

    btnSair.addEventListener('click', function () {
        window.Auth.limparToken(); // remove SOMENTE o token
        window.location.href = '/Auth/Login';
    });

    // ------------------------------------------------------------- Início --
    atualizarChips();
    carregar();
})();