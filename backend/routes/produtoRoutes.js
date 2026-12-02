const express = require('express');
const multer = require('multer');
const router = express.Router();
const produtoController = require('../controllers/produtoController');
const { verificarFuncionario } = require('../middlewares/autenticacao');

const upload = multer({ storage: multer.memoryStorage() });

// Rotas do CRUD de produtos
router.get('/listar', produtoController.listarProdutos);
router.get('/categoria/:id', produtoController.listarProdutosPorCategoria);
router.get('/:id', produtoController.obterProduto);

router.post('/', verificarFuncionario, produtoController.criarProduto);
router.put('/:id', verificarFuncionario, produtoController.atualizarProduto);
router.delete('/:id', verificarFuncionario, produtoController.deletarProduto);

router.post('/upload/:id', verificarFuncionario, upload.single('imagem'), produtoController.uploadImagem);

module.exports = router;