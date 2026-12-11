
/* ==========================================
   CONFIGURAÇÕES
========================================== */

const ambienteLocal = ['localhost', '127.0.0.1']
    .includes(window.location.hostname);

const API_URL = ambienteLocal
    ? 'http://localhost:3000/api'
    : 'https://api-nps.h4solution.com.br/api';

const TIMEOUT_REQUISICAO = 10000;


/* ==========================================
   ELEMENTOS HTML
========================================== */

const loginForm = document.getElementById('loginForm');
const mensagemErro = document.getElementById('mensagemErro');
const btnLogin = document.getElementById('btnLogin');

const campoEmail = document.getElementById('email');
const campoSenha = document.getElementById('senha');

let autenticando = false;


/* ==========================================
   LOGIN ADMINISTRATIVO
========================================== */

loginForm.addEventListener('submit', async (event) => {

    event.preventDefault();

    if (autenticando) return;

    mensagemErro.textContent = '';

    const email = campoEmail.value.trim();
    const senha = campoSenha.value;

    // VALIDAR CREDENCIAIS

    if (
        !email ||
        !senha ||
        email.length > 150 ||
        new TextEncoder().encode(senha).length > 72
    ) {

        mensagemErro.textContent =
            'Informe um e-mail e uma senha válidos.';

        return;

    }

    autenticando = true;

    btnLogin.disabled = true;
    btnLogin.textContent = 'Entrando...';

    const controlador = new AbortController();

    const timeout = setTimeout(() => {

        controlador.abort();

    }, TIMEOUT_REQUISICAO);

    try {

        // ENVIAR CREDENCIAIS

        const response = await fetch(
            `${API_URL}/auth/login`,
            {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({
                    email,
                    senha
                }),

                cache: 'no-store',

                signal: controlador.signal

            }
        );

        // TRATAR LIMITE DE TENTATIVAS

        if (response.status === 429) {

            mensagemErro.textContent =
                'Muitas tentativas de login. ' +
                'Aguarde alguns minutos e tente novamente.';

            return;

        }

        // TRATAR CREDENCIAIS INVÁLIDAS

        if (response.status === 401) {

            mensagemErro.textContent =
                'E-mail ou senha inválidos.';

            return;

        }

        // VALIDAR RESPOSTA DA API

        const contentType =
            response.headers.get('content-type') || '';

        if (!contentType.includes('application/json')) {

            throw new Error('Resposta inválida da API.');

        }

        const dados = await response.json();

        if (!response.ok) {

            mensagemErro.textContent =
                typeof dados?.erro === 'string'

                    ? dados.erro

                    : 'Não foi possível realizar o login.';

            return;

        }

        // VALIDAR TOKEN RECEBIDO

        if (
            typeof dados?.token !== 'string' ||
            dados.token.split('.').length !== 3 ||
            dados.token.split('.').some(parte => !parte)
        ) {

            throw new Error('Token inválido ou não recebido.');

        }

        // VALIDAR DADOS DO USUÁRIO

        if (
            !dados.usuario ||
            !Number.isSafeInteger(dados.usuario.id) ||
            dados.usuario.id <= 0 ||
            typeof dados.usuario.nome !== 'string' ||
            typeof dados.usuario.email !== 'string'
        ) {

            throw new Error('Dados do usuário inválidos.');

        }

        // ARMAZENAR SESSÃO

        sessionStorage.setItem(
            'usuario',
            JSON.stringify(dados.usuario)
        );

        sessionStorage.setItem(
            'token',
            dados.token
        );

        // LIMPAR CAMPO DE SENHA

        campoSenha.value = '';

        // REDIRECIONAR PARA O PAINEL

        window.location.replace('index.html');

    } catch (erro) {

        sessionStorage.removeItem('token');
        sessionStorage.removeItem('usuario');

        if (erro.name === 'AbortError') {

            mensagemErro.textContent =
                'O servidor demorou para responder. ' +
                'Tente novamente.';

        } else {

            console.error(
                'Erro na autenticação:',
                erro.message
            );

            mensagemErro.textContent =
                'Não foi possível realizar o login. ' +
                'Tente novamente.';

        }

    } finally {

        clearTimeout(timeout);

        autenticando = false;

        btnLogin.disabled = false;
        btnLogin.textContent = 'Entrar';

    }

});
