const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { pool, query } = require('../database');
const segredo = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const hashCodigo = (email, tipo, codigo) => crypto.createHmac('sha256', segredo).update(`${email}:${tipo}:${codigo}`).digest('hex');
const limite = new Map();
// Um código por minuto por conta; limite de solicitações por origem.
exports.enviarCodigo = async (req,res) => {
    const tipo = req.body.tipo === 'perfil' ? 'perfil' : 'senha';
    let email = String(req.body.email || '').trim().toLowerCase();
    try {
        if(tipo==='perfil'){
            if(!req.usuario) return res.status(401).json({mensagem:'Faça login.'});
            const r=await query('SELECT email FROM pessoa WHERE cpf=$1',[req.usuario.cpf]); email=String(r.rows[0]?.email||'').toLowerCase();
        }
        const agora=Date.now(), chave=req.ip; for(const [k,v] of limite) if(v.exp<agora) limite.delete(k);
        const l=limite.get(chave)||{n:0,exp:agora+600000}; if(l.n>=10)return res.status(429).json({mensagem:'Muitas solicitações. Tente mais tarde.'});l.n++;limite.set(chave,l);
        if(!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({mensagem:'Informe um e-mail válido.'});
        if(!process.env.SMTP_HOST||!process.env.SMTP_USER||!process.env.SMTP_PASS) return res.status(503).json({mensagem:'Envio de e-mail ainda não configurado no servidor.'});
        const pessoa=await query('SELECT cpf FROM pessoa WHERE LOWER(email)=$1',[email]);
        const resposta={mensagem:'Se a conta existir, o código será enviado ao e-mail cadastrado.'};
        if(!pessoa.rowCount)return res.json(resposta);
        const codigo=String(crypto.randomInt(0,1000000)).padStart(6,'0');
        const r=await query(`INSERT INTO codigo_verificacao(email,tipo,codigo_hash,expira_em,enviado_em,tentativas) VALUES($1,$2,$3,NOW()+INTERVAL '10 minutes',NOW(),0)
          ON CONFLICT(email,tipo) DO UPDATE SET codigo_hash=EXCLUDED.codigo_hash,expira_em=EXCLUDED.expira_em,enviado_em=NOW(),tentativas=0 WHERE codigo_verificacao.enviado_em < NOW()-INTERVAL '1 minute' RETURNING email`,[email,tipo,hashCodigo(email,tipo,codigo)]);
        if(!r.rowCount)return res.json(resposta);
        const nodemailer=require('nodemailer');
        const port=Number(process.env.SMTP_PORT||587);
        const smtp=nodemailer.createTransport({host:process.env.SMTP_HOST,port,secure:port===465,requireTLS:port!==465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
        try{await smtp.sendMail({from:process.env.SMTP_FROM||process.env.SMTP_USER,to:email,subject:'O Telhado — código de verificação',text:`Seu código é ${codigo}. Válido por 10 minutos. Não compartilhe este código.`});}
        catch(e){await query('DELETE FROM codigo_verificacao WHERE email=$1 AND tipo=$2 AND codigo_hash=$3',[email,tipo,hashCodigo(email,tipo,codigo)]);throw e;}
        res.json(resposta);
    }catch(e){console.error('Erro no envio de código:',e.code||'SMTP');res.status(503).json({mensagem:'Não foi possível enviar o código. Confira a configuração de e-mail.'});}
};
// Consome o código dentro da mesma transação da alteração. Falhas contam mesmo sem alteração.
exports.validarCodigo = async (db,email,tipo,codigo) => {
    const r=await db.query(`UPDATE codigo_verificacao SET tentativas=tentativas+1 WHERE email=$1 AND tipo=$2 AND expira_em>NOW() AND tentativas<5 RETURNING codigo_hash`,[email,tipo]);
    if(!r.rowCount||!/^\d{6}$/.test(String(codigo||''))||r.rows[0].codigo_hash!==hashCodigo(email,tipo,String(codigo)))return false;
    await db.query('DELETE FROM codigo_verificacao WHERE email=$1 AND tipo=$2',[email,tipo]);return true;
};
exports.definirSenha = async(req,res)=>{
    const email=String(req.body.email||'').trim().toLowerCase(),senha=String(req.body.senha||'');
    if(senha.length<6||Buffer.byteLength(senha)>72)return res.status(400).json({mensagem:'Use uma senha de 6 a 72 bytes.'});
    let db;try{db=await pool.connect();await db.query('BEGIN');
        if(!await exports.validarCodigo(db,email,'senha',req.body.codigo)){await db.query('COMMIT');return res.status(400).json({mensagem:'Código inválido, expirado ou limite de tentativas atingido.'});}
        await db.query('UPDATE pessoa SET senha=$1 WHERE LOWER(email)=$2',[await bcrypt.hash(senha,10),email]);await db.query('COMMIT');res.json({mensagem:'Senha criada ou alterada. Entre com sua nova senha.'});
    }catch(e){if(db)await db.query('ROLLBACK');res.status(500).json({mensagem:'Não foi possível alterar a senha.'});}finally{if(db)db.release();}
};
