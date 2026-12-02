const { pool, query } = require('../database');

const consulta = `
    SELECT p.cpf, p.nome, p.telefone, p.email,
           c.id_cliente, f.id_funcionario, f.cargo
    FROM pessoa p
    LEFT JOIN cliente c ON c.cpf = p.cpf
    LEFT JOIN funcionario f ON f.cpf = p.cpf
`;

exports.listarPessoas = async (req, res) => {
    try {
        const r = await query(consulta + ' ORDER BY p.nome');

        res.json({
            sucesso: true,
            pessoas: r.rows
        });

    } catch (e) {
        res.status(500).json({
            sucesso: false,
            mensagem: 'Erro ao listar pessoas.'
        });
    }
};

exports.obterPessoa = async (req, res) => {
    try {
        const r = await query(
            consulta + ' WHERE p.cpf = $1',
            [req.params.cpf]
        );

        if (!r.rowCount) {
            return res.status(404).json({
                sucesso: false,
                mensagem: 'Pessoa não encontrada.'
            });
        }

        res.json({
            sucesso: true,
            pessoa: r.rows[0]
        });

    } catch (e) {
        res.status(500).json({
            sucesso: false,
            mensagem: 'Erro ao procurar pessoa.'
        });
    }
};

async function salvarPessoa(req, res, alterar) {

    const cpf = String(
        alterar ? req.params.cpf : req.body.cpf || ''
    ).replace(/\D/g, '');

    const nome = String(req.body.nome || '').trim();

    const email = String(req.body.email || '')
        .trim()
        .toLowerCase();

    const telefone = String(req.body.telefone || '')
        .replace(/\D/g, '');

    const cliente = req.body.cliente === true;

    const funcionario = req.body.funcionario === true;

    const cargo = String(req.body.cargo || '').trim();

    if (
        !/^\d{11}$/.test(cpf) ||
        !nome ||
        !/^\d{11}$/.test(telefone) ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        (!cliente && !funcionario) ||
        (funcionario && !cargo)
    ) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Confira CPF, nome, telefone, e-mail, perfil e cargo.'
        });
    }

    if (alterar && cpf === req.usuario.cpf && !funcionario) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Não retire seu próprio acesso administrativo.'
        });
    }

    let db;

    try {
        db = await pool.connect();

        await db.query('BEGIN');

        if (alterar) {

            const anterior = await db.query(
                'SELECT email FROM pessoa WHERE cpf = $1 FOR UPDATE',
                [cpf]
            );

            if (
                anterior.rowCount &&
                anterior.rows[0].email.toLowerCase() !== email
            ) {
                await db.query(
                    'DELETE FROM codigo_verificacao WHERE email IN ($1, $2)',
                    [anterior.rows[0].email.toLowerCase(), email]
                );
            }

            const r = await db.query(
                `UPDATE pessoa
                 SET nome = $1, telefone = $2, email = $3
                 WHERE cpf = $4
                 RETURNING cpf`,
                [nome, telefone, email, cpf]
            );

            if (!r.rowCount) {
                throw new Error('Pessoa não encontrada.');
            }

        } else {

            await db.query(
                `INSERT INTO pessoa
                    (cpf, nome, telefone, email, senha)
                 VALUES ($1, $2, $3, $4, NULL)`,
                [cpf, nome, telefone, email]
            );
        }

        // Gerenciar perfil de cliente
        if (cliente) {

            await db.query(
                `INSERT INTO cliente (cpf)
                 VALUES ($1)
                 ON CONFLICT (cpf) DO NOTHING`,
                [cpf]
            );

        } else {

            const r = await db.query(
                `SELECT 1
                 FROM pedido pe
                 JOIN cliente c ON c.id_cliente = pe.id_cliente
                 WHERE c.cpf = $1`,
                [cpf]
            );

            if (r.rowCount) {
                throw new Error(
                    'Não é possível retirar o perfil de cliente: existem pedidos vinculados.'
                );
            }

            await db.query(
                'DELETE FROM cliente WHERE cpf = $1',
                [cpf]
            );
        }

        // Gerenciar perfil de funcionário
        if (funcionario) {

            await db.query(
                `INSERT INTO funcionario (cpf, cargo)
                 VALUES ($1, $2)
                 ON CONFLICT (cpf)
                 DO UPDATE SET cargo = EXCLUDED.cargo`,
                [cpf, cargo]
            );

        } else {

            await db.query(
                'DELETE FROM funcionario WHERE cpf = $1',
                [cpf]
            );
        }

        await db.query('COMMIT');

        res.json({
            sucesso: true,

            mensagem: alterar
                ? 'Pessoa alterada.'
                : 'Pessoa cadastrada. Use Primeiro acesso para criar a senha.'
        });

    } catch (e) {

        if (db) await db.query('ROLLBACK');

        res.status(400).json({
            sucesso: false,

            mensagem: e.code === '23505'
                ? 'CPF ou e-mail já cadastrado.'
                : e.code === '23503'
                    ? 'Não é possível retirar o perfil de cliente: existem registros vinculados.'
                    : e.code
                        ? 'Não foi possível salvar os dados.'
                        : e.message
        });

    } finally {
        if (db) db.release();
    }
}

exports.criarPessoa = (req, res) =>
    salvarPessoa(req, res, false);

exports.atualizarPessoa = (req, res) =>
    salvarPessoa(req, res, true);

exports.deletarPessoa = async (req, res) => {

    const cpf = req.params.cpf;

    if (cpf === req.usuario.cpf) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Não é possível excluir a própria conta.'
        });
    }

    let db;

    try {
        db = await pool.connect();

        await db.query('BEGIN');

        // Verificar se a pessoa possui pedidos
        const r = await db.query(
            `SELECT 1
             FROM pedido pe
             JOIN cliente c ON c.id_cliente = pe.id_cliente
             WHERE c.cpf = $1`,
            [cpf]
        );

        if (r.rowCount) {
            throw new Error(
                'Não é possível excluir esta pessoa, pois ela possui pedidos vinculados.'
            );
        }

        await db.query(
            'DELETE FROM funcionario WHERE cpf = $1',
            [cpf]
        );

        await db.query(
            'DELETE FROM cliente WHERE cpf = $1',
            [cpf]
        );

        await db.query(
            `DELETE FROM codigo_verificacao
             WHERE email IN (
                 SELECT LOWER(email)
                 FROM pessoa
                 WHERE cpf = $1
             )`,
            [cpf]
        );

        const p = await db.query(
            'DELETE FROM pessoa WHERE cpf = $1',
            [cpf]
        );

        if (!p.rowCount) {
            throw new Error('Pessoa não encontrada.');
        }

        await db.query('COMMIT');

        res.json({
            sucesso: true,
            mensagem: 'Pessoa excluída.'
        });

    } catch (e) {

        if (db) await db.query('ROLLBACK');

        res.status(400).json({
            sucesso: false,

            mensagem: e.code === '23503'
                ? 'Não é possível excluir esta pessoa: existem registros vinculados.'
                : e.code
                    ? 'Não foi possível excluir.'
                    : e.message
        });

    } finally {
        if (db) db.release();
    }
};