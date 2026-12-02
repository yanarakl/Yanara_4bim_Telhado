
const express = require('express');
const router = express.Router();

const pedidoController = require('../controllers/pedidoController');
const { verificarSessao, verificarFuncionario } = require('../middlewares/autenticacao');

router.get('/listar', verificarFuncionario, pedidoController.listarPedidos);
router.get('/sem-pagamento', verificarFuncionario, pedidoController.listarPedidosSemPagamento);

// Rota de finalização do pedido pelo cliente
router.post('/finalizar', verificarSessao, pedidoController.finalizarPedido);

router.get('/meus', verificarSessao, pedidoController.meusPedidos);
router.post('/:id/confirmar-pagamento', verificarSessao, pedidoController.confirmarPagamento);
router.get('/:id', verificarFuncionario, pedidoController.obterPedido);
router.post('/', verificarFuncionario, pedidoController.criarPedido);
router.put('/:id', verificarFuncionario, pedidoController.atualizarPedido);
router.delete('/:id', verificarFuncionario, pedidoController.deletarPedido);

module.exports = router;
