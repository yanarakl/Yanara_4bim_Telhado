const URL_API = location.port === '5500'
    ? location.protocol + '//' + location.hostname + ':3001'
    : location.origin;

let oQueEstaFazendo = '';
let pedido = null;
let produtosPedido = [];
let registrosAdmin = [];

function abrirCategoria() {
    location.href = '/frontend/categoria/categoria.html';
}

function abrirProduto() {
    location.href = '/frontend/produto/produto.html';
}

function abrirPessoa() {
    location.href = '/frontend/pessoa/pessoa.html';
}

function abrirMenu() {
    location.href = '/frontend/menu/menu.html';
}

function abrirPagamento() {
    location.href = '/frontend/pagamento/pagamento.html';
}

async function inicializacao() {
    await carregarCategoria();

    try {
        const resposta = await requisicao(`${URL_API}/pessoa/listar`);
        const data = await resposta.json();

        const select = document.getElementById("inputId_Cliente_Pedido");

        for (const p of data.pessoas.filter(p => p.id_cliente != null)) {
            select.add(new Option(
                p.nome + " — #" + p.id_cliente,
                p.id_cliente
            ));
        }

    } catch (erro) {
        mostrarAviso(erro.message);
    }

    await listar();
}

async function carregarCategoria() {
    const select = document.getElementById("selectCategoria");

    try {
        const resposta = await requisicao(`${URL_API}/categoria/listar`);
        const data = await resposta.json();

        select.innerHTML = '<option value="">-- Selecione uma Categoria --</option>';

        data.categorias.forEach(categoria => {
            select.add(new Option(
                categoria.nome_categoria,
                categoria.id_categoria
            ));
        });

    } catch (erro) {
        select.innerHTML = '<option value="">Erro ao carregar categorias</option>';
    }
}

async function carregarProdutos() {
    const id_categoria = document.getElementById("selectCategoria").value;
    const select = document.getElementById("selectProduto");

    select.innerHTML = '<option value="">-- Selecione um Produto --</option>';

    if (id_categoria === "") return;

    try {
        const resposta = await requisicao(
            `${URL_API}/produto/categoria/${id_categoria}`
        );

        const data = await resposta.json();

        data.produto.forEach(produto => {
            select.add(new Option(
                produto.nome_produto + ' - R$ ' + produto.preco_produto,
                produto.id_produto
            ));
        });

    } catch (erro) {
        mostrarAviso("Erro ao carregar produtos.");
    }
}

function adicionarProduto() {
    if (oQueEstaFazendo !== 'inserindo') return;

    const selectProduto = document.getElementById("selectProduto");
    const inputQuantidade = document.getElementById("inputQuantidade");

    const id_produto = selectProduto.value;
    const quantidade = Number(inputQuantidade.value);

    if (!id_produto) {
        mostrarAviso("Selecione um produto.");
        return;
    }

    if (!Number.isInteger(quantidade) || quantidade < 1) {
        mostrarAviso("Informe uma quantidade válida.");
        return;
    }

    const selecionado =
        selectProduto.options[selectProduto.selectedIndex];

    const nome_produto = selecionado.textContent;

    const preco_produto = parseFloat(
        selecionado.textContent.split("R$ ")[1]
    );

    const produto = {
        id_produto: Number(id_produto),
        nome_produto,
        preco_produto,
        quantidade
    };

    produtosPedido.push(produto);

    calcularTotal();

    mostrarProdutosPedido();
}

function calcularTotal() {
    let valorTotal = 0;

    for (const produto of produtosPedido) {
        valorTotal += produto.preco_produto * produto.quantidade;
    }

    document.getElementById("inputValor_Total_Pedido").value =
        valorTotal.toFixed(2);
}

function mostrarProdutosPedido() {
    const lista = document.getElementById("listaProdutos");

    lista.innerHTML = "";

    for (let i = 0; i < produtosPedido.length; i++) {
        const produto = produtosPedido[i];

        const preco = Number(produto.preco_produto);
        const subtotal = preco * produto.quantidade;

        lista.innerHTML += `
            <div>
                ${escapar(produto.nome_produto)}
                | Quantidade: ${produto.quantidade}
                | Preço: R$ ${preco.toFixed(2)}
                | Subtotal: R$ ${subtotal.toFixed(2)}

                <input
                    type="button"
                    class="botaoRemoverProduto"
                    value="Remover"
                    onclick="removerProduto(${i})"
                >
            </div>
        `;
    }

    bloquearBotoesProdutos();
}

function bloquearBotoesProdutos() {
    const botoes = document.querySelectorAll(".botaoRemoverProduto");

    botoes.forEach(botao => {
        botao.disabled = oQueEstaFazendo !== 'inserindo';
    });
}

