const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const auditoria = require('../middlewares/auditoria');

const login = async (req, res) => {
    const { usuario, password } = req.body;

    //console.log('BODY RECIBIDO:', req.body); // 👈 AQUÍ

    try {
        const user = await db.getAsync(
            `SELECT * FROM usuarios WHERE usuario = ?`,
            [usuario]
        );

        if (!user) {
            return res.status(401).json({ error: 'Usuario no encontrado' });
        }

        const passwordValido = await bcrypt.compare(password, user.clave);

        if (!passwordValido) {
            await auditoria({
                id_usuario: user.id,
                rol_usuario: user.rol,
                accion: 'LOGIN',
                modulo: 'AUTENTICACION',
                descripcion: 'Credenciales incorrectas',
                req,
                estado: 'FALLIDA'
            });

            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const token = jwt.sign(
            {
                id: user.id,
                rol: user.rol
            },
            'CLAVE_SECRETA',
            { expiresIn: '8h' }
        );

        await auditoria({
            id_usuario: user.id,
            rol_usuario: user.rol, // aquí va SUPERADMIN
            accion: 'LOGIN',
            modulo: 'AUTENTICACION',
            descripcion: 'Inicio de sesión exitoso',
            req
        });

        res.json({ token });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = { login };
