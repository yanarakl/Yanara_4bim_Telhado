const express = require('express');
const router = express.Router();
const { verificarFuncionario } = require('../middlewares/autenticacao');
const clienteController = require('../controllers/clienteController');

// Rotas do CRUD de Cargos
router.get('/listar', verificarFuncionario, clienteController.listarClientes);
router.get('/:id', verificarFuncionario, clienteController.obterCliente);
router.post('/', verificarFuncionario, clienteController.criarCliente);
router.put('/:id', verificarFuncionario, clienteController.atualizarCliente);
router.delete('/:id', verificarFuncionario, clienteController.deletarCliente);

module.exports = router;