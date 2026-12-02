const URL_API = location.port === '5500'
    ? location.protocol + '//' + location.hostname + ':3001'
    : location.origin;

const SILHUETA_URL = `${URL_API}/imagens/silhueta.png`;

let oQueEstaFazendo = '';
let produto = null;
let registrosAdmin = [];

function abrirCategoria() {
    location.href = '/frontend/categoria/categoria.html';
}

function abrirMenu() {
    location.href = '/frontend/menu/menu.html';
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

async function inicializacao() {
    bloquearAtributos(true);
    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    await carregarCategoria();
    await listar();
}

async function carregarCategoria() {
    const select = document.getElementById("selectCategoriaProduto");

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

function carregarImagem(id) {
    const img = document.getElementById('imgProduto');

    if (!id) {
        img.src = SILHUETA_URL;
        return;
    }

    img.src = `${URL_API}/imagens/${id}.png?t=${Date.now()}`;

    img.onerror = () => {
        img.onerror = null;
        img.src = SILHUETA_URL;
    };
}

function acionarUpload() {
    if (oQueEstaFazendo !== 'inserindo' &&
        oQueEstaFazendo !== 'alterando') {
        mostrarAviso("Clique em Inserir ou Alterar primeiro.");
        return;
    }

    document.getElementById('inputImagem').click();
}

function previewImagem() {
    const arquivos = document.getElementById('inputImagem').files;

    if (arquivos.length > 0) {
        document.getElementById('imgProduto').src =
            URL.createObjectURL(arquivos[0]);

        mostrarAviso("Imagem escolhida! Clique em Salvar para concluir.");
    }
}

async function uploadImagemParaServidor(id) {
    const arquivos = document.getElementById('inputImagem').files;

    if (arquivos.length === 0) return;

    const formData = new FormData();

    formData.append('imagem', arquivos[0]);

    try {
        await requisicao(`${URL_API}/produto/upload/${id}`, {
            method: 'POST',
            body: formData
        });

    } catch (erro) {
        alert("Produto salvo, mas não foi possível enviar a imagem.");
    }
}

async function procurePorChavePrimaria(chave) {
    const resposta = await fetch(
        `${URL_API}/produto/${encodeURIComponent(chave)}`,
        { credentials: 'include' }
    );

    if (resposta.status === 404) return null;

    const data = await resposta.json();

    if (!resposta.ok || !data.sucesso) {
        throw new Error(data.mensagem || 'Erro ao procurar.');
    }

    return data.produto;
}

async function procure() {
    const id_produto = document.getElementById("inputId_Produto").value;

    limparAtributos();
    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    if (!id_produto.trim() ||
        !Number.isInteger(Number(id_produto)) ||
        Number(id_produto) <= 0) {
        mostrarAviso("Informe um ID inteiro positivo.");
        return;
    }

    try {
        produto = await procurePorChavePrimaria(id_produto);

        if (produto) {
            mostrarDadosProduto(produto);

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

    document.getElementById("inputId_Produto").readOnly = true;

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso("EXCLUINDO - Clique em Salvar para confirmar");
}

async function salvar() {
    if (oQueEstaFazendo === 'excluindo' &&
        !confirm('Confirma a exclusão?')) return;

    let id_produto =
        document.getElementById("inputId_Produto").value;

    const nome_produto =
        document.getElementById("inputNome_Produto").value;

    const descricao_produto =
        document.getElementById("inputDescricao_Produto").value;

    const preco_produto =
        parseFloat(document.getElementById("inputPreco_Produto").value) || 0;

    const id_categoria_produto =
        document.getElementById("selectCategoriaProduto").value;

    const dadosProduto = {
        id_produto,
        nome_produto,
        descricao_produto,
        preco_produto,
        id_categoria_produto
    };

    try {
        if (oQueEstaFazendo === 'inserindo') {
            const resposta = await requisicao(`${URL_API}/produto`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosProduto)
            });

            const data = await resposta.json();

            id_produto = data.produto.id_produto;

            await uploadImagemParaServidor(id_produto);

            mostrarAviso("Inserido no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'alterando') {
            await requisicao(`${URL_API}/produto/${id_produto}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dadosProduto)
            });

            await uploadImagemParaServidor(id_produto);

            mostrarAviso("Alterado no Banco de Dados com sucesso!");

        } else if (oQueEstaFazendo === 'excluindo') {
            await requisicao(`${URL_API}/produto/${id_produto}`, {
                method: 'DELETE'
            });

            mostrarAviso("Excluído do Banco de Dados!");

        } else {
            return;
        }

        limparAtributos();

        document.getElementById("inputId_Produto").value = "";

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        await listar();

    } catch (erro) {
        mostrarAviso(erro.message);
    }
}

async function listar() {
    try {
        const resposta = await requisicao(`${URL_API}/produto/admin/listar`);
        const data = await resposta.json();

        if (!data.sucesso) throw new Error(data.mensagem);

        registrosAdmin = data.produtos;

        const filtro = document.getElementById('filtroCategoria');
        const anterior = filtro.value;

        filtro.replaceChildren(new Option('Todas as categorias', ''));

        const categorias = new Map(
            registrosAdmin.map(p => [p.id_categoria, p.nome_categoria])
        );

        for (const [id, nome] of categorias) {
            filtro.add(new Option(nome, id));
        }

        filtro.value = anterior;

        renderizarRegistros();

    } catch (erro) {
        document.getElementById('outputSaida').textContent = erro.message;
    }
}

function renderizarRegistros() {
    const busca = normalizar(
        document.getElementById('pesquisaAdmin').value
    );

    const filtro = document.getElementById('filtroCategoria').value;

    const registros = registrosAdmin.filter(linha =>
        normalizar(Object.values(linha).join(' ')).includes(busca) &&
        (!filtro || String(linha.id_categoria) === filtro)
    );

    const saida = document.getElementById('outputSaida');

    saida.innerHTML = '';

    for (const linha of registros) {
        const card = document.createElement('div');

        card.className = 'produto-lista';

        card.innerHTML = `
            <img
                src="${URL_API}/imagens/${escapar(linha.id_produto)}.png"
                alt="${escapar(linha.nome_produto)}"
                onerror="this.onerror=null;this.src='${SILHUETA_URL}'"
            >

            <div class="produto-info">
                <h4>${escapar(linha.nome_produto)}</h4>
                <p>${escapar(linha.descricao_produto)}</p>
                <p>
                    Código: ${escapar(linha.id_produto)} |
                    Categoria: ${escapar(linha.nome_categoria)}
                </p>
                <p>${linha.ativo ? 'Ativo' : 'Desativado'}</p>
                <strong>
                    R$ ${Number(linha.preco_produto).toFixed(2)}
                </strong>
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

                document.getElementById('inputId_Produto').value =
                    linha.id_produto;

                await procure();

                if (!produto) return;

                if (acao) acao();

                document.getElementById('inputId_Produto')
                    .scrollIntoView({
                        behavior: 'smooth',
                        block: 'center'
                    });
            }));
        }

        acoes.appendChild(botaoRegistro(
            linha.ativo ? 'Desativar' : 'Ativar',
            async () => {
                try {
                    await requisicao(
                        `${URL_API}/produto/${linha.id_produto}/ativo`,
                        {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                ativo: !linha.ativo
                            })
                        }
                    );

                    await listar();

                } catch (erro) {
                    mostrarAviso(erro.message);
                }
            }
        ));

        card.appendChild(acoes);
        saida.appendChild(card);
    }

    if (!registros.length) {
        saida.textContent = 'Nenhum registro encontrado.';
    }
}

