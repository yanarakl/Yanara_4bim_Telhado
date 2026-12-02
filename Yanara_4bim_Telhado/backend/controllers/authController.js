const bcrypt = require('bcrypt');
const { pool, query } = require('../database');
const {
    salvarSessao,
    encerrarSessao
} = require('../middlewares/autenticacao');

// Remove pontos, traços e outros caracteres do CPF.
function limparCPF(cpf) {
    return String(cpf || '').replace(/\D/g, '');
}

// Mantém somente os números do telefone.
function limparTelefone(telefone) {
    return String(telefone || '').replace(/\D/g, '');
}

// CADASTRAR CLIENTE
exports.cadastrar = async (req, res) => {
    const { nome, cpf, telefone, email, senha } = req.body;

    const cpfLimpo = limparCPF(cpf);
    const telefoneLimpo = limparTelefone(telefone);
    const emailLimpo = String(email || '').trim().toLowerCase();

    if (!nome || !/^\d{11}$/.test(cpfLimpo) || !telefoneLimpo || !/^\S+@\S+\.\S+$/.test(emailLimpo) || !senha) {
        return res.status(400).json({
            mensagem: 'Preencha todos os campos.'
        });
    }

    if (telefoneLimpo.length !== 11) {
        return res.status(400).json({
            mensagem: 'O telefone deve ter 11 números.'
        });
    }

    if (typeof senha !== "string" || senha.length < 6 || Buffer.byteLength(senha)>72) {
        return res.status(400).json({
            mensagem: 'A senha deve ter pelo menos 6 caracteres.'
        });
    }

    let conexao;

    try {
        conexao = await pool.connect();

        await conexao.query('BEGIN');

        const pessoaExistente = await conexao.query(
            `SELECT cpf FROM pessoa
             WHERE cpf = $1 OR LOWER(email) = $2`,
            [cpfLimpo, emailLimpo]
        );

        if (pessoaExistente.rows.length > 0) {
            await conexao.query('ROLLBACK');

            return res.status(409).json({
                mensagem: 'Já existe uma conta com esse CPF ou e-mail.'
            });
        }

        const senhaCriptografada = await bcrypt.hash(senha, 10);

        await conexao.query(
            `INSERT INTO pessoa (cpf, nome, telefone, email, senha)
             VALUES ($1, $2, $3, $4, $5)`,
            [cpfLimpo, nome.trim(), telefoneLimpo, emailLimpo, senhaCriptografada]
        );

        await conexao.query(
            `INSERT INTO cliente (cpf)
             VALUES ($1)`,
            [cpfLimpo]
        );

        await conexao.query('COMMIT');

        return res.status(201).json({
            mensagem: 'Cadastro realizado com sucesso!'
        });

    } catch (erro) {
        if (conexao) {
            await conexao.query('ROLLBACK');
        }

        console.error('Erro ao cadastrar:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao realizar o cadastro.'
        });

    } finally {
        if (conexao) {
            conexao.release();
        }
    }
};


// FAZER LOGIN

