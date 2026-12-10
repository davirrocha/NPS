
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const db = require('../config/database');

// LOGIN ADMINISTRATIVO

router.post('/login', async (req, res) => {

    try {

        const { email, senha } = req.body || {};

        if (
            typeof email !== 'string' ||
            typeof senha !== 'string' ||
            !email.trim() ||
            !senha ||
            email.length > 150 ||
            Buffer.byteLength(senha, 'utf8') > 72
        ) {
            return res.status(400).json({
                erro: 'Informe um e-mail e uma senha válidos.'
            });
        }

        const [usuarios] = await db.execute(
            `SELECT id, nome, email, senha
             FROM usuarios
             WHERE email = ? AND ativo = 1
             LIMIT 1`,
            [email.trim()]
        );

        if (usuarios.length === 0) {
            return res.status(401).json({
                erro: 'E-mail ou senha inválidos.'
            });
        }

        const usuario = usuarios[0];

        const senhaValida = await bcrypt.compare(
            senha,
            usuario.senha
        );

        if (!senhaValida) {
            return res.status(401).json({
                erro: 'E-mail ou senha inválidos.'
            });
        }

        const token = jwt.sign(
            {
                id: usuario.id
            },
            process.env.JWT_SECRET,
            {
                algorithm: 'HS256',
                expiresIn: '8h'
            }
        );

        return res.status(200).json({
            mensagem: 'Login realizado com sucesso!',
            token,
            usuario: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email
            }
        });

    } catch (erro) {

        console.error('Erro no login:', erro.message);

        return res.status(500).json({
            erro: 'Não foi possível realizar o login.'
        });

    }

});

module.exports = router;