function cancelarOperacao() {
    limparAtributos();
    bloquearAtributos(true);
    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    document.getElementById("inputId_Produto").value = "";
    mostrarAviso("Cancelou a operação");
}

function mostrarAviso(mensagem) {
    document.getElementById("divAviso").textContent = mensagem;
}

function mostrarDadosProduto(p) {
    document.getElementById("inputId_Produto").value = p.id_produto;
    document.getElementById("inputNome_Produto").value = p.nome_produto;
    document.getElementById("inputDescricao_Produto").value = p.descricao_produto;
    document.getElementById("inputPreco_Produto").value = p.preco_produto;
    document.getElementById("selectCategoriaProduto").value = p.id_categoria;

    carregarImagem(p.id_produto);

    bloquearAtributos(true);
}

function limparAtributos() {
    produto = null;
    oQueEstaFazendo = '';

    document.getElementById("inputNome_Produto").value = "";
    document.getElementById("inputDescricao_Produto").value = "";
    document.getElementById("inputPreco_Produto").value = "";
    document.getElementById("selectCategoriaProduto").value = "";
    document.getElementById("inputImagem").value = "";

    carregarImagem(null);

    bloquearAtributos(true);
}

function bloquearAtributos(soLeitura) {
    document.getElementById("inputId_Produto").readOnly = !soLeitura;
    document.getElementById("inputNome_Produto").readOnly = soLeitura;
    document.getElementById("inputDescricao_Produto").readOnly = soLeitura;
    document.getElementById("inputPreco_Produto").readOnly = soLeitura;
    document.getElementById("selectCategoriaProduto").disabled = soLeitura;
}

function visibilidadeDosBotoes(btP, btI, btA, btE, btS) {
    document.getElementById("btProcure").style.display = btP;
    document.getElementById("btInserir").style.display = btI;
    document.getElementById("btAlterar").style.display = btA;
    document.getElementById("btExcluir").style.display = btE;
    document.getElementById("btSalvar").style.display = btS;
    document.getElementById("btCancelar").style.display = btS;
}

document.getElementById('inputId_Produto').addEventListener('input', () => {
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