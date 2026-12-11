
const pool = require('../config/database');

class MySQLRateLimitStore {

    constructor(prefix = 'global:') {
        this.prefix = prefix;
        this.windowMs = 15 * 60 * 1000;
        this.localKeys = false;
    }

    init(options) {
        this.windowMs = options.windowMs;
    }

    // Consultar contador existente
    async get(key) {

        const [rows] = await pool.execute(
            `SELECT hits, reset_time
             FROM rate_limits
             WHERE rate_key = ?
               AND reset_time > ?`,
            [this.prefix + key, Date.now()]
        );

        if (rows.length === 0) {
            return undefined;
        }

        return {
            totalHits: Number(rows[0].hits),
            resetTime: new Date(Number(rows[0].reset_time))
        };
    }

    // Incrementar contador de forma atômica
    async increment(key) {

        const rateKey = this.prefix + key;
        const connection = await pool.getConnection();

        try {

            await connection.beginTransaction();

            const now = Date.now();
            const resetTime = now + this.windowMs;

            await connection.execute(
                `INSERT INTO rate_limits
                    (rate_key, hits, reset_time)
                 VALUES (?, 1, ?)
                 ON DUPLICATE KEY UPDATE
                    hits = IF(reset_time <= ?, 1, hits + 1),
                    reset_time = IF(reset_time <= ?, ?, reset_time)`,
                [rateKey, resetTime, now, now, resetTime]
            );

            const [rows] = await connection.execute(
                `SELECT hits, reset_time
                 FROM rate_limits
                 WHERE rate_key = ?`,
                [rateKey]
            );

            await connection.commit();

            return {
                totalHits: Number(rows[0].hits),
                resetTime: new Date(Number(rows[0].reset_time))
            };

        } catch (error) {

            await connection.rollback();
            throw error;

        } finally {

            connection.release();

        }
    }

    // Descontar uma requisição
    async decrement(key) {

        await pool.execute(
            `UPDATE rate_limits
             SET hits = GREATEST(hits, 1) - 1
             WHERE rate_key = ?
               AND reset_time > ?`,
            [this.prefix + key, Date.now()]
        );
    }

    // Reiniciar contador específico
    async resetKey(key) {

        await pool.execute(
            `DELETE FROM rate_limits
             WHERE rate_key = ?`,
            [this.prefix + key]
        );
    }

    // Remover registros expirados
    async cleanup() {

        await pool.execute(
            `DELETE FROM rate_limits
             WHERE reset_time <= ?`,
            [Date.now()]
        );
    }
}

module.exports = MySQLRateLimitStore;

