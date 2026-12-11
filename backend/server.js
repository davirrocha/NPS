
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

require('dotenv').config();

const app = express();

// Configuração do proxy da hospedagem
if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 'loopback');
}

// ==========================================
// IMPORTAÇÕES
// ==========================================

const db = require('./config/database');
const respostasRoutes = require('./routes/respostas');
const authRoutes = require('./routes/auth');
const MySQLRateLimitStore = require('./stores/mysqlRateLimitStore');

// ==========================================
// SEGURANÇA
// ==========================================

if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET não configurado.');
}

app.disable('x-powered-by');

app.use(helmet());

// ==========================================
// CONFIGURAÇÃO CORS
// ==========================================

const origensPermitidas = [
    'https://nps.h4solution.com.br',
    'https://admin-nps.h4solution.com.br'
];

if (process.env.NODE_ENV !== 'production') {
    origensPermitidas.push(
        'http://localhost:5500',
        'http://127.0.0.1:5500',
        'http://localhost:3000'
    );
}

app.use(cors({
    origin: (origin, callback) => {

        if (!origin || origensPermitidas.includes(origin)) {
            return callback(null, true);
        }

        return callback(null, false);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));



// ==========================================
// ARMAZENAMENTO PERSISTENTE DO RATE LIMIT
// ==========================================

const storeGeral = new MySQLRateLimitStore('global:');
const storeLogin = new MySQLRateLimitStore('login:');
const storeRespostas = new MySQLRateLimitStore('respostas:');

// ==========================================
// LIMITES DE REQUISIÇÕES
// ==========================================

const limiteGeral = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    store: storeGeral,
    passOnStoreError: false,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        erro: 'Muitas requisições. Tente novamente mais tarde.'
    }
});

const limiteLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    store: storeLogin,
    passOnStoreError: false,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        erro: 'Muitas tentativas de login. Aguarde 15 minutos.'
    }
});

const limiteRespostas = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    store: storeRespostas,
    passOnStoreError: false,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        erro: 'Limite de avaliações atingido. Tente novamente mais tarde.'
    }
});

app.use('/api', limiteGeral);

app.use('/api/auth/login', limiteLogin);

app.post('/api/respostas', limiteRespostas);

app.use(express.json({ limit: '100kb' }));

// ==========================================
// ROTAS
// ==========================================

app.use('/api/auth', authRoutes);
app.use('/api/respostas', respostasRoutes);

app.get('/', (req, res) => {
    res.send('Servidor da NPS H4 Solutions funcionando!');
});

// ==========================================
// STATUS DA API
// ==========================================

app.get('/api/status', async (req, res) => {

    try {

        await db.query('SELECT 1');

        return res.json({
            status: 'online',
            mensagem: 'API NPS funcionando corretamente!',
            banco: 'conectado'
        });

    } catch (erro) {

        return res.status(503).json({
            status: 'indisponivel',
            banco: 'desconectado'
        });

    }

});

// ==========================================
// LIMPEZA DOS REGISTROS EXPIRADOS
// ==========================================

async function limparRateLimits() {

    try {

        await storeGeral.cleanup();

    } catch (erro) {

        console.error(
            'Erro ao limpar registros do rate limit:',
            erro.message
        );

    }

}

// ==========================================
// TRATAMENTO DE ERROS
// ==========================================

app.use((erro, req, res, next) => {

    console.error('Erro na API:', erro.message);

    if (res.headersSent) {
        return next(erro);
    }

    const status = erro.status || erro.statusCode || 500;

    if (status === 400) {
        return res.status(400).json({
            erro: 'Requisição inválida.'
        });
    }

    if (status === 413) {
        return res.status(413).json({
            erro: 'Tamanho da requisição excedido.'
        });
    }

    return res.status(500).json({
        erro: 'Erro interno do servidor.'
    });

});

// ==========================================
// INICIALIZAÇÃO DO SERVIDOR
// ==========================================

const PORT = process.env.PORT || 3000;

async function iniciarServidor() {

    try {

        await db.query('SELECT 1');

        console.log('MySQL conectado com sucesso!');

        // Verificar se a tabela do rate limit existe
        await db.query(
            'SELECT rate_key, hits, reset_time FROM rate_limits LIMIT 1'
        );

        console.log('Armazenamento do rate limit conectado!');

        // Limpeza inicial
        await limparRateLimits();

        // Limpeza automática a cada 15 minutos
        const intervaloLimpeza = setInterval(
            limparRateLimits,
            15 * 60 * 1000
        );

        intervaloLimpeza.unref();

        app.listen(PORT, () => {
            console.log(`Servidor rodando na porta ${PORT}`);
        });

    } catch (erro) {

        console.error(
            'Erro ao inicializar o servidor:',
            erro.message
        );

        process.exit(1);

    }

}

iniciarServidor();
