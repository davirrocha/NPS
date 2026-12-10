
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Importações
const db = require('./config/database');
const respostasRoutes = require('./routes/respostas');

// Configurações
app.use(cors());
app.use(express.json());

// Rotas
app.use('/api/respostas', respostasRoutes);

// Rota inicial
app.get('/', (req, res) => {
    res.send('Servidor da NPS H4 Solutions funcionando!');
});

// Rota de teste da API
app.get('/api/status', (req, res) => {
    res.json({
        status: 'online',
        mensagem: 'API NPS funcionando corretamente!'
    });
});

// Inicialização do servidor
const PORT = process.env.PORT || 3000;

async function testarBanco() {
    try {
        const conexao = await db.getConnection();

        console.log('MySQL conectado com sucesso!');

        conexao.release();
    } catch (erro) {
        console.error('Erro ao conectar ao MySQL:', erro.message);
    }
}

testarBanco();

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});
