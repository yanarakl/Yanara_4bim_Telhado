const express = require('express');
const router = express.Router();
const { verificarFuncionario } = require('../middlewares/autenticacao');
const pagamentoController = require('../controllers/pagamentoController');

// Rotas do CRUD de pagamentos
router.get('/listar', verificarFuncionario, pagamentoController.listarPagamentos);
router.get('/:id', verificarFuncionario, pagamentoController.obterPagamento);
router.post('/', verificarFuncionario, pagamentoController.criarPagamento);
router.put('/:id', verificarFuncionario, pagamentoController.atualizarPagamento);
router.delete('/:id', verificarFuncionario, pagamentoController.deletarPagamento);

module.exports = router;