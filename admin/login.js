const ambienteLocal = ['localhost', '127.0.0.1']
    .includes(window.location.hostname);

const API_URL = ambienteLocal
    ? 'http://localhost:3000/api'
    : 'https://api-nps.h4solution.com.br/api';

const loginForm = document.getElementById('loginForm');
const mensagemErro = document.getElementById('mensagemErro');
const btnLogin = document.getElementById('btnLogin');

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('email').value.trim();
    const senha = document.getElementById('senha').value;

    mensagemErro.textContent = '';

    btnLogin.disabled = true;
    btnLogin.textContent = 'Entrando...';

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email,
                senha
            })
        });

        const dados = await response.json();

        if (!response.ok) {
            mensagemErro.textContent =
                dados.erro || 'E-mail ou senha inválidos.';
            return;
        }

        if (!dados.token) {
            throw new Error('Token não recebido.');
        }

        // Armazenar a sessão do administrador
        sessionStorage.setItem('token', dados.token);
        sessionStorage.setItem(
            'usuario',
            JSON.stringify(dados.usuario)
        );

        // Redirecionar para o painel administrativo
        window.location.replace('index.html');

    } catch (erro) {
        console.error('Erro na autenticação:', erro);

        mensagemErro.textContent =
            'Não foi possível realizar o login. Tente novamente.';

    } finally {
        btnLogin.disabled = false;
        btnLogin.textContent = 'Entrar';
    }
});
