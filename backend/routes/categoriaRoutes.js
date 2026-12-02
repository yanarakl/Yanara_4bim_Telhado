const express = require('express');
const router = express.Router();
const categoriaController = require('../controllers/categoriaController');
const { verificarFuncionario } = require('../middlewares/autenticacao');

// Rotas do CRUD de categorias
router.get('/listar', categoriaController.listarCategorias);
router.get('/:id', categoriaController.obterCategoria);

router.post('/', verificarFuncionario, categoriaController.criarCategoria);
router.put('/:id', verificarFuncionario, categoriaController.atualizarCategoria);
router.delete('/:id', verificarFuncionario, categoriaController.deletarCategoria);

module.exports = router;