function removerProduto(indice) {
    if (oQueEstaFazendo !== 'inserindo') return;

    produtosPedido.splice(indice, 1);

    mostrarProdutosPedido();

    calcularTotal();
}

async function procurePorChavePrimaria(chave) {
    const resposta = await fetch(
        `${URL_API}/pedido/${encodeURIComponent(chave)}`,
        { credentials: 'include' }
    );

    if (resposta.status === 404) return null;

    const data = await resposta.json();

    if (!resposta.ok || !data.sucesso) {
        throw new Error(data.mensagem || 'Erro ao procurar.');
    }

    return data;
}

async function procure() {
    const id_pedido = document.getElementById("inputId_Pedido").value;

    limparAtributos();

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    if (!id_pedido.trim() ||
        !Number.isInteger(Number(id_pedido)) ||
        Number(id_pedido) <= 0) {
        mostrarAviso("Informe um ID inteiro positivo.");
        return;
    }

    try {
        pedido = await procurePorChavePrimaria(id_pedido);

        if (pedido) {
            mostrarDadosPedido(pedido.pedido);

            produtosPedido = (pedido.produtos || []).map(p => ({
                ...p,
                preco_produto: Number(p.preco_unitario ?? p.preco_produto)
            }));

            mostrarProdutosPedido();

            visibilidadeDosBotoes('inline', 'none', 'inline', 'inline', 'none');

            mostrarAviso("Achou no banco, pode alterar ou excluir");

        } else {
            limparAtributos();

            visibilidadeDosBotoes('inline', 'inline', 'none', 'none', 'none');

            mostrarAviso("Não achou no banco, pode inserir");
        }

    } catch (erro) {
        limparAtributos();

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        mostrarAviso(erro.message);
    }
}

function inserir() {
    oQueEstaFazendo = 'inserindo';

    document.getElementById("inputData_Hora_Pedido").value =
        new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);

    document.getElementById("selectStatus_Pedido").value = "Pendente";

    bloquearAtributos(false);
    bloquearBotoesProdutos();

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso("INSERINDO - Preencha os dados e clique em Salvar");
}

function alterar() {
    oQueEstaFazendo = 'alterando';

    bloquearAtributos(false);
    bloquearBotoesProdutos();

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso("ALTERANDO - Altere o status e clique em Salvar");
}

function excluir() {
    oQueEstaFazendo = 'excluindo';

    bloquearAtributos(true);
    bloquearBotoesProdutos();

    document.getElementById("inputId_Pedido").readOnly = true;

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso("Clique em Salvar para confirmar o cancelamento");
}

