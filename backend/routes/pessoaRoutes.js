
const express = require('express');
const router = express.Router();
const { verificarFuncionario } = require('../middlewares/autenticacao');
const pessoaController = require('../controllers/pessoaController');

router.get('/listar', verificarFuncionario, pessoaController.listarPessoas);
router.get('/:cpf', verificarFuncionario, pessoaController.obterPessoa);
router.post('/', verificarFuncionario, pessoaController.criarPessoa);
router.put('/:cpf', verificarFuncionario, pessoaController.atualizarPessoa);
router.delete('/:cpf', verificarFuncionario, pessoaController.deletarPessoa);

module.exports = router;