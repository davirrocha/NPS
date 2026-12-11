
const jwt = require('jsonwebtoken');
const db = require('../config/database');

async function authMiddleware(req, res, next) {

    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            erro: 'Token de acesso não informado.'
        });
    }

    const partes = authorization.split(' ');

    if (
        partes.length !== 2 ||
        partes[0].toLowerCase() !== 'bearer'
    ) {
        return res.status(401).json({
            erro: 'Formato de token inválido.'
        });
    }

    const token = partes[1];

    let decoded;

    try {

        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ['HS256'] }
        );

        if (
            !decoded ||
            typeof decoded !== 'object' ||
            !Number.isSafeInteger(decoded.id) ||
            decoded.id <= 0 ||
            !Number.isFinite(decoded.exp)
        ) {
            return res.status(401).json({
                erro: 'Token de acesso inválido.'
            });
        }

    } catch (erro) {

        return res.status(401).json({
            erro: 'Token inválido ou expirado.'
        });

    }

    try {

        const [usuarios] = await db.execute(
            `SELECT id, nome, email
             FROM usuarios
             WHERE id = ? AND ativo = 1
             LIMIT 1`,
            [decoded.id]
        );

        if (usuarios.length === 0) {
            return res.status(403).json({
                erro: 'Usuário sem permissão de acesso.'
            });
        }

        req.usuario = usuarios[0];

        return next();

    } catch (erro) {

        console.error('Erro na autenticação:', erro.message);

        return res.status(500).json({
            erro: 'Erro ao verificar autenticação.'
        });

    }

}

module.exports = authMiddleware;
