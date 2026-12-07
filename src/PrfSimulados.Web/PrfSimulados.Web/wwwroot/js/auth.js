// ============================================================================
// wwwroot/js/auth.js — Utilitários de autenticação JWT (reutilizável).
// REGRA DO PROJETO: o localStorage guarda SOMENTE o token JWT.
// Dados de simulado (respostas, progresso, cronômetro) NUNCA vão para o
// localStorage — a persistência é no MySQL, via API (RF03 / RN05).
// ============================================================================
(function (global) {
    'use strict';

    const CHAVE_TOKEN = 'prf.jwt';
    const URL_LOGIN = '/Auth/Login';

    function salvarToken(token) { localStorage.setItem(CHAVE_TOKEN, token); }
    function obterToken() { return localStorage.getItem(CHAVE_TOKEN); }
    function limparToken() { localStorage.removeItem(CHAVE_TOKEN); }

    // fetch autenticado: envia "Authorization: Bearer <token>" (Blocos 3 e 6).
    // Será usado pelas próximas telas (catálogo, simulado, resultado).
    // Em 401 (token expirado/inválido): limpa o token e volta ao login (RF02).
    async function fetchAutenticado(url, opcoes = {}) {
        const token = obterToken();
        const headers = Object.assign({}, opcoes.headers, token ? { Authorization: 'Bearer ' + token } : {});
        const resposta = await fetch(url, Object.assign({}, opcoes, { headers }));

        if (resposta.status === 401) {
            limparToken();
            global.location.href = URL_LOGIN;
            throw new Error('Sessão expirada. Faça login novamente.');
        }
        return resposta;
    }

    global.Auth = { salvarToken, obterToken, limparToken, fetchAutenticado };
})(window);