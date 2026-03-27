module.exports = (req, res, next) => {
    if (req.usuario.rol !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Acceso denegado' });
    }
    next();
};
