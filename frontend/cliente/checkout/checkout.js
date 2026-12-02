const URL_API = (location.port === '5500' ? location.protocol + '//' + location.hostname + ':3001' : location.origin);
const CHAVE_CARRINHO = 'carrinhoGhibli';

function obterCarrinho() {
    return JSON.parse(localStorage.getItem(CHAVE_CARRINHO)) || [];
}

function formatarPreco(valor) {
    return Number(valor).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

function mostrarResumo() {
    const carrinho = obterCarrinho();
    const lista = document.getElementById('listaProdutos');
    const totalElemento = document.getElementById('valorTotal');

    lista.innerHTML = '';

    if (carrinho.length === 0) {
        lista.textContent = 'Seu carrinho está vazio.';
        totalElemento.textContent = formatarPreco(0);
        document.getElementById('botaoConfirmar').disabled = true;
        return;
    }

    let total = 0;

    carrinho.forEach(produto => {
        const subtotal = Number(produto.preco_produto) *
            Number(produto.quantidade);

        total += subtotal;

        const item = document.createElement('div');
        item.className = 'item-checkout';

        const nome = document.createElement('span');
        nome.textContent = `${produto.nome_produto} (${produto.quantidade}x)`;

        const preco = document.createElement('strong');
        preco.textContent = formatarPreco(subtotal);

        item.appendChild(nome);
        item.appendChild(preco);

        lista.appendChild(item);
    });

    totalElemento.textContent = formatarPreco(total);
}

async function verificarSessao() {
    try {
        const resposta = await fetch(`${URL_API}/auth/sessao`, {
            credentials: 'include'
        });

        const dados = await resposta.json();

        if (!dados.autenticado || dados.usuario?.perfil !== 'cliente') {
            alert('Entre na sua conta de cliente para finalizar a compra.');
            window.location.href = '../login/login.html';
            return false;
        }

        return true;

    } catch (erro) {
        console.error('Erro ao verificar sessão:', erro);
        alert('Não foi possível verificar sua sessão.');
        window.location.href = '../carrinho/carrinho.html';
        return false;
    }
}

async function finalizarCompra(evento) {
    evento.preventDefault();

    const carrinho = obterCarrinho();
    const formaPagamento = document.getElementById('formaPagamento').value;
    const botao = document.getElementById('botaoConfirmar');
    const mensagem = document.getElementById('mensagem');

    if (carrinho.length === 0) {
        mensagem.textContent = 'Seu carrinho está vazio.';
        return;
    }

    if (!formaPagamento) {
        mensagem.textContent = 'Selecione uma forma de pagamento.';
        return;
    }

    botao.disabled = true;
    botao.textContent = 'Processando...';
    mensagem.textContent = '';

    try {
        const resposta = await fetch(`${URL_API}/pedido/finalizar`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                produtos: carrinho.map(produto => ({
                    id_produto: produto.id_produto,
                    quantidade: produto.quantidade
                })),
                forma_pagamento: formaPagamento
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Não foi possível finalizar o pedido.');
        }

        localStorage.removeItem(CHAVE_CARRINHO);

        document.querySelector('.pagina-checkout').innerHTML = `
            <section class="confirmacao-pedido">
                <h1>Pedido realizado!</h1>
                <p>Seu pedido foi registrado com sucesso.</p>
                <p>Número do pedido: <strong>${dados.pedido.id_pedido}</strong></p>
                <p>Forma de pagamento: ${formaPagamento}</p>
                <p>Valor total: ${formatarPreco(dados.pedido.valor_total)}</p>
                <p id="statusPagamento">Status do pagamento: Pendente</p>
                ${dados.qrCode ? `
                    <img id="qrCodePix" alt="QR Code Pix Sandbox" width="220">

                    <p>Pix gerado pelo Asaas — ambiente de testes.</p>

                    <textarea id="pixCopiaCola" readonly></textarea>

                    <button id="copiarPix">Copiar código Pix</button>

                    <p>Não utilize dinheiro real.</p>
                ` : ""}
                
                <button id="confirmarSimulacao">Confirmar pagamento simulado</button>
                <a href="../pedidos/pedidos.html">Meus pedidos</a>
                <a href="../inicio/inicio.html">Voltar ao início</a>
            </section>
        `;
        if (dados.qrCode) {

            document.getElementById('qrCodePix').src =
                dados.qrCode;

            document.getElementById('pixCopiaCola').value =
                dados.pixCopiaCola;

            document.getElementById('copiarPix').onclick = async () => {

                try {
                    await navigator.clipboard.writeText(
                        dados.pixCopiaCola
                    );

                    alert('Código Pix copiado!');

                } catch (erro) {
                    alert('Selecione e copie o código manualmente.');
                }
            };
        }
        document.getElementById('confirmarSimulacao').onclick = async function () { this.disabled = true; try { const r = await fetch(`${URL_API}/pedido/${dados.pedido.id_pedido}/confirmar-pagamento`, { method: 'POST', credentials: 'include' }); const d = await r.json(); document.getElementById('statusPagamento').textContent = d.mensagem; if (!r.ok) this.disabled = false; } catch (e) { this.disabled = false; alert('Não foi possível confirmar. Consulte Meus pedidos.'); } };

    } catch (erro) {
        console.error('Erro ao finalizar compra:', erro);
        mensagem.textContent = erro.message;
        botao.disabled = false;
        botao.textContent = 'Confirmar pedido';
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const autenticado = await verificarSessao();

    if (!autenticado) return;

    mostrarResumo();

    document.getElementById('formPagamento')
        .addEventListener('submit', finalizarCompra);
});
