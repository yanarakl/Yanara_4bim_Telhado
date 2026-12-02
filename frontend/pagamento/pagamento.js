const URL_API = location.port === '5500'
    ? location.protocol + '//' + location.hostname + ':3001'
    : location.origin;

let oQueEstaFazendo = '';
let pagamento = null;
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

function abrirPedido() {
    location.href = '/frontend/pedido/pedido.html';
}

function abrirMenu() {
    location.href = '/frontend/menu/menu.html';
}

async function inicializacao() {
    await carregarPedidos();
    await listar();
}

async function carregarPedidos() {
    const select = document.getElementById("SelectId_Pedido");

    try {
        const resposta = await requisicao(
            `${URL_API}/pedido/sem-pagamento`
        );

        const data = await resposta.json();

        select.innerHTML = '<option value="">-- Selecione um Pedido --</option>';

        data.pedidos.forEach(pedido => {
            select.add(new Option(
                pedido.id_pedido + ' - R$ ' + pedido.valor_total,
                pedido.id_pedido
            ));
        });

    } catch (erro) {
        select.innerHTML = '<option value="">Erro ao carregar pedidos</option>';
    }
}

async function procurePorChavePrimaria(chave) {
    const resposta = await fetch(
        `${URL_API}/pagamento/${encodeURIComponent(chave)}`,
        { credentials: 'include' }
    );

    if (resposta.status === 404) return null;

    const data = await resposta.json();

    if (!resposta.ok || !data.sucesso) {
        throw new Error(data.mensagem || 'Erro ao procurar.');
    }

    return data.pagamento;
}

