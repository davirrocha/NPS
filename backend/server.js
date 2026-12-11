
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

// DIAGNÓSTICO TEMPORÁRIO DO PROXY

app.use((req, res, next) => {

    if (
        process.env.NODE_ENV === 'production' &&
        req.path === '/api/status'
    ) {
        console.log('DIAGNÓSTICO PROXY:', {
            ip: req.ip,
            ips: req.ips,
            remoteAddress: req.socket.remoteAddress,
            xRealIp: req.headers['x-real-ip'],
            xForwardedFor: req.headers['x-forwarded-for'],
            xForwardedProto: req.headers['x-forwarded-proto']
        });
    }

    next();

});

// ==========================================
// IMPORTAÇÕES
// ==========================================

const db = require('./config/database');
const respostasRoutes = require('./routes/respostas');
const authRoutes = require('./routes/auth');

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

app.use(express.json({ limit: '100kb' }));

// ==========================================
// LIMITES DE REQUISIÇÕES
// ==========================================

const limiteGeral = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        erro: 'Muitas requisições. Tente novamente mais tarde.'
    }
});

const limiteLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        erro: 'Muitas tentativas de login. Aguarde 15 minutos.'
    }
});

const limiteRespostas = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        erro: 'Limite de avaliações atingido. Tente novamente mais tarde.'
    }
});

app.use('/api', limiteGeral);

app.use('/api/auth/login', limiteLogin);

app.post('/api/respostas', limiteRespostas);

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
// INICIALIZAÇÃO DO SERVIDOR
// ==========================================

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