async function salvar() {
    if (oQueEstaFazendo === 'excluindo' &&
        !confirm('Confirma o cancelamento?')) return;

    const id_pedido = document.getElementById("inputId_Pedido").value;

    const dadosPedido = {
        id_pedido,

        data_hora_pedido:
            document.getElementById("inputData_Hora_Pedido").value,

        status_pedido:
            document.getElementById("selectStatus_Pedido").value || null,

        valor_total_pedido:
            Number(document.getElementById("inputValor_Total_Pedido").value) || 0,

        id_cliente_pedido:
            Number(document.getElementById("inputId_Cliente_Pedido").value) || null,

        forma_pagamento:
            document.getElementById("formaPagamento").value,

        produtos: produtosPedido
    };

    try {
        if (oQueEstaFazendo === 'inserindo') {
            await requisicao(`${URL_API}/pedido`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosPedido)
            });

            mostrarAviso("Inserido no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'alterando') {
            await requisicao(`${URL_API}/pedido/${id_pedido}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosPedido)
            });

            mostrarAviso("Alterado no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'excluindo') {
            await requisicao(`${URL_API}/pedido/${id_pedido}`, {
                method: 'DELETE'
            });

            mostrarAviso("Pedido cancelado.");

        } else {
            return;
        }

        limparAtributos();

        document.getElementById("inputId_Pedido").value = "";

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        await listar();

    } catch (erro) {
        mostrarAviso(erro.message);
    }
}

async function listar() {
    try {
        const resposta = await requisicao(`${URL_API}/pedido/listar`);
        const data = await resposta.json();

        if (!data.sucesso) throw new Error(data.mensagem);

        registrosAdmin = data.pedidos;

        renderizarRegistros();

    } catch (erro) {
        document.getElementById('outputSaida').textContent = erro.message;
    }
}

function renderizarRegistros() {
    const busca = normalizar(
        document.getElementById('pesquisaAdmin').value
    );

    const data = document.getElementById('filtroData').value;
    const status = document.getElementById('filtroStatus').value;

    const registros = registrosAdmin.filter(linha =>
        normalizar(Object.values(linha).join(' ')).includes(busca) &&
        (!data || String(linha.data_hora).startsWith(data)) &&
        (!status || linha.status === status)
    );

    const saida = document.getElementById('outputSaida');

    saida.innerHTML = '';

    for (const linha of registros) {
        const card = document.createElement('div');

        card.className = 'pedido-card';

        card.innerHTML = `
            <div class="pedido-topo">
                <strong>Pedido #${escapar(linha.id_pedido)}</strong>
                <span class="pedido-status">
                    ${escapar(linha.status)}
                </span>
            </div>

            <div class="pedido-detalhes">
                <span>Data: ${escapar(linha.data_hora)}</span>

                <span>
                    Cliente: ${escapar(linha.nome_cliente || linha.id_cliente)}
                </span>

                <strong>
                    R$ ${Number(linha.valor_total).toFixed(2)}
                </strong>
            </div>
        `;

        const acoes = document.createElement('div');

        acoes.className = 'admin-acoes';

        for (const [rotulo, acao] of [
            ['Selecionar', null],
            ['Alterar', alterar],
            ['Cancelar pedido', excluir]
        ]) {
            acoes.appendChild(botaoRegistro(rotulo, async () => {
                if (oQueEstaFazendo &&
                    !confirm('Descartar a operação atual?')) return;

                document.getElementById('inputId_Pedido').value =
                    linha.id_pedido;

                await procure();

                if (!pedido) return;

                if (acao) acao();

                document.getElementById('inputId_Pedido')
                    .scrollIntoView({
                        behavior: 'smooth',
                        block: 'center'
                    });
            }));
        }

        card.appendChild(acoes);
        saida.appendChild(card);
    }

    if (!registros.length) {
        saida.textContent = 'Nenhum registro encontrado.';
    }
}

function cancelarOperacao() {
    limparAtributos();

    document.getElementById("inputId_Pedido").value = "";

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    mostrarAviso("Cancelou a operação");
}

function mostrarAviso(mensagem) {
    document.getElementById("divAviso").textContent = mensagem;
}

function mostrarDadosPedido(p) {
    document.getElementById("inputId_Pedido").value = p.id_pedido;

    document.getElementById("inputData_Hora_Pedido").value =
        String(p.data_hora || '').slice(0, 16);

    const status = document.getElementById("selectStatus_Pedido");

    if (![...status.options].some(o => o.value === p.status)) {
        status.add(new Option(p.status, p.status));
    }

    status.value = p.status;

    document.getElementById("inputId_Cliente_Pedido").value = p.id_cliente;
    document.getElementById("inputValor_Total_Pedido").value = p.valor_total;

    bloquearAtributos(true);
}

function limparAtributos() {
    pedido = null;
    oQueEstaFazendo = '';

    document.getElementById("inputData_Hora_Pedido").value = "";
    document.getElementById("selectStatus_Pedido").value = "";
    document.getElementById("inputId_Cliente_Pedido").value = "";
    document.getElementById("inputValor_Total_Pedido").value = "";

    produtosPedido = [];

    document.getElementById("listaProdutos").innerHTML = "";
    document.getElementById("selectCategoria").value = "";

    document.getElementById("selectProduto").innerHTML =
        '<option value="">-- Selecione um Produto --</option>';

    document.getElementById("inputQuantidade").value = "";

    bloquearAtributos(true);
}

function bloquearAtributos(soLeitura) {
    document.getElementById("inputId_Pedido").readOnly = !soLeitura;

    document.getElementById("inputData_Hora_Pedido").readOnly = true;

    document.getElementById("selectStatus_Pedido").disabled =
        soLeitura || oQueEstaFazendo === "inserindo";

    document.getElementById("inputId_Cliente_Pedido").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("formaPagamento").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("inputValor_Total_Pedido").readOnly = true;

    document.getElementById("selectCategoria").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("selectProduto").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("inputQuantidade").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("btAdicionarProduto").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";
}

function visibilidadeDosBotoes(btP, btI, btA, btE, btS) {
    document.getElementById("btProcure").style.display = btP;
    document.getElementById("btInserir").style.display = btI;
    document.getElementById("btAlterar").style.display = btA;
    document.getElementById("btExcluir").style.display = btE;
    document.getElementById("btSalvar").style.display = btS;
    document.getElementById("btCancelar").style.display = btS;
}

document.getElementById('inputId_Pedido').addEventListener('input', () => {
    if (!oQueEstaFazendo) {
        limparAtributos();

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        mostrarAviso('Clique em Procure.');
    }
});

document.getElementById('btInserir').onclick = inserir;

document.querySelectorAll('.admin-pesquisa button').forEach(botao => {
    if (botao.textContent.trim() === 'Novo registro') {
        botao.remove();
    }
});

bloquearAtributos(true);
visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');