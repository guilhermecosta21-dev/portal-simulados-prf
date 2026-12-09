// ============================================================================
// wwwroot/js/resultado.js — Resultado e Diagnóstico (RF04).
// FONTE DO BOLETIM: GET /api/tentativas/{id}/resultado (Bloco 6: 200/403/404).
// Auxiliares (todos do Bloco 6):
//   GET  /api/tentativas/{id}/questoes  → desambigua o 404 (status real) e
//                                         alimenta a revisão comentada (RN07);
//   POST /api/tentativas/{id}/finalizar → "Finalizar agora" (se EM_ANDAMENTO);
//   POST /api/simulados/{id}/tentativas → "Refazer" (nova tentativa; a finalizada
//                                         é histórico — DELETE daria 409).
// Bearer via Auth.fetchAutenticado; 401 → login. localStorage SÓ para o token.
// ============================================================================
(function () {
    'use strict';

    const pagina = document.getElementById('pagina-resultado');
    if (!pagina) return;

    const TENTATIVA_ID = parseInt(pagina.dataset.tentativaId, 10);
    const URL_CATALOGO = pagina.dataset.urlCatalogo || '/Catalogo';
    const URL_SIMULADO = pagina.dataset.urlSimulado || '/Simulado/{id}';

    if (!window.Auth || !window.Auth.obterToken()) { window.location.href = '/Auth/Login'; return; }
    if (!Number.isInteger(TENTATIVA_ID)) { window.location.href = URL_CATALOGO; return; }

    const $ = function (id) { return document.getElementById(id); };
    const api = function (url, opcoes) { return window.Auth.fetchAutenticado(url, opcoes); };

    const estado = {
        resultado: null,
        ordem: 'edital',                 // 'edital' | 'pior'
        grafico: null,
        carregando: false,
        revisao: { carregada: false, itens: [], disciplina: '', resultado: '' }
    };

    // RN06: rótulos da Spec e cores do gráfico
    const CLASSIFICACAO = {
        MELHOR: { rotulo: 'Melhor Desempenho', cor: '#16a34a', badge: 'bg-green-100 text-green-800' },
        PRECISA_MELHORAR: { rotulo: 'Precisa Melhorar', cor: '#d97706', badge: 'bg-amber-100 text-amber-800' },
        RUIM: { rotulo: 'Desempenho Ruim', cor: '#dc2626', badge: 'bg-red-100 text-red-800' }
    };

    // ------------------------------------------------------------------ UI --
    function mostrarErro(mensagem, acao, comRetry) {
        $('alerta-mensagem').textContent = mensagem;
        const link = $('alerta-acao');
        if (acao) { link.textContent = acao.texto; link.href = acao.href; link.classList.remove('hidden'); }
        else link.classList.add('hidden');
        $('alerta-retry').classList.toggle('hidden', !comRetry);
        $('alerta-resultado').classList.remove('hidden');
    }
    function esconderErro() { $('alerta-resultado').classList.add('hidden'); }

    // GET resultado: 200/403/404. 409 é defensivo (não previsto neste contrato).
    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 403: return 'Acesso negado: este resultado pertence a outro usuário.';
            case 404: return mensagemApi || 'Resultado não encontrado.';
            case 409: return mensagemApi || 'Conflito: a operação não é permitida no estado atual da tentativa.';
            default: return 'Erro inesperado. Tente novamente em instantes.';
        }
    }

    function fmtTempo(s) {
        const p = function (n) { return String(n).padStart(2, '0'); };
        return p(Math.floor(s / 3600)) + ':' + p(Math.floor((s % 3600) / 60)) + ':' + p(s % 60);
    }
    function fmtData(valor) {
        const d = new Date(valor);
        return isNaN(d.getTime()) ? String(valor) : d.toLocaleString('pt-BR');
    }

    // fetch com timeout defensivo (15s) — a UI nunca fica travada
    async function comTimeout(url, opcoes) {
        const controlador = new AbortController();
        const t = setTimeout(function () { controlador.abort(); }, 15000);
        try {
            return await api(url, Object.assign({}, opcoes, { signal: controlador.signal }));
        } finally { clearTimeout(t); }
    }
    function mensagemDeExcecao(erro, padrao) {
        if (erro.message === 'Sessão expirada. Faça login novamente.') return erro.message;
        if (erro.name === 'AbortError') return 'A conexão demorou demais. Verifique sua internet e tente novamente.';
        return padrao;
    }

    // ============================ GET RESULTADO =============================
    async function carregarResultado() {
        if (estado.carregando) return;
        estado.carregando = true;
        esconderErro();
        $('painel-finalizar').classList.add('hidden');
        $('conteudo').classList.add('hidden');
        $('carregamento').classList.remove('hidden');

        try {
            const resposta = await comTimeout('/api/tentativas/' + TENTATIVA_ID + '/resultado');
            const dados = await resposta.json().catch(function () { return null; });

            if (resposta.ok) { renderizarBoletim(dados); return; }

            $('carregamento').classList.add('hidden');

            if (resposta.status === 403) {
                // RN07 / Anexo II: nenhum dado do outro aluno é exibido
                mostrarErro(mensagemDeErro(403), { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO }, false);
                return;
            }
            if (resposta.status === 404) { await investigar404(); return; }

            mostrarErro(mensagemDeErro(resposta.status, dados && dados.mensagem), null, true);
        } catch (erro) {
            $('carregamento').classList.add('hidden');
            mostrarErro(mensagemDeExcecao(erro, 'Falha de conexão ao carregar o resultado.'), null, true);
        } finally {
            estado.carregando = false;
        }
    }

    // 404 no resultado pode ser: tentativa EM_ANDAMENTO (resultado ainda não
    // existe) ou tentativa inexistente. Em vez de adivinhar pela mensagem,
    // consultamos o status real via GET questoes (endpoint da Spec).
    async function investigar404() {
        try {
            const resposta = await comTimeout('/api/tentativas/' + TENTATIVA_ID + '/questoes');
            const dados = await resposta.json().catch(function () { return null; });

            if (resposta.ok && dados && dados.status === 'EM_ANDAMENTO') {
                const itens = dados.questoes || [];
                const respondidas = itens.filter(function (q) { return q.resposta !== null && q.resposta !== undefined; }).length;
                $('painel-finalizar-mensagem').textContent =
                    'Esta tentativa ainda está em andamento (' + respondidas + ' de ' + itens.length +
                    ' questões respondidas). Finalize-a para gerar o boletim com a nota líquida e o diagnóstico por disciplina.';
                $('painel-finalizar').classList.remove('hidden');
                return;
            }
            if (resposta.status === 403) {
                mostrarErro(mensagemDeErro(403), { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO }, false);
                return;
            }
            if (resposta.ok) {
                // FINALIZADA mas sem resultado: estado inesperado → tentar de novo
                mostrarErro('O boletim ainda não está disponível. Tente atualizar em instantes.', null, true);
                return;
            }
            mostrarErro('Tentativa não encontrada.', { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO }, false);
        } catch (erro) {
            mostrarErro(mensagemDeExcecao(erro, 'Falha de conexão ao verificar a tentativa.'), null, true);
        }
    }

    // ------------------------------------------------------- Renderização --
    function renderizarBoletim(dados) {
        estado.resultado = dados;

        $('titulo-simulado').textContent = 'Resultado \u2022 ' + dados.simuladoTitulo + ' (' + dados.nivel + ')';
        $('finalizada-em').textContent = fmtData(dados.finalizadaEm);
        $('tempo-decorrido').textContent = fmtTempo(dados.tempoSegundos);
        $('nota-liquida').textContent = dados.notaLiquida;
        $('total-questoes').textContent = dados.totalQuestoes;
        $('stat-acertos').textContent = dados.acertos;
        $('stat-erros').textContent = dados.erros;
        $('stat-brancos').textContent = dados.emBranco;
        $('stat-aproveitamento').textContent = dados.aproveitamento + '%';

        renderizarPrioridade(dados.disciplinas || []);
        renderizarDiagnostico();

        $('painel-finalizar').classList.add('hidden');
        $('carregamento').classList.add('hidden');
        $('conteudo').classList.remove('hidden');
    }

    // "Onde reforçar": derivado do diagnóstico (problema central do projeto)
    function renderizarPrioridade(disciplinas) {
        const painel = $('prioridade-panel');
        if (!disciplinas.length) { painel.classList.add('hidden'); return; }

        const ordenadas = disciplinas.slice().sort(function (a, b) { return a.aproveitamento - b.aproveitamento; });
        const pior = ordenadas[0];
        const melhor = ordenadas[ordenadas.length - 1];

        $('prioridade-destaque').textContent =
            'Prioridade: ' + pior.nome + ' (' + pior.aproveitamento + '% \u2022 nota ' + pior.notaLiquida + ' de ' + pior.totalQuestoes + '). ' +
            'Destaque: ' + melhor.nome + ' (' + melhor.aproveitamento + '%).';

        const chips = $('prioridade-reforcar');
        chips.replaceChildren();
        const ruins = disciplinas.filter(function (d) { return d.classificacao === 'RUIM'; });
        if (!ruins.length) {
            const span = document.createElement('span');
            span.className = 'rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800';
            span.textContent = 'Nenhuma disciplina abaixo de 50% \u2014 bom desempenho geral!';
            chips.appendChild(span);
        } else {
            ruins.forEach(function (d) {
                const span = document.createElement('span');
                span.className = 'rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800';
                span.textContent = d.nome + ' \u2022 ' + d.aproveitamento + '%';
                chips.appendChild(span);
            });
        }
        painel.classList.remove('hidden');
    }

    function disciplinasOrdenadas() {
        const lista = (estado.resultado && estado.resultado.disciplinas) ? estado.resultado.disciplinas.slice() : [];
        if (estado.ordem === 'pior') lista.sort(function (a, b) { return a.aproveitamento - b.aproveitamento; });
        else lista.sort(function (a, b) { return a.disciplinaId - b.disciplinaId; });
        return lista;
    }

    function renderizarDiagnostico() {
        const lista = disciplinasOrdenadas();
        renderizarTabela(lista);
        renderizarGrafico(lista);
    }

    function renderizarTabela(disciplinas) {
        const tbody = $('tabela-disciplinas');
        tbody.replaceChildren();
        disciplinas.forEach(function (d) {
            const info = CLASSIFICACAO[d.classificacao] || CLASSIFICACAO.RUIM;
            const tr = document.createElement('tr');
            tr.className = 'border-b border-slate-100';
            [d.nome, d.totalQuestoes, d.acertos, d.erros, d.emBranco, d.notaLiquida, d.aproveitamento + '%']
                .forEach(function (valor, i) {
                    const td = document.createElement('td');
                    td.className = 'py-2 pr-3' + (i > 0 ? ' text-center' : ' font-medium text-slate-700');
                    td.textContent = valor; // XSS-safe
                    tr.appendChild(td);
                });
            const tdClass = document.createElement('td');
            tdClass.className = 'py-2';
            const badge = document.createElement('span');
            badge.className = 'rounded-full px-2.5 py-0.5 text-xs font-semibold ' + info.badge;
            badge.textContent = info.rotulo;
            tdClass.appendChild(badge);
            tr.appendChild(tdClass);
            tbody.appendChild(tr);
        });
    }

    function renderizarGrafico(disciplinas) {
        if (typeof Chart === 'undefined') return; // CDN indisponível: a tabela mantém os dados
        if (estado.grafico) { estado.grafico.destroy(); estado.grafico = null; }

        estado.grafico = new Chart($('grafico-disciplinas').getContext('2d'), {
            type: 'bar',
            data: {
                labels: disciplinas.map(function (d) { return d.nome; }),
                datasets: [{
                    label: 'Aproveitamento (%)',
                    data: disciplinas.map(function (d) { return d.aproveitamento; }),
                    backgroundColor: disciplinas.map(function (d) {
                        return (CLASSIFICACAO[d.classificacao] || CLASSIFICACAO.RUIM).cor;
                    }),
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + '%'; } } },
                    x: { ticks: { autoSkip: false, maxRotation: 45 } }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                const d = disciplinas[context.dataIndex];
                                const info = CLASSIFICACAO[d.classificacao] || CLASSIFICACAO.RUIM;
                                return [
                                    'Aproveitamento: ' + d.aproveitamento + '% (' + info.rotulo + ')',
                                    'Nota líquida: ' + d.notaLiquida + ' de ' + d.totalQuestoes,
                                    'Acertos: ' + d.acertos + ' \u2022 Erros: ' + d.erros + ' \u2022 Branco: ' + d.emBranco
                                ];
                            }
                        }
                    }
                }
            }
        });
    }

    // ==================== FINALIZAR AGORA (POST finalizar) ==================
    $('btn-finalizar-agora').addEventListener('click', function () {
        abrirModal({
            titulo: 'Finalizar tentativa?',
            mensagem: 'Após finalizar, as respostas não podem mais ser alteradas e o boletim será gerado com a nota líquida Cebraspe e o diagnóstico por disciplina.',
            textoConfirmar: 'Finalizar',
            variante: 'primario',
            aoConfirmar: async function () {
                try {
                    const resposta = await comTimeout('/api/tentativas/' + TENTATIVA_ID + '/finalizar', { method: 'POST' });
                    if (resposta.ok || resposta.status === 409) {
                        // 200: finalizou agora. 409: já finalizada (outra aba) ou inexistente.
                        await carregarResultado();
                    } else if (resposta.status === 403) {
                        mostrarErro(mensagemDeErro(403), { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO }, false);
                    } else {
                        const d = await resposta.json().catch(function () { return null; });
                        mostrarErro(mensagemDeErro(resposta.status, d && d.mensagem), null, true);
                    }
                } catch (erro) {
                    mostrarErro(mensagemDeExcecao(erro, 'Falha de conexão ao finalizar.'), null, true);
                }
            }
        });
    });

    // ======================= REVISÃO COMENTADA (RN07) =======================
    $('btn-revisar').addEventListener('click', async function () {
        const secao = $('revisao');
        if (!secao.classList.contains('hidden')) { secao.classList.add('hidden'); return; }
        secao.classList.remove('hidden');
        if (estado.revisao.carregada) { secao.scrollIntoView({ behavior: 'smooth' }); return; }

        const lista = $('lista-revisao');
        lista.replaceChildren();
        const tpl = $('template-skeleton-revisao');
        for (let i = 0; i < 3; i++) lista.appendChild(tpl.content.cloneNode(true));
        lista.setAttribute('aria-busy', 'true');
        $('revisao-status').textContent = 'Carregando\u2026';

        try {
            const resposta = await comTimeout('/api/tentativas/' + TENTATIVA_ID + '/questoes');
            const dados = await resposta.json().catch(function () { return null; });
            if (!resposta.ok) {
                lista.replaceChildren();
                $('revisao-status').textContent = '';
                mostrarErro(mensagemDeErro(resposta.status, dados && dados.mensagem), null, false);
                return;
            }
            estado.revisao.itens = (dados && dados.questoes) || [];
            estado.revisao.carregada = true;

            // Dropdown de disciplinas a partir dos itens (sem endpoint extra)
            const select = $('filtro-revisao-disciplina');
            select.replaceChildren(new Option('Todas as Disciplinas', ''));
            const vistas = new Map();
            estado.revisao.itens.forEach(function (q) {
                if (!vistas.has(q.disciplinaId)) vistas.set(q.disciplinaId, q.disciplinaNome);
            });
            vistas.forEach(function (nome, id) { select.appendChild(new Option(nome, String(id))); });

            renderizarRevisao();
            $('revisao-status').textContent = '';
            secao.scrollIntoView({ behavior: 'smooth' });
        } catch (erro) {
            lista.replaceChildren();
            $('revisao-status').textContent = '';
            mostrarErro(mensagemDeExcecao(erro, 'Falha de conexão ao carregar a revisão.'), null, false);
        } finally {
            lista.setAttribute('aria-busy', 'false');
        }
    });

    function classificarItem(q) {
        if (q.resposta === null || q.resposta === undefined) return 'brancos';
        if (typeof q.gabarito !== 'boolean') return 'brancos';
        return q.resposta === q.gabarito ? 'acertos' : 'erros';
    }

    function renderizarRevisao() {
        const itens = estado.revisao.itens;
        const filtroDisc = estado.revisao.disciplina;
        const filtroRes = estado.revisao.resultado;

        const filtrados = itens.filter(function (q) {
            if (filtroDisc && String(q.disciplinaId) !== filtroDisc) return false;
            if (filtroRes && classificarItem(q) !== filtroRes) return false;
            return true;
        });

        const totais = { acertos: 0, erros: 0, brancos: 0 };
        itens.forEach(function (q) { totais[classificarItem(q)]++; });
        $('revisao-resumo').textContent =
            'Exibindo ' + filtrados.length + ' de ' + itens.length + ' itens \u2022 ' +
            totais.acertos + ' acertos (+1) \u2022 ' + totais.erros + ' erros (\u22121) \u2022 ' + totais.brancos + ' em branco (0)';

        const lista = $('lista-revisao');
        lista.replaceChildren();

        if (!filtrados.length) {
            const vazio = document.createElement('p');
            vazio.className = 'rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500';
            vazio.textContent = 'Nenhum item corresponde aos filtros selecionados.';
            lista.appendChild(vazio);
            return;
        }

        const template = $('template-item-revisao');
        const total = estado.resultado ? estado.resultado.totalQuestoes : itens.length;

        filtrados.forEach(function (q) {
            const item = template.content.cloneNode(true).querySelector('[data-item-revisao]');
            const tipo = classificarItem(q);
            const respondida = q.resposta !== null && q.resposta !== undefined;
            const temGabarito = typeof q.gabarito === 'boolean';

            item.classList.add(tipo === 'acertos' ? 'border-green-200' : tipo === 'erros' ? 'border-red-200' : 'border-slate-200');
            item.querySelector('[data-campo="numero"]').textContent = 'Questão ' + q.ordem + ' de ' + total;
            item.querySelector('[data-campo="disciplina"]').textContent = q.disciplinaNome;
            item.querySelector('[data-campo="enunciado"]').textContent = q.enunciado;

            const sua = item.querySelector('[data-campo="sua-resposta"]');
            sua.textContent = 'Sua resposta: ' + (respondida ? (q.resposta ? 'CERTO' : 'ERRADO') : 'EM BRANCO');
            sua.className = 'rounded-full border px-2.5 py-0.5 ' +
                (respondida ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-slate-300 bg-slate-50 text-slate-500');

            item.querySelector('[data-campo="gabarito"]').textContent =
                'Gabarito: ' + (temGabarito ? (q.gabarito ? 'CERTO' : 'ERRADO') : 'indisponível');

            const resultado = item.querySelector('[data-campo="resultado"]');
            if (tipo === 'acertos') {
                resultado.textContent = '+1 \u2022 Acertou';
                resultado.className = 'rounded-full px-2.5 py-0.5 bg-green-100 text-green-800';
            } else if (tipo === 'erros') {
                resultado.textContent = '\u22121 \u2022 Errou';
                resultado.className = 'rounded-full px-2.5 py-0.5 bg-red-100 text-red-800';
            } else {
                resultado.textContent = '0 \u2022 Em branco';
                resultado.className = 'rounded-full px-2.5 py-0.5 bg-slate-100 text-slate-600';
            }

            const comentario = item.querySelector('[data-campo="comentario"]');
            if (q.comentario) comentario.textContent = q.comentario;
            else comentario.classList.add('hidden');

            lista.appendChild(item);
        });
    }

    $('filtro-revisao-disciplina').addEventListener('change', function () {
        estado.revisao.disciplina = this.value; renderizarRevisao();
    });
    $('filtro-revisao-resultado').addEventListener('change', function () {
        estado.revisao.resultado = this.value; renderizarRevisao();
    });

    // ============ REFAZER (nova tentativa — histórico preservado) ===========
    $('btn-refazer').addEventListener('click', function () {
        if (!estado.resultado) return;
        abrirModal({
            titulo: 'Refazer este simulado?',
            mensagem: 'Este resultado é histórico e será preservado. Uma NOVA tentativa será iniciada do zero (a tentativa finalizada não é apagada).',
            textoConfirmar: 'Iniciar nova tentativa',
            variante: 'perigo',
            aoConfirmar: async function () {
                try {
                    const resposta = await comTimeout('/api/simulados/' + estado.resultado.simuladoId + '/tentativas', { method: 'POST' });
                    if (resposta.ok) {
                        window.location.href = URL_SIMULADO.replace('{id}', estado.resultado.simuladoId);
                    } else {
                        const d = await resposta.json().catch(function () { return null; });
                        mostrarErro(mensagemDeErro(resposta.status, d && d.mensagem),
                            { texto: '\u2190 Voltar ao catálogo', href: URL_CATALOGO }, false);
                    }
                } catch (erro) {
                    mostrarErro(mensagemDeExcecao(erro, 'Falha de conexão ao iniciar nova tentativa.'), null, false);
                }
            }
        });
    });

    // ----------------------------- Modal parametrizável --------------------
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

    $('ordem-grafico').addEventListener('change', function () {
        estado.ordem = this.value;
        if (estado.resultado) renderizarDiagnostico();
    });
    $('btn-atualizar').addEventListener('click', carregarResultado);
    $('alerta-retry').addEventListener('click', carregarResultado);

    // ------------------------------------------------------------- Início --
    carregarResultado();
})();