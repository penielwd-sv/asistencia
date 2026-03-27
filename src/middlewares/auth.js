const jwt = require('jsonwebtoken');

const verificarToken = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, 'CLAVE_SECRETA');
        req.usuario = decoded; // id y rol
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Token inválido' });
    }
};

const soloSuperAdmin = (req, res, next) => {
    console.log('ROL DEL TOKEN:', req.usuario.rol);
    
    if (req.usuario.rol !== 'superadmin') {
        return res.status(403).json({ error: 'Acceso solo para SUPERADMIN' });
    }
    next();
};

module.exports = {
    verificarToken,
    soloSuperAdmin
};