async function procure() {
    const id_pagamento =
        document.getElementById("inputId_Pagamento").value;

    limparAtributos();

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    if (!id_pagamento.trim() ||
        !Number.isInteger(Number(id_pagamento)) ||
        Number(id_pagamento) <= 0) {
        mostrarAviso("Informe um ID inteiro positivo.");
        return;
    }

    try {
        pagamento = await procurePorChavePrimaria(id_pagamento);

        if (pagamento) {
            mostrarDadosPagamento(pagamento);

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

async function inserir() {
    oQueEstaFazendo = 'inserindo';

    bloquearAtributos(false);

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    await carregarPedidos();

    mostrarAviso("INSERINDO - Preencha os campos e clique em Salvar");
}

function alterar() {
    oQueEstaFazendo = 'alterando';

    bloquearAtributos(false);

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso("ALTERANDO - Altere o status e clique em Salvar");
}

function excluir() {
    oQueEstaFazendo = 'excluindo';

    bloquearAtributos(true);

    document.getElementById("inputId_Pagamento").readOnly = true;

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso("Clique em Salvar para confirmar o cancelamento");
}

async function salvar() {
    if (oQueEstaFazendo === 'excluindo' &&
        !confirm('Confirma o cancelamento?')) return;

    const id_pagamento =
        document.getElementById("inputId_Pagamento").value;

    const id_pedido =
        document.getElementById("SelectId_Pedido").value || null;

    const forma_pagamento =
        document.getElementById("SelectForma_Pagamento").value || null;

    const valor_pagamento =
        parseFloat(document.getElementById("inputValor_Pagamento").value) || 0;

    const status_pagamento =
        document.getElementById("SelectStatus_Pagamento").value || null;

    const dadosPagamento = {
        id_pagamento,
        id_pedido,
        forma_pagamento,
        valor_pagamento,
        status_pagamento
    };

    try {
        if (oQueEstaFazendo === 'inserindo') {
            await requisicao(`${URL_API}/pagamento`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosPagamento)
            });

            mostrarAviso("Inserido no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'alterando') {
            await requisicao(`${URL_API}/pagamento/${id_pagamento}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosPagamento)
            });

            mostrarAviso("Alterado no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'excluindo') {
            await requisicao(`${URL_API}/pagamento/${id_pagamento}`, {
                method: 'DELETE'
            });

            mostrarAviso("Pagamento cancelado.");

        } else {
            return;
        }

        limparAtributos();

        document.getElementById("inputId_Pagamento").value = "";

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        await carregarPedidos();
        await listar();

    } catch (erro) {
        mostrarAviso(erro.message);
    }
}

async function listar() {
    try {
        const resposta = await requisicao(`${URL_API}/pagamento/listar`);

        const data = await resposta.json();

        if (!data.sucesso) throw new Error(data.mensagem);

        registrosAdmin = data.pagamentos;

        renderizarRegistros();

    } catch (erro) {
        document.getElementById('outputSaida').textContent = erro.message;
    }
}

function renderizarRegistros() {
    const busca = normalizar(
        document.getElementById('pesquisaAdmin').value
    );

    const registros = registrosAdmin.filter(linha =>
        normalizar(Object.values(linha).join(' ')).includes(busca)
    );

    const saida = document.getElementById('outputSaida');

    saida.innerHTML = '';

    for (const linha of registros) {
        const card = document.createElement('div');

        card.className = 'pagamento-card';

        card.innerHTML = `
            <div class="pagamento-topo">
                <span class="pagamento-id">
                    Pagamento #${escapar(linha.id_pagamento)}
                </span>

                <span class="pagamento-forma">
                    ${escapar(linha.forma_pagamento)}
                </span>
            </div>

            <div class="pagamento-detalhes">
                <span>
                    Pedido: ${escapar(linha.id_pedido)}
                </span>

                <span class="pagamento-status">
                    ${escapar(linha.status)}
                </span>

                <strong class="pagamento-valor">
                    R$ ${Number(linha.valor).toFixed(2)}
                </strong>
            </div>
        `;

        const acoes = document.createElement('div');

        acoes.className = 'admin-acoes';

        for (const [rotulo, acao] of [
            ['Selecionar', null],
            ['Alterar', alterar],
            ['Cancelar pagamento', excluir]
        ]) {
            acoes.appendChild(botaoRegistro(rotulo, async () => {
                if (oQueEstaFazendo &&
                    !confirm('Descartar a operação atual?')) return;

                document.getElementById('inputId_Pagamento').value =
                    linha.id_pagamento;

                await procure();

                if (!pagamento) return;

                if (acao) acao();

                document.getElementById('inputId_Pagamento')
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

    document.getElementById("inputId_Pagamento").value = "";

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    mostrarAviso("Cancelou a operação");
}

function mostrarAviso(mensagem) {
    document.getElementById("divAviso").textContent = mensagem;
}

function mostrarDadosPagamento(p) {
    document.getElementById("inputId_Pagamento").value =
        p.id_pagamento;

    const selectPedido =
        document.getElementById("SelectId_Pedido");

    if (![...selectPedido.options].some(
        o => o.value === String(p.id_pedido)
    )) {
        selectPedido.add(new Option(
            'Pedido #' + p.id_pedido,
            p.id_pedido
        ));
    }

    selectPedido.value = p.id_pedido;

    const forma = document.getElementById("SelectForma_Pagamento");

    if (![...forma.options].some(o => o.value === p.forma_pagamento)) {
        forma.add(new Option(p.forma_pagamento, p.forma_pagamento));
    }

    forma.value = p.forma_pagamento;

    document.getElementById("inputValor_Pagamento").value = p.valor;

    const status = document.getElementById("SelectStatus_Pagamento");

    if (![...status.options].some(o => o.value === p.status)) {
        status.add(new Option(p.status, p.status));
    }

    status.value = p.status;

    bloquearAtributos(true);
}

function limparAtributos() {
    pagamento = null;
    oQueEstaFazendo = '';

    document.getElementById("SelectId_Pedido").value = "";
    document.getElementById("SelectForma_Pagamento").value = "";
    document.getElementById("inputValor_Pagamento").value = "";
    document.getElementById("SelectStatus_Pagamento").value = "";

    bloquearAtributos(true);
}

function bloquearAtributos(soLeitura) {
    document.getElementById("inputId_Pagamento").readOnly = !soLeitura;

    document.getElementById("SelectId_Pedido").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("SelectForma_Pagamento").disabled =
        soLeitura || oQueEstaFazendo !== "inserindo";

    document.getElementById("inputValor_Pagamento").readOnly = true;

    document.getElementById("SelectStatus_Pagamento").disabled = soLeitura;
}

function visibilidadeDosBotoes(btP, btI, btA, btE, btS) {
    document.getElementById("btProcure").style.display = btP;
    document.getElementById("btInserir").style.display = btI;
    document.getElementById("btAlterar").style.display = btA;
    document.getElementById("btExcluir").style.display = btE;
    document.getElementById("btSalvar").style.display = btS;
    document.getElementById("btCancelar").style.display = btS;
}

document.getElementById("SelectId_Pedido").addEventListener("change", e => {
    const texto = e.target.selectedOptions[0]?.textContent || "";

    document.getElementById("inputValor_Pagamento").value =
        Number(texto.split("R$ ")[1]) || "";
});

document.getElementById('inputId_Pagamento').addEventListener('input', () => {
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