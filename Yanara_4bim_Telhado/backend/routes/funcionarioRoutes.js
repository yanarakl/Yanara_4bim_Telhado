const express = require('express');
const router = express.Router();
const { verificarFuncionario } = require('../middlewares/autenticacao');
const funcionarioController = require('../controllers/funcionarioController');

// Rotas do CRUD de funcionarios
router.get('/listar', verificarFuncionario, funcionarioController.listarFuncionarios);
router.get('/:id', verificarFuncionario, funcionarioController.obterFuncionario);
router.post('/', verificarFuncionario, funcionarioController.criarFuncionario);
router.put('/:id', verificarFuncionario, funcionarioController.atualizarFuncionario);
router.delete('/:id', verificarFuncionario, funcionarioController.deletarFuncionario);

module.exports = router;