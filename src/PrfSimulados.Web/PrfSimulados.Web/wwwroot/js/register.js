// ============================================================================
// wwwroot/js/register.js — Tela de Cadastro (RF01).
// Consome POST /api/auth/register (Bloco 6: 201 Created / 400 / 409) via fetch puro.
// O cadastro é público e NÃO usa token: nada é gravado no localStorage aqui
// (o token JWT só é obtido e armazenado pela tela de Login).
// ============================================================================
(function () {
    'use strict';

    const form = document.getElementById('form-cadastro');
    if (!form) return; // segurança: script só age na tela de cadastro

    const campoNome = document.getElementById('nome');
    const campoEmail = document.getElementById('email');
    const campoSenha = document.getElementById('senha');
    const botao = document.getElementById('btn-cadastrar');
    const textoBotao = document.getElementById('btn-texto');
    const spinner = document.getElementById('btn-spinner');
    const alerta = document.getElementById('alerta-cadastro');
    const toggleSenha = document.getElementById('toggle-senha');

    const URL_API_REGISTRO = '/api/auth/register';
    const URL_DESTINO = form.dataset.redirectUrl || '/Auth/Login'; // RF01: cadastrar → entrar

    // ------------------------------------------------------------------ UI --
    const CLASSES_BASE = 'mb-4 rounded-lg px-4 py-3 text-sm border ';
    const ESTILOS = {
        sucesso: 'bg-green-50 border-green-300 text-green-800',
        erro: 'bg-red-50 border-red-300 text-red-800',
        aviso: 'bg-amber-50 border-amber-300 text-amber-800'
    };

    // Monta o alerta com DOM seguro (textContent, nunca innerHTML com dados da API).
    // "erros" é a lista retornada pelo 400 da API (ValidarCadastro do AuthService).
    function exibirAlerta(tipo, mensagem, erros) {
        alerta.replaceChildren();

        const paragrafo = document.createElement('p');
        paragrafo.textContent = mensagem;
        alerta.appendChild(paragrafo);

        if (Array.isArray(erros) && erros.length > 0) {
            const lista = document.createElement('ul');
            lista.className = 'mt-2 list-disc pl-5 space-y-0.5';
            erros.forEach(function (item) {
                const li = document.createElement('li');
                li.textContent = String(item);
                lista.appendChild(li);
            });
            alerta.appendChild(lista);
        }

        alerta.className = CLASSES_BASE + (ESTILOS[tipo] || ESTILOS.erro);
    }

    function ocultarAlerta() {
        alerta.className = 'hidden ' + CLASSES_BASE;
        alerta.replaceChildren();
    }

    function alternarCarregamento(carregando) {
        botao.disabled = carregando;
        botao.setAttribute('aria-busy', String(carregando));
        spinner.classList.toggle('hidden', !carregando);
        textoBotao.textContent = carregando ? 'Criando conta...' : 'Criar conta';
        botao.classList.toggle('opacity-70', carregando);
        botao.classList.toggle('cursor-not-allowed', carregando);
        campoNome.disabled = carregando;
        campoEmail.disabled = carregando;
        campoSenha.disabled = carregando;
    }

    // Mapeamento amigável de status. O contrato do register define 201/400/409;
    // 401/403/404 são tratados defensivamente (mensagens da API têm prioridade).
    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 400: return mensagemApi || 'Dados inválidos. Corrija os campos abaixo:';
            case 401: return 'Não autenticado. Faça login e tente novamente.';
            case 403: return 'Acesso negado: você não tem permissão para esta operação.';
            case 404: return 'Serviço não encontrado no momento. Tente novamente mais tarde.';
            case 409: return mensagemApi || 'E-mail já cadastrado';
            default: return 'Erro inesperado ao criar a conta. Tente novamente em instantes.';
        }
    }

    // ------------------------------------------- Checklist ao vivo (RN01) --
    // Espelha o servidor: \p{Lu} ≈ char.IsUpper e \p{Nd} ≈ char.IsDigit (C#).
    function avaliarRegras(senha) {
        return {
            tamanho: senha.length >= 8,
            maiuscula: /\p{Lu}/u.test(senha),
            numero: /\p{Nd}/u.test(senha)
        };
    }

    function atualizarChecklist() {
        const regras = avaliarRegras(campoSenha.value);
        const itens = {
            'req-tamanho': regras.tamanho,
            'req-maiuscula': regras.maiuscula,
            'req-numero': regras.numero
        };
        Object.keys(itens).forEach(function (id) {
            const item = document.getElementById(id);
            const ok = itens[id];
            item.classList.toggle('text-green-600', ok);
            item.classList.toggle('text-slate-400', !ok);
            item.querySelector('.icone').innerHTML = ok ? '&#10003;' : '&#9675;';
        });
    }
    campoSenha.addEventListener('input', atualizarChecklist);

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

        const nome = campoNome.value.trim();
        const email = campoEmail.value.trim();
        const senha = campoSenha.value; // senha NÃO é trimada: espaços são significativos

        // Validação local (espelho da RN01 e dos limites do DDL). O servidor
        // revalida tudo e é a fonte da verdade (400 com lista de erros).
        const problemas = [];
        if (!nome) problemas.push('Informe seu nome.');
        if (!email) problemas.push('Informe seu e-mail.');
        else if (!campoEmail.checkValidity()) problemas.push('Informe um e-mail válido.');

        const regras = avaliarRegras(senha);
        if (!regras.tamanho) problemas.push('A senha deve ter no mínimo 8 caracteres.');
        if (!regras.maiuscula) problemas.push('A senha deve conter pelo menos 1 letra maiúscula.');
        if (!regras.numero) problemas.push('A senha deve conter pelo menos 1 número.');

        if (problemas.length > 0) {
            exibirAlerta('aviso', 'Antes de continuar, verifique:', problemas);
            (!nome ? campoNome : !email || !campoEmail.checkValidity() ? campoEmail : campoSenha).focus();
            return;
        }

        alternarCarregamento(true);
        let cadastrado = false;

        // Timeout defensivo (15s) para a UI não travar em caso de rede/API fora do ar
        const controlador = new AbortController();
        const temporizador = setTimeout(function () { controlador.abort(); }, 15000);

        try {
            const resposta = await fetch(URL_API_REGISTRO, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // Exatamente o corpo do Bloco 6 — sem campo "perfil" (RN02: sempre 'Aluno')
                body: JSON.stringify({ nome: nome, email: email, senha: senha }),
                signal: controlador.signal
            });

            const dados = await resposta.json().catch(function () { return null; });

            if (resposta.status === 201) {
                // UsuarioCriadoDto: { id, nome, email, perfil, criadoEm }
                // Nada vai para o localStorage: o token só é obtido no login.
                cadastrado = true;
                const nomeCriado = (dados && dados.nome) ? dados.nome : nome;
                exibirAlerta('sucesso', 'Conta criada para ' + nomeCriado + ' (perfil Aluno)! Redirecionando para o login...');
                setTimeout(function () { window.location.href = URL_DESTINO; }, 1200);
                return; // mantém o botão desabilitado até o redirecionamento
            }

            exibirAlerta('erro', mensagemDeErro(resposta.status, dados && dados.mensagem), dados && dados.erros);

            if (resposta.status === 409) {
                // Atalho amigável: quem já tem conta pode ir direto ao login
                const link = document.createElement('a');
                link.href = '/Auth/Login';
                link.className = 'mt-2 inline-block font-medium underline';
                link.textContent = 'Já tem conta? Entrar';
                alerta.appendChild(link);
                campoEmail.focus();
                campoEmail.select();
            }
        } catch (erro) {
            exibirAlerta('erro', erro.name === 'AbortError'
                ? 'A conexão demorou demais. Verifique sua internet e tente novamente.'
                : 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
        } finally {
            clearTimeout(temporizador);
            if (!cadastrado) alternarCarregamento(false);
        }
    });
})();