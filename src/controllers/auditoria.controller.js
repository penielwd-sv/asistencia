const db = require('../config/database');

const obtenerAuditoria = async (req, res) => {
    const { usuario, modulo, fechaInicio, fechaFin } = req.query;

    let sql = `SELECT * FROM auditoria_usuarios WHERE 1=1`;
    let params = [];

    if (usuario) {
        sql += ` AND id_usuario = ?`;
        params.push(usuario);
    }

    if (modulo) {
        sql += ` AND modulo = ?`;
        params.push(modulo);
    }

    if (fechaInicio && fechaFin) {
        sql += ` AND fecha_hora BETWEEN ? AND ?`;
        params.push(fechaInicio, fechaFin);
    }

    sql += ` ORDER BY fecha_hora DESC`;

    const [rows] = await db.execute(sql, params);
    res.json(rows);
};

module.exports = { obtenerAuditoria };
