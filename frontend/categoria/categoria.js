const URL_API = location.port === '5500'
    ? location.protocol + '//' + location.hostname + ':3001'
    : location.origin;

let oQueEstaFazendo = '';
let categoria = null;
let registrosAdmin = [];

function abrirMenu() {
    location.href = '/frontend/menu/menu.html';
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

function abrirPagamento() {
    location.href = '/frontend/pagamento/pagamento.html';
}

async function procurePorChavePrimaria(chave) {
    const resposta = await fetch(
        `${URL_API}/categoria/${encodeURIComponent(chave)}`,
        { credentials: 'include' }
    );

    if (resposta.status === 404) return null;

    const data = await resposta.json();

    if (!resposta.ok || !data.sucesso) {
        throw new Error(data.mensagem || 'Erro ao procurar.');
    }

    return data.categoria;
}

async function procure() {
    const chave = document.getElementById("inputId_Categoria").value;
    const id_categoria = Number(chave);

    limparAtributos();
    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    if (!chave.trim() || !Number.isInteger(id_categoria) || id_categoria <= 0) {
        mostrarAviso("Informe um ID inteiro positivo.");
        return;
    }

    try {
        categoria = await procurePorChavePrimaria(id_categoria);

        if (categoria) {
            mostrarDadosCategoria(categoria);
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
    bloquearAtributos(false);
    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');
    mostrarAviso("INSERINDO - Preencha os campos e clique em Salvar");
}

function alterar() {
    oQueEstaFazendo = 'alterando';
    bloquearAtributos(false);
    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');
    mostrarAviso("ALTERANDO - Altere os campos e clique em Salvar");
}

function excluir() {
    oQueEstaFazendo = 'excluindo';
    bloquearAtributos(true);
    document.getElementById("inputId_Categoria").readOnly = true;
    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');
    mostrarAviso("EXCLUINDO - Clique em Salvar para confirmar");
}

async function salvar() {
    if (oQueEstaFazendo === 'excluindo' &&
        !confirm('Confirma a exclusão?')) return;

    const id_categoria = Number(
        document.getElementById("inputId_Categoria").value
    );

    const nome_categoria =
        document.getElementById("inputNome_Categoria").value;

    const descricao_categoria =
        document.getElementById("inputDescricao_Categoria").value;

    const dadosCategoria = {
        id_categoria,
        nome_categoria,
        descricao_categoria
    };

    try {
        if (oQueEstaFazendo === 'inserindo') {
            await requisicao(`${URL_API}/categoria`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosCategoria)
            });

            mostrarAviso("Inserido no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'alterando') {
            await requisicao(`${URL_API}/categoria/${id_categoria}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosCategoria)
            });

            mostrarAviso("Alterado no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'excluindo') {
            await requisicao(`${URL_API}/categoria/${id_categoria}`, {
                method: 'DELETE'
            });

            mostrarAviso("Excluído do Banco de Dados!");
        } else {
            return;
        }

        limparAtributos();

        document.getElementById("inputId_Categoria").value = "";

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        await listar();

    } catch (erro) {
        mostrarAviso(erro.message);
    }
}

async function listar() {
    try {
        const resposta = await requisicao(`${URL_API}/categoria/listar`);
        const data = await resposta.json();

        if (!data.sucesso) throw new Error(data.mensagem);

        registrosAdmin = data.categorias;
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

        card.className = 'categoria-card';

        card.innerHTML = `
            <span class="categoria-id">
                #${escapar(linha.id_categoria)}
            </span>

            <div class="categoria-info">
                <h5>${escapar(linha.nome_categoria)}</h5>
                <p>${escapar(linha.descricao_categoria)}</p>
            </div>
        `;

        const acoes = document.createElement('div');

        acoes.className = 'admin-acoes';

        for (const [rotulo, acao] of [
            ['Selecionar', null],
            ['Alterar', alterar],
            ['Excluir', excluir]
        ]) {
            acoes.appendChild(botaoRegistro(rotulo, async () => {
                if (oQueEstaFazendo &&
                    !confirm('Descartar a operação atual?')) return;

                document.getElementById('inputId_Categoria').value =
                    linha.id_categoria;

                await procure();

                if (!categoria) return;

                if (acao) acao();

                document.getElementById('inputId_Categoria')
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

    document.getElementById("inputId_Categoria").value = "";

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    mostrarAviso("Cancelou a operação");
}

function mostrarAviso(mensagem) {
    document.getElementById("divAviso").textContent = mensagem;
}

function mostrarDadosCategoria(u) {
    document.getElementById("inputId_Categoria").value = u.id_categoria;
    document.getElementById("inputNome_Categoria").value = u.nome_categoria;
    document.getElementById("inputDescricao_Categoria").value = u.descricao_categoria;

    bloquearAtributos(true);
}

function limparAtributos() {
    categoria = null;
    oQueEstaFazendo = '';

    document.getElementById("inputNome_Categoria").value = "";
    document.getElementById("inputDescricao_Categoria").value = "";

    bloquearAtributos(true);
}

function bloquearAtributos(soLeitura) {
    document.getElementById("inputId_Categoria").readOnly = !soLeitura;
    document.getElementById("inputNome_Categoria").readOnly = soLeitura;
    document.getElementById("inputDescricao_Categoria").readOnly = soLeitura;
}

function visibilidadeDosBotoes(btP, btI, btA, btE, btS) {
    document.getElementById("btProcure").style.display = btP;
    document.getElementById("btInserir").style.display = btI;
    document.getElementById("btAlterar").style.display = btA;
    document.getElementById("btExcluir").style.display = btE;
    document.getElementById("btSalvar").style.display = btS;
    document.getElementById("btCancelar").style.display = btS;
}

document.getElementById('inputId_Categoria').addEventListener('input', () => {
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