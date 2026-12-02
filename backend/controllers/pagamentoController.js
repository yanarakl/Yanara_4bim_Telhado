const { query } = require('../database');

// Listar todos os pagamentos
exports.listarPagamentos = async (req, res) => {
    try {
        const result = await query('SELECT * FROM public.pagamento ORDER BY id_pagamento');
        res.json({ sucesso: true, pagamentos: result.rows });
    } catch (error) {
        console.error('Erro ao listar pagamentos:', error);
        res.status(500).json({ sucesso: false, mensagem: 'Erro ao listar pagamentos.' });
    }
};

// Obter pagamento por ID
exports.obterPagamento = async (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) {
            return res.status(400).json({ sucesso: false, mensagem: 'ID inválido.' });
        }

        const result = await query('SELECT * FROM public.pagamento WHERE id_pagamento = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ sucesso: false, mensagem: 'Pagamento não encontrado.' });
        }

        res.json({ sucesso: true, pagamento: result.rows[0] });
    } catch (error) {
        console.error('Erro ao obter pagamento:', error);
        res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
    }
};

// Inserção manual apenas para pedidos antigos que ainda não possuem pagamento.
exports.criarPagamento=async(req,res)=>{
 const {id_pedido,forma_pagamento,status_pagamento}=req.body;
 if(!['Pix','Dinheiro','Credito','Debito'].includes(forma_pagamento)||!['Pendente','Confirmado','Cancelado'].includes(status_pagamento))return res.status(400).json({mensagem:'Forma ou status inválido.'});
 try{const r=await query(`INSERT INTO pagamento(id_pedido,forma_pagamento,valor,status) SELECT id_pedido,$2,valor_total,$3 FROM pedido WHERE id_pedido=$1 AND status<>'Cancelado' RETURNING *`,[id_pedido,forma_pagamento,status_pagamento]);if(!r.rowCount)return res.status(400).json({mensagem:'Pedido indisponível.'});res.status(201).json({sucesso:true,pagamento:r.rows[0]});}catch(e){res.status(400).json({mensagem:'Pedido já possui pagamento ou não existe.'});}
};
exports.atualizarPagamento=async(req,res)=>{
 const status=req.body.status_pagamento;
 if(!['Pendente','Confirmado','Cancelado'].includes(status))return res.status(400).json({mensagem:'Status inválido.'});
 try{const r=await query(`UPDATE pagamento pg SET status=$1 FROM pedido pe WHERE pg.id_pedido=pe.id_pedido AND pg.id_pagamento=$2 AND (pe.status<>'Cancelado' OR $1='Cancelado') RETURNING pg.*`,[status,req.params.id]);if(!r.rowCount)return res.status(400).json({mensagem:'Pagamento não encontrado ou pedido cancelado.'});res.json({sucesso:true,pagamento:r.rows[0]});}catch(e){res.status(400).json({mensagem:'Erro ao alterar pagamento.'});}
};
exports.deletarPagamento=(req,res)=>{req.body={status_pagamento:'Cancelado'};return exports.atualizarPagamento(req,res);};