exports.login = async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const senha = String(req.body.senha || '');
    const perfilSolicitado = req.body.perfil;

    if (!email || !senha) {
        return res.status(400).json({
            mensagem: 'Informe o e-mail e a senha.'
        });
    }

    try {
        const resultado = await query(
            `SELECT
                p.cpf,
                p.nome,
                p.email,
                p.senha,
                c.id_cliente,
                f.id_funcionario
             FROM pessoa p
             LEFT JOIN cliente c ON c.cpf = p.cpf
             LEFT JOIN funcionario f ON f.cpf = p.cpf
             WHERE LOWER(p.email) = $1`,
            [email]
        );

        if (resultado.rows.length === 0) {
            return res.status(401).json({
                mensagem: 'E-mail ou senha incorretos.'
            });
        }

        const pessoa = resultado.rows[0];

        let senhaCorreta = false;

        if (!pessoa.senha) return res.status(401).json({mensagem:'E-mail ou senha incorretos. Se for o primeiro acesso, crie sua senha pelo link.'});

        if (String(pessoa.senha).startsWith('$2')) {
            senhaCorreta = await bcrypt.compare(senha, pessoa.senha);
        } else {
            senhaCorreta = senha === pessoa.senha;

            if (senhaCorreta) {
                const novaSenha = await bcrypt.hash(senha, 10);

                await query(
                    'UPDATE pessoa SET senha = $1 WHERE cpf = $2',
                    [novaSenha, pessoa.cpf]
                );
            }
        }

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'E-mail ou senha incorretos.'
            });
        }

        const ehCliente = pessoa.id_cliente !== null;
        const ehFuncionario = pessoa.id_funcionario !== null;

        if (!ehCliente && !ehFuncionario) {
            return res.status(403).json({
                mensagem: 'Esta conta não possui um perfil de acesso.'
            });
        }

        // Se possui os dois perfis, precisa escolher um.
        if (ehCliente && ehFuncionario && !perfilSolicitado) {
            return res.json({
                escolherPerfil: true,
                mensagem: 'Escolha como deseja acessar o sistema.'
            });
        }

        let perfil;

        if (ehCliente && ehFuncionario) {
            if (
                perfilSolicitado !== 'cliente' &&
                perfilSolicitado !== 'funcionario'
            ) {
                return res.status(400).json({
                    mensagem: 'Selecione um perfil válido.'
                });
            }

            perfil = perfilSolicitado;

        } else if (ehFuncionario) {
            perfil = 'funcionario';

        } else {
            perfil = 'cliente';
        }

        salvarSessao(res, {
            cpf: pessoa.cpf,
            nome: pessoa.nome,
            perfil,
            id_cliente: pessoa.id_cliente,
            id_funcionario: pessoa.id_funcionario
        });

        return res.json({
            sucesso: true,
            mensagem: 'Login realizado com sucesso!',
            perfil
        });

    } catch (erro) {
        console.error('Erro no login:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao realizar login.'
        });
    }
};



// VERIFICAR SE EXISTE UMA SESSÃO
exports.sessao = (req, res) => {
    if (!req.usuario) {
        return res.status(401).json({
            autenticado: false
        });
    }

    return res.json({
        autenticado: true,
        usuario: req.usuario
    });
};


// ENCERRAR SESSÃO
exports.logout = (req, res) => {
    encerrarSessao(res);

    return res.json({
        mensagem: 'Sessão encerrada.'
    });
};


// BUSCAR DADOS DO PERFIL
exports.obterPerfil = async (req, res) => {
    try {
        const resultado = await query(
            `SELECT cpf, nome, telefone, email
             FROM pessoa
             WHERE cpf = $1`,
            [req.usuario.cpf]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Pessoa não encontrada.'
            });
        }

        return res.json(resultado.rows[0]);

    } catch (erro) {
        console.error('Erro ao buscar perfil:', erro);

        return res.status(500).json({
            mensagem: 'Erro ao buscar os dados do perfil.'
        });
    }
};


// ATUALIZAR DADOS DO PERFIL
exports.atualizarPerfil = async (req,res) => {
    const nome=String(req.body.nome||'').trim(), telefone=limparTelefone(req.body.telefone), email=String(req.body.email||'').trim().toLowerCase(), senha=String(req.body.senha||'');
    if(!nome||telefone.length!==11||!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({mensagem:'Confira os dados.'});
    if(senha&&(senha.length<6||Buffer.byteLength(senha)>72)) return res.status(400).json({mensagem:'Senha inválida.'});
    let db;
    try{db=await pool.connect();await db.query('BEGIN');
        const r=await db.query('SELECT email FROM pessoa WHERE cpf=$1 FOR UPDATE',[req.usuario.cpf]);
        if(!r.rowCount)throw new Error('Conta não encontrada.');
        const anterior=r.rows[0].email.toLowerCase();
        if(senha||email!==anterior){
            if(!await require('./senhaController').validarCodigo(db,anterior,'perfil',req.body.codigo)){await db.query('COMMIT');return res.status(400).json({mensagem:'Solicite e informe o código enviado ao e-mail cadastrado.'});}
        }
        if(email!==anterior) await db.query('DELETE FROM codigo_verificacao WHERE email IN ($1,$2)',[anterior,email]);
        await db.query('UPDATE pessoa SET nome=$1,telefone=$2,email=$3,senha=COALESCE($4,senha) WHERE cpf=$5',[nome,telefone,email,senha?await bcrypt.hash(senha,10):null,req.usuario.cpf]);
        await db.query('COMMIT');res.json({mensagem:'Perfil atualizado com sucesso!'});
    }catch(e){if(db)await db.query('ROLLBACK');res.status(400).json({mensagem:e.code==='23505'?'E-mail já cadastrado.':'Não foi possível atualizar o perfil.'});}finally{if(db)db.release();}
};
