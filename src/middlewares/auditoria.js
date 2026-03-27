const db = require('../config/database');

const registrarAuditoria = async ({
    id_usuario,
    rol_usuario,
    accion,
    modulo,
    descripcion,
    req,
    estado = 'EXITOSA'
}) => {
    try {
        const ip = req.ip || req.connection.remoteAddress;

        await db.execute(
            `INSERT INTO auditoria_usuarios
            (id_usuario, rol_usuario, accion, modulo, descripcion, direccion_ip, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id_usuario, rol_usuario, accion, modulo, descripcion, ip, estado]
        );
    } catch (error) {
        console.error('Error en auditoría:', error);
    }
};

module.exports = registrarAuditoria;
