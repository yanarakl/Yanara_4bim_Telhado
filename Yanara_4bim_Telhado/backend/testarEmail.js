require('dotenv').config({
    path: require('path').join(__dirname, '.env')
});

const nodemailer = require('nodemailer');

async function testarEmail() {

    const faltando = [
        'SMTP_HOST',
        'SMTP_USER',
        'SMTP_PASS'
    ].filter(campo => !process.env[campo]?.trim());

    if (faltando.length) {

        console.log(
            'Preencha no backend/.env: ' + faltando.join(', ')
        );

        process.exitCode = 1;

        return;
    }

    const porta = Number(process.env.SMTP_PORT || 587);

    const smtp = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: porta,
        secure: porta === 465,
        requireTLS: porta !== 465,

        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        },

        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
    });

    try {

        await smtp.verify();

        console.log(
            'SMTP conectado e autenticado. Agora teste o envio no site.'
        );

    } catch (erro) {

        console.log(
            'Falha SMTP. Código: ' +
            (erro.code || 'desconhecido') +
            ' | Resposta numérica: ' +
            (erro.responseCode || '-')
        );

        process.exitCode = 1;

    } finally {
        smtp.close();
    }
}

testarEmail();