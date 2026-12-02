const URL_ASAAS = 'https://api-sandbox.asaas.com/v3';

async function requisicaoAsaas(rota, metodo = 'GET', dados) {

    if (process.env.ASAAS_API_URL !== URL_ASAAS) {
        throw new Error('Utilize o ambiente Sandbox.');
    }

    if (!process.env.ASAAS_API_KEY) {
        throw new Error('Chave do Asaas não configurada.');
    }

    const resposta = await fetch(`${URL_ASAAS}${rota}`, {
        method: metodo,

        headers: {
            'Content-Type': 'application/json',
            'accept': 'application/json',
            'access_token': process.env.ASAAS_API_KEY,
            'User-Agent': 'Telhado/1.0'
        },

        body: dados ? JSON.stringify(dados) : undefined,

        signal: AbortSignal.timeout(15000),
        redirect: 'error'
    });

    const resultado = await resposta.json();

    if (!resposta.ok) {
        throw new Error(
            resultado.errors?.[0]?.description ||
            'Erro na API do Asaas.'
        );
    }

    return resultado;
}

async function gerarPix(idPedido, valor) {

    if (!process.env.ASAAS_CUSTOMER_ID) {
        throw new Error('Cliente de teste não configurado.');
    }

    const vencimento = new Date().toLocaleDateString(
        'en-CA',
        { timeZone: 'America/Sao_Paulo' }
    );

    const cobranca = await requisicaoAsaas(
        '/payments',
        'POST',
        {
            customer: process.env.ASAAS_CUSTOMER_ID,
            billingType: 'PIX',
            value: Number(valor),
            dueDate: vencimento,
            description: `Pedido ${idPedido} - O Telhado`,
            externalReference: String(idPedido)
        }
    );

    const pix = await requisicaoAsaas(
        `/payments/${cobranca.id}/pixQrCode`
    );

    return {
        id: cobranca.id,
        qrCode: `data:image/png;base64,${pix.encodedImage}`,
        copiaCola: pix.payload,
        expiracao: pix.expirationDate
    };
}

async function confirmarPix(id) {

    const rota = `/payments/${encodeURIComponent(id)}`;

    let cobranca = await requisicaoAsaas(rota);

    if (!['RECEIVED', 'CONFIRMED'].includes(cobranca.status)) {

        await requisicaoAsaas(
            `/sandbox/payment/${encodeURIComponent(id)}/confirm`,
            'POST'
        );

        cobranca = await requisicaoAsaas(rota);
    }

    return ['RECEIVED', 'CONFIRMED'].includes(cobranca.status);
}

module.exports = {
    gerarPix,
    confirmarPix
};