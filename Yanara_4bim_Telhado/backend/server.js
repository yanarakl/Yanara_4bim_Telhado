const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Importa a função de consulta do banco
const { query } = require('./database');

// Importa as rotas
const produtoRoutes = require('./routes/produtoRoutes');
const categoriaRoutes = require('./routes/categoriaRoutes');
const clienteRoutes = require('./routes/clienteRoutes');
const pedidoRoutes = require('./routes/pedidoRoutes');
const pagamentoRoutes = require('./routes/pagamentoRoutes');
const funcionarioRoutes = require('./routes/funcionarioRoutes');
const pessoaRoutes = require('./routes/pessoaRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

app.use(cors({
    origin: ['http://127.0.0.1:5500','http://localhost:5500'],
    credentials: true
}));
app.use(express.json());

// Servir imagens estáticas
app.use('/imagens', express.static(path.join(__dirname, '../imagens')));

app.use('/frontend', express.static(path.join(__dirname, '../frontend')));
app.get('/', (req,res)=>res.redirect('/frontend/cliente/inicio/inicio.html'));

// Definir Rotas
app.use('/produto', produtoRoutes);
app.use('/categoria', categoriaRoutes);
app.use('/cliente', clienteRoutes);
app.use('/pedido', pedidoRoutes);
app.use('/pagamento', pagamentoRoutes);
app.use('/funcionario', funcionarioRoutes);
app.use('/pessoa', pessoaRoutes);
app.use('/auth', authRoutes);

const PORT = process.env.PORT || 3001;

// Inicializa o servidor e testa o PostgreSQL
app.listen(PORT, async () => {
    console.log(`\n=================================`);
    console.log(`🚀 Servidor executando na porta ${PORT}`);
    
    try {
        await query('SELECT 1');
        console.log(`✅ Banco de Dados  ${process.env.DB_NAME} conectado com sucesso!`);
    } catch (error) {
        console.error(`❌ FALHA NA CONEXÃO COM O BANCO DE DADOS:`);
        console.error(`   Motivo: ${error.message}`);
        console.error(`👉 Ajuste o arquivo .env com a senha correta do seu PostgreSQL.`);
    }
    console.log(`=================================\n`);
});