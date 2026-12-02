
const express = require('express');
const router = express.Router();

const senhaController = require('../controllers/senhaController');
const authController = require('../controllers/authController');

const {
    verificarSessao,
    lerSessao
} = require('../middlewares/autenticacao');

router.post('/codigo', (req,res,next) => req.body.tipo === 'perfil' ? verificarSessao(req,res,next) : next(), senhaController.enviarCodigo);
router.post('/senha', senhaController.definirSenha);

// Cadastro e login
router.post('/cadastro', authController.cadastrar);
router.post('/login', authController.login);

// Verificar sessão
router.get('/sessao', (req,res,next)=>{if(!lerSessao(req))return res.status(401).json({autenticado:false});verificarSessao(req,res,next);}, authController.sessao);

// Encerrar sessão
router.post('/logout', authController.logout);

// Perfil
router.get('/perfil', verificarSessao, authController.obterPerfil);
router.put('/perfil', verificarSessao, authController.atualizarPerfil);

module.exports = router;
