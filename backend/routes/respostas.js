
const express = require('express');
const router = express.Router();

const db = require('../config/database');
const authMiddleware = require('../middlewares/authMiddleware');
// ==========================================
// CADASTRAR RESPOSTA NPS
// ==========================================


router.post('/', async (req, res) => {

    try {

        const {
            nome,
            email,
            empresa,
            nota,
            motivo,
            comentario,
            atendimento_consultor,
            comprometimento_consultor,
            sugestao_melhoria
        } = req.body || {};

        // VALIDAR CAMPOS OBRIGATÓRIOS

        const camposObrigatorios = [
            nome,
            email,
            empresa,
            motivo,
            atendimento_consultor,
            comprometimento_consultor
        ];

        if (
            camposObrigatorios.some(campo =>
                typeof campo !== 'string' || !campo.trim()
            ) ||
            nota === undefined ||
            nota === null
        ) {
            return res.status(400).json({
                erro: 'Preencha corretamente todos os campos obrigatórios.'
            });
        }

        // VALIDAR CAMPOS OPCIONAIS

        if (
            (comentario != null &&
                typeof comentario !== 'string') ||
            (sugestao_melhoria != null &&
                typeof sugestao_melhoria !== 'string')
        ) {
            return res.status(400).json({
                erro: 'Comentário ou sugestão inválidos.'
            });
        }

        // VALIDAR TAMANHO DOS CAMPOS

        if (
            nome.trim().length > 150 ||
            email.trim().length > 150 ||
            empresa.trim().length > 150 ||
            motivo.trim().length > 100 ||
            atendimento_consultor.trim().length > 30 ||
            comprometimento_consultor.trim().length > 30 ||
            (comentario?.length || 0) > 2000 ||
            (sugestao_melhoria?.length || 0) > 2000
        ) {
            return res.status(400).json({
                erro: 'Um ou mais campos excedem o limite de caracteres.'
            });
        }

        // VALIDAR E-MAIL

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailValido.test(email.trim())) {
            return res.status(400).json({
                erro: 'Informe um e-mail válido.'
            });
        }

        // VALIDAR NOTA

        if (
            !Number.isInteger(nota) ||
            nota < 0 ||
            nota > 10
        ) {
            return res.status(400).json({
                erro: 'A nota deve estar entre 0 e 10.'
            });
        }

        // VALIDAR OPÇÕES DE AVALIAÇÃO

        const opcoesAtendimento = [
            'Excelente',
            'Muito bom',
            'Bom',
            'Regular',
            'Ruim'
        ];

        const opcoesComprometimento = [
            ...opcoesAtendimento,
            'Precisa Melhorar'
        ];

        if (
            !opcoesAtendimento.includes(
                atendimento_consultor.trim()
            ) ||
            !opcoesComprometimento.includes(
                comprometimento_consultor.trim()
            )
        ) {
            return res.status(400).json({
                erro: 'Selecione uma opção de avaliação válida.'
            });
        }

        // VALIDAR SUGESTÃO DE MELHORIA

        if (
            comprometimento_consultor.trim() === 'Precisa Melhorar' &&
            !sugestao_melhoria?.trim()
        ) {
            return res.status(400).json({
                erro: 'Informe uma sugestão de melhoria.'
            });
        }

        // SALVAR NO MYSQL

        const [resultado] = await db.execute(

            `INSERT INTO respostas
            (
                nome,
                email,
                empresa,
                nota,
                motivo,
                comentario,
                atendimento_consultor,
                comprometimento_consultor,
                sugestao_melhoria
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,

            [
                nome.trim(),
                email.trim().toLowerCase(),
                empresa.trim(),
                nota,
                motivo.trim(),
                comentario?.trim() || null,
                atendimento_consultor.trim(),
                comprometimento_consultor.trim(),
                sugestao_melhoria?.trim() || null
            ]

        );

        return res.status(201).json({
            mensagem: 'Avaliação cadastrada com sucesso!',
            id: resultado.insertId
        });

    } catch (erro) {

        console.error(
            'Erro ao cadastrar avaliação:',
            erro.code || 'ERRO_INTERNO'
        );

        return res.status(500).json({
            erro: 'Não foi possível cadastrar sua avaliação.'
        });

    }

});


// ==========================================
// BUSCAR TODAS AS RESPOSTAS
// ==========================================

router.get('/', authMiddleware, async (req, res) => {

    try {

        const [respostas] = await db.execute(

            `SELECT
                id,
                nome,
                email,
                empresa,
                nota,
                motivo,
                comentario,
                atendimento_consultor,
                comprometimento_consultor,
                sugestao_melhoria,
                data_resposta
            FROM respostas
            ORDER BY data_resposta DESC, id DESC`

        );

        return res.status(200).json(respostas);

    } catch (erro) {

        console.error('Erro ao buscar respostas:', erro);

        return res.status(500).json({

            erro: 'Não foi possível buscar as respostas.'

        });

    }

});


// ==========================================
// RESUMO DOS INDICADORES NPS
// ==========================================

router.get('/resumo', authMiddleware, async (req, res) => {

    try {

        const [resultado] = await db.execute(`

            SELECT
                COUNT(*) AS total,

                COALESCE(SUM(
                    CASE WHEN nota >= 9 THEN 1 ELSE 0 END
                ), 0) AS promotores,

                COALESCE(SUM(
                    CASE WHEN nota BETWEEN 7 AND 8 THEN 1 ELSE 0 END
                ), 0) AS neutros,

                COALESCE(SUM(
                    CASE WHEN nota <= 6 THEN 1 ELSE 0 END
                ), 0) AS detratores

            FROM respostas

        `);

        const dados = resultado[0];

        const total = Number(dados.total);
        const promotores = Number(dados.promotores);
        const neutros = Number(dados.neutros);
        const detratores = Number(dados.detratores);

        const percentualPromotores = total
            ? (promotores / total) * 100
            : 0;

        const percentualDetratores = total
            ? (detratores / total) * 100
            : 0;

        const nps = Math.round(
            percentualPromotores - percentualDetratores
        );

        return res.status(200).json({

            total,
            promotores,
            neutros,
            detratores,

            percentualPromotores:
                Number(percentualPromotores.toFixed(2)),

            percentualDetratores:
                Number(percentualDetratores.toFixed(2)),

            nps

        });

    } catch (erro) {

        console.error('Erro ao calcular NPS:', erro);

        return res.status(500).json({

            erro: 'Não foi possível calcular os indicadores.'

        });

    }

});


module.exports = router;
