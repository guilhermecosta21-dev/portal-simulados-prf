// ============================================================================
// wwwroot/js/login.js — Tela de Login (RF01).
// Consome POST /api/auth/login (Bloco 6: 200 OK / 401) via fetch puro.
// O login é anônimo e ENTREGA o token; o header Authorization: Bearer é
// responsabilidade do auth.js nas demais chamadas autenticadas.
// ============================================================================
(function () {
    'use strict';

    const form = document.getElementById('form-login');
    if (!form) return; // segurança: script só age na tela de login

    const campoEmail = document.getElementById('email');
    const campoSenha = document.getElementById('senha');
    const botao = document.getElementById('btn-entrar');
    const textoBotao = document.getElementById('btn-texto');
    const spinner = document.getElementById('btn-spinner');
    const alerta = document.getElementById('alerta-login');
    const toggleSenha = document.getElementById('toggle-senha');

    const URL_API_LOGIN = '/api/auth/login';
    const URL_DESTINO = form.dataset.redirectUrl || '/Catalogo'; // RF01: redireciona ao catálogo

    // ------------------------------------------------------------------ UI --
    function exibirAlerta(tipo, mensagem) {
        const estilos = {
            sucesso: 'bg-green-50 border-green-300 text-green-800',
            erro: 'bg-red-50 border-red-300 text-red-800',
            aviso: 'bg-amber-50 border-amber-300 text-amber-800'
        };
        alerta.className = 'mb-4 rounded-lg px-4 py-3 text-sm border ' + (estilos[tipo] || estilos.erro);
        alerta.textContent = mensagem;
    }

    function ocultarAlerta() {
        alerta.className = 'hidden mb-4 rounded-lg px-4 py-3 text-sm border';
        alerta.textContent = '';
    }

    function alternarCarregamento(carregando) {
        botao.disabled = carregando;
        botao.setAttribute('aria-busy', String(carregando));
        spinner.classList.toggle('hidden', !carregando);
        textoBotao.textContent = carregando ? 'Entrando...' : 'Entrar';
        botao.classList.toggle('opacity-70', carregando);
        botao.classList.toggle('cursor-not-allowed', carregando);
        campoEmail.disabled = carregando;
        campoSenha.disabled = carregando;
    }

    // Mapeamento amigável de status. O contrato do login define 200/401;
    // 400/403/404/409 são tratados defensivamente (mensagens da API têm prioridade).
    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 400: return mensagemApi || 'Dados inválidos. Verifique os campos informados.';
            case 401: return mensagemApi || 'Credenciais inválidas. Verifique e-mail e senha.';
            case 403: return 'Acesso negado: sua conta não tem permissão para este recurso.';
            case 404: return 'Serviço não encontrado no momento. Tente novamente mais tarde.';
            case 409: return mensagemApi || 'Conflito de dados. Atualize a página e tente novamente.';
            default: return 'Erro inesperado ao entrar. Tente novamente em instantes.';
        }
    }

    // Mostrar/ocultar senha (JS puro, sem bibliotecas)
    toggleSenha.addEventListener('click', function () {
        const visivel = campoSenha.type === 'text';
        campoSenha.type = visivel ? 'password' : 'text';
        toggleSenha.setAttribute('aria-label', visivel ? 'Mostrar senha' : 'Ocultar senha');
        toggleSenha.innerHTML = visivel ? '&#128065;' : '&#128584;';
    });

    // ------------------------------------------------------------- Submit --
    form.addEventListener('submit', async function (evento) {
        evento.preventDefault(); // nunca posta para o MVC; o envio é via fetch
        ocultarAlerta();

        const email = campoEmail.value.trim();
        const senha = campoSenha.value;

        // Validação mínima de presença/formato. As regras de composição da RN01
        // são do CADASTRO: no login, senha fora do padrão deve chegar à API e
        // retornar 401 "Credenciais inválidas" (cenário do Anexo II).
        if (!email || !senha) {
            exibirAlerta('aviso', 'Informe e-mail e senha para entrar.');
            return;
        }
        if (!campoEmail.checkValidity()) {
            exibirAlerta('aviso', 'Informe um e-mail válido.');
            campoEmail.focus();
            return;
        }

        alternarCarregamento(true);
        let autenticado = false;

        // Timeout defensivo (15s) para a UI não travar em caso de rede/API fora do ar
        const controlador = new AbortController();
        const temporizador = setTimeout(function () { controlador.abort(); }, 15000);

        try {
            const resposta = await fetch(URL_API_LOGIN, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, senha: senha }),
                signal: controlador.signal
            });

            const dados = await resposta.json().catch(function () { return null; });

            if (resposta.ok) {
                // 200 OK — LoginResponseDto: { token, expiraEm, usuario { id, nome, email, perfil } }
                // SOMENTE o token é persistido (regra do projeto).
                window.Auth.salvarToken(dados.token);
                autenticado = true;

                const nome = (dados.usuario && dados.usuario.nome) ? dados.usuario.nome : 'aluno(a)';
                exibirAlerta('sucesso', 'Bem-vindo(a), ' + nome + '! Redirecionando ao catálogo...');
                setTimeout(function () { window.location.href = URL_DESTINO; }, 700);
                return; // mantém o botão desabilitado até o redirecionamento
            }

            exibirAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem));

            if (resposta.status === 401) {
                campoSenha.value = '';
                campoSenha.focus();
            }
        } catch (erro) {
            exibirAlerta('erro', erro.name === 'AbortError'
                ? 'A conexão demorou demais. Verifique sua internet e tente novamente.'
                : 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
        } finally {
            clearTimeout(temporizador);
            if (!autenticado) alternarCarregamento(false);
        }
    });
})();