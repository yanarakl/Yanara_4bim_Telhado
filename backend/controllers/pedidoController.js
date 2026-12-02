const { pool, query } = require('../database');
const { gerarPix, confirmarPix } = require('../asaas');

exports.listarPedidosSemPagamento = async (req, res) => {
    try {
        const result = await query(`
            SELECT p.*
            FROM public.pedido p
            LEFT JOIN public.pagamento pg
                ON pg.id_pedido = p.id_pedido
            WHERE pg.id_pedido IS NULL
        `);
        res.json({
            sucesso: true,
            pedidos: result.rows
        });
    } catch (error) {
        console.error('Erro ao listar pedidos:', error);
        res.status(500).json({
            sucesso: false,
            mensagem: 'Erro ao listar pedidos.'
        });
    }
};

// Listar todos os pedidos
exports.listarPedidos = async (req, res) => {
    try {
        const result = await query('SELECT pe.*, p.nome AS nome_cliente FROM public.pedido pe LEFT JOIN public.cliente c ON c.id_cliente = pe.id_cliente LEFT JOIN public.pessoa p ON p.cpf = c.cpf ORDER BY pe.id_pedido');
        res.json({ sucesso: true, pedidos: result.rows });
    } catch (error) {
        console.error('Erro ao listar pedidos:', error);
        res.status(500).json({ sucesso: false, mensagem: 'Erro ao listar pedidos.' });
    }
};

// Obter pedido por ID
exports.obterPedido = async (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) {
            return res.status(400).json({ sucesso: false, mensagem: 'ID inválido.' });
        };
        const result = await query('SELECT * FROM public.pedido WHERE id_pedido = $1', [id]);
        if (result.rows.length === 0)
            return res.status(404).json({ sucesso: false, mensagem: 'Pedido não encontrado.' });
        const itens = await query(`
            SELECT *
            FROM public.item_pedido
            INNER JOIN public.produto
            ON produto.id_produto = item_pedido.id_produto
            WHERE item_pedido.id_pedido = $1
        `, [id]);
        res.json({
            sucesso: true,
            pedido: result.rows[0],
            produtos: itens.rows
        });
    } catch (error) {
        console.error('Erro ao obter pedido:', error);
        res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
    }
};

// Pedido manual usa a mesma regra de negócio do checkout.
exports.criarPedido = async (req, res) => criarPedido(req, res, true);
// Depois de registrado, alterar apenas o status preserva itens, valores e pagamento.
exports.atualizarPedido = async (req, res) => {
    const status = req.body.status_pedido;
    if (!['Pendente', 'Em preparo', 'Pronto', 'Finalizado', 'Cancelado'].includes(status)) return res.status(400).json({ sucesso: false, mensagem: 'Status inválido.' });
    let db; try {
        db = await pool.connect(); await db.query('BEGIN');
        const r = await db.query('UPDATE pedido SET status=$1 WHERE id_pedido=$2 RETURNING *', [status, req.params.id]);
        if (!r.rowCount) throw new Error('Pedido não encontrado.');
        if (status === 'Cancelado') await db.query("UPDATE pagamento SET status='Cancelado' WHERE id_pedido=$1", [req.params.id]);
        await db.query('COMMIT'); res.json({ sucesso: true, mensagem: 'Status atualizado.', pedido: r.rows[0] });
    } catch (e) { if (db) await db.query('ROLLBACK'); res.status(400).json({ sucesso: false, mensagem: 'Não foi possível atualizar o pedido.' }); } finally { if (db) db.release(); }
};
// Cancelar mantém o histórico do pedido e pagamento.
exports.deletarPedido = (req, res) => { req.body = { status_pedido: 'Cancelado' }; return exports.atualizarPedido(req, res); };
// Finalizar pedido pelo checkout do cliente
exports.finalizarPedido = (req, res) => criarPedido(req, res, false);
async function criarPedido(req, res, manual) {
    let conexao;

    try {
        conexao = await pool.connect();
        const resultadoCliente = await query(
            manual ? 'SELECT id_cliente FROM cliente WHERE id_cliente = $1' : 'SELECT id_cliente FROM cliente WHERE cpf = $1',
            [manual ? req.body.id_cliente_pedido : req.usuario.cpf]
        );

        if (resultadoCliente.rows.length === 0) {
            return res.status(403).json({
                sucesso: false,
                mensagem: 'Cliente não encontrado. Faça login novamente.'
            });
        }

        const id_cliente = resultadoCliente.rows[0].id_cliente;
        const produtos = req.body.produtos;

        if (req.usuario.perfil !== (manual ? 'funcionario' : 'cliente') || !id_cliente) {
            return res.status(403).json({
                sucesso: false,
                mensagem: 'Informe um cliente para o pedido.'
            });
        }

        if (!Array.isArray(produtos) || produtos.length === 0) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'O carrinho está vazio.'
            });
        }

        // Validar os produtos e as quantidades
        for (const produto of produtos) {
            if (
                !Number.isInteger(Number(produto.id_produto)) ||
                !Number.isInteger(Number(produto.quantidade)) ||
                Number(produto.quantidade) <= 0
            ) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Produto ou quantidade inválida.'
                });
            }
        }

        await conexao.query('BEGIN');

        // Buscar os preços diretamente no banco
        const ids = [...new Set(
            produtos.map(p => Number(p.id_produto))
        )];

        const resultadoProdutos = await conexao.query(
            `SELECT id_produto, preco_produto
             FROM public.produto
             WHERE id_produto = ANY($1::int[]) AND ativo = TRUE`,
            [ids]
        );

        if (resultadoProdutos.rows.length !== ids.length) {
            throw new Error('Um ou mais produtos não foram encontrados.');
        }

        const precos = new Map();

        resultadoProdutos.rows.forEach(produto => {
            precos.set(
                produto.id_produto,
                Math.round(Number(produto.preco_produto) * 100)
            );
        });

        // Calcular o total em centavos
        let totalCentavos = 0;

        const itens = produtos.map(produto => {
            const id_produto = Number(produto.id_produto);
            const quantidade = Number(produto.quantidade);
            const precoCentavos = precos.get(id_produto);

            const subtotalCentavos = precoCentavos * quantidade;
            totalCentavos += subtotalCentavos;

            return {
                id_produto,
                quantidade,
                precoCentavos,
                subtotalCentavos
            };
        });

        const valorTotal = totalCentavos / 100;

        // Criar pedido: o ID é gerado pelo banco
        const resultadoPedido = await conexao.query(
            `INSERT INTO public.pedido
                (data_hora, status, id_cliente, valor_total)
             VALUES (NOW(), 'Pendente', $1, $2)
             RETURNING *`,
            [id_cliente, valorTotal]
        );

        const pedido = resultadoPedido.rows[0];

        // Inserir os produtos do pedido
        for (const item of itens) {
            await conexao.query(
                `INSERT INTO public.item_pedido
                    (id_pedido, id_produto, quantidade,
                     preco_unitario, subtotal)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                    pedido.id_pedido,
                    item.id_produto,
                    item.quantidade,
                    item.precoCentavos / 100,
                    item.subtotalCentavos / 100
                ]
            );
        }

        const { forma_pagamento } = req.body;

        const formasPermitidas = ['Pix', 'Dinheiro', 'Credito', 'Debito'];

        if (!formasPermitidas.includes(forma_pagamento)) {
            throw new Error('Forma de pagamento inválida.');
        }

        let pix = null;

        if (!manual && forma_pagamento === 'Pix') {

            pix = await gerarPix(
                pedido.id_pedido,
                valorTotal
            );
        }

        await conexao.query(
            `INSERT INTO public.pagamento
        (id_pedido, forma_pagamento, valor, status, asaas_id)
     VALUES ($1, $2, $3, $4, $5)`,
            [
                pedido.id_pedido,
                forma_pagamento,
                valorTotal,
                'Pendente',
                pix ? pix.id : null
            ]
        );

        const qrCode = pix ? pix.qrCode : null;

        await conexao.query('COMMIT');

        res.status(201).json({
            sucesso: true,
            mensagem: 'Pedido realizado com sucesso!',
            pedido,
            qrCode,
            pixCopiaCola: pix ? pix.copiaCola : null
        });

    } catch (error) {
        if (conexao) await conexao.query('ROLLBACK');

        console.error('Erro ao finalizar pedido:', error);

        res.status(500).json({
            sucesso: false,
            mensagem: 'Não foi possível finalizar o pedido.'
        });

    } finally {
        if (conexao) conexao.release();
    }
};

// Histórico exclusivo da conta de cliente autenticada.
exports.meusPedidos = async (req, res) => {
    if (req.usuario.perfil !== 'cliente') return res.status(403).json({ mensagem: 'Acesso exclusivo de clientes.' });
    try {
        const r = await query(`SELECT pe.*,pg.forma_pagamento,pg.status AS status_pagamento FROM pedido pe JOIN cliente c ON c.id_cliente=pe.id_cliente LEFT JOIN pagamento pg ON pg.id_pedido=pe.id_pedido WHERE c.cpf=$1 ORDER BY pe.id_pedido DESC`, [req.usuario.cpf]);
        for (const pedido of r.rows) { const itens = await query('SELECT pr.nome_produto,i.quantidade,i.preco_unitario,i.subtotal FROM item_pedido i JOIN produto pr ON pr.id_produto=i.id_produto WHERE i.id_pedido=$1', [pedido.id_pedido]); pedido.itens = itens.rows; }
        res.json({ sucesso: true, pedidos: r.rows });
    } catch (e) { res.status(500).json({ mensagem: 'Não foi possível consultar pedidos.' }); }
};
exports.confirmarPagamento = async (req, res) => {

    if (req.usuario.perfil !== 'cliente') {
        return res.status(403).json({
            mensagem: 'Acesso exclusivo de clientes.'
        });
    }

    try {

        const resultado = await query(
            `SELECT pg.*
             FROM pagamento pg
             JOIN pedido pe ON pe.id_pedido = pg.id_pedido
             JOIN cliente c ON c.id_cliente = pe.id_cliente
             WHERE pe.id_pedido = $1
               AND c.cpf = $2
               AND pe.status <> 'Cancelado'
               AND pg.status = 'Pendente'`,
            [req.params.id, req.usuario.cpf]
        );

        if (!resultado.rowCount) {
            return res.status(400).json({
                mensagem: 'Pagamento indisponível.'
            });
        }

        const pagamento = resultado.rows[0];

        if (pagamento.asaas_id) {

            const confirmado = await confirmarPix(
                pagamento.asaas_id
            );

            if (!confirmado) {
                return res.status(400).json({
                    mensagem: 'O Asaas ainda não confirmou o pagamento.'
                });
            }
        }

        const atualizado = await query(
            `UPDATE pagamento pg
             SET status = 'Confirmado'
             FROM pedido pe
             WHERE pg.id_pagamento = $1
               AND pg.id_pedido = pe.id_pedido
               AND pe.status <> 'Cancelado'
               AND pg.status = 'Pendente'
             RETURNING pg.id_pagamento`,
            [pagamento.id_pagamento]
        );

        if (!atualizado.rowCount) {
            return res.status(409).json({
                mensagem: 'O pagamento não está mais pendente.'
            });
        }

        res.json({
            sucesso: true,
            mensagem: 'Pagamento de teste confirmado!'
        });

    } catch (erro) {

        console.error('Erro ao confirmar pagamento:', erro.message);

        res.status(500).json({
            mensagem: 'Não foi possível confirmar o pagamento.'
        });
    }
};
