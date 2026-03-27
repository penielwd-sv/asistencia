const db = require('../config/database');
const auditoria = require('../middlewares/auditoria');

const registrarLlegadaTardia = async (req, res) => {
    const { id_estudiante, fecha, observacion } = req.body;
    const usuario = req.usuario; // viene del middleware de auth

    try {
        await db.execute(
            `INSERT INTO faltas (id_estudiante, fecha, tipo, observacion)
             VALUES (?, ?, 'LLEGADA_TARDIA', ?)`,
            [id_estudiante, fecha, observacion]
        );

        await auditoria({
            id_usuario: usuario.id,
            rol_usuario: usuario.rol,
            accion: 'INSERT',
            modulo: 'FALTAS',
            descripcion: `Registro de llegada tardía del estudiante ${id_estudiante}`,
            req
        });

        res.json({ mensaje: 'Llegada tardía registrada correctamente' });

    } catch (error) {

        await auditoria({
            id_usuario: usuario.id,
            rol_usuario: usuario.rol,
            accion: 'INSERT',
            modulo: 'FALTAS',
            descripcion: error.message,
            req,
            estado: 'FALLIDA'
        });

        res.status(500).json({ error: 'Error al registrar llegada tardía' });
    }
};

module.exports = { registrarLlegadaTardia };
