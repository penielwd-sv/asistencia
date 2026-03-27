const express = require('express');
const router = express.Router();
const { obtenerAuditoria } = require('../controllers/auditoria.controller');
const verificarAdmin = require('../middlewares/verificarAdmin');

router.get('/', verificarAdmin, obtenerAuditoria);

module.exports = router;
