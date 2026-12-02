const URL_API = location.port === '5500'
    ? location.protocol + '//' + location.hostname + ':3001'
    : location.origin;

let pessoa = null;
let oQueEstaFazendo = '';
let registrosAdmin = [];

const campo = id => document.getElementById(id);

function abrirMenu() {
    location.href = '/frontend/menu/menu.html';
}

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

function abrirPagamento() {
    location.href = '/frontend/pagamento/pagamento.html';
}

function mostrarAviso(mensagem) {
    campo('divAviso').textContent = mensagem;
}

function controlarCargo() {
    const cargo = campo('cargo_id_cargo');

    cargo.hidden = !campo('checkboxFuncionario').checked;

    cargo.disabled = cargo.hidden ||
        !['inserindo', 'alterando'].includes(oQueEstaFazendo);
}

function visibilidadeDosBotoes(p, i, a, e, s) {
    campo('btProcure').style.display = p;
    campo('btInserir').style.display = i;
    campo('btAlterar').style.display = a;
    campo('btExcluir').style.display = e;
    campo('btSalvar').style.display = s;
    campo('btCancelar').style.display = s;
}

function bloquearAtributos(bloquear) {
    [
        'InputNome',
        'InputTelefone',
        'InputEmail',
        'checkboxCliente',
        'checkboxFuncionario'
    ].forEach(id => {
        campo(id).disabled = bloquear;
    });

    campo('InputCpf').readOnly = oQueEstaFazendo !== '';

    controlarCargo();
}

function limparAtributos() {
    pessoa = null;
    oQueEstaFazendo = '';

    [
        'InputCpf',
        'InputNome',
        'InputTelefone',
        'InputEmail',
        'cargo_id_cargo'
    ].forEach(id => {
        campo(id).value = '';
    });

    campo('checkboxCliente').checked = false;
    campo('checkboxFuncionario').checked = false;

    bloquearAtributos(true);
}

function mostrarDadosPessoa(p) {
    pessoa = p;

    campo('InputCpf').value = p.cpf;
    campo('InputNome').value = p.nome || '';
    campo('InputTelefone').value = p.telefone || '';
    campo('InputEmail').value = p.email || '';

    campo('checkboxCliente').checked = p.id_cliente != null;
    campo('checkboxFuncionario').checked = p.id_funcionario != null;

    const cargo = campo('cargo_id_cargo');

    if (p.cargo && ![...cargo.options].some(x => x.value === p.cargo)) {
        cargo.add(new Option(p.cargo, p.cargo));
    }

    cargo.value = p.cargo || '';

    bloquearAtributos(true);
}

async function procurePorChavePrimaria(cpf) {
    const resposta = await fetch(
        `${URL_API}/pessoa/${encodeURIComponent(cpf)}`,
        { credentials: 'include' }
    );

    if (resposta.status === 404) return null;

    const data = await resposta.json();

    if (!resposta.ok || !data.sucesso) {
        throw new Error(data.mensagem || 'Erro ao procurar.');
    }

    return data.pessoa;
}

async function procure() {
    const cpf = campo('InputCpf').value.replace(/\D/g, '');

    limparAtributos();

    campo('InputCpf').value = cpf;

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    if (cpf.length !== 11) {
        mostrarAviso('Informe um CPF com 11 dígitos.');
        return;
    }

    try {
        const p = await procurePorChavePrimaria(cpf);

        if (p) {
            mostrarDadosPessoa(p);

            visibilidadeDosBotoes('inline', 'none', 'inline', 'inline', 'none');

            mostrarAviso('Pessoa encontrada. Pode alterar ou excluir.');

        } else {
            limparAtributos();

            campo('InputCpf').value = cpf;

            visibilidadeDosBotoes('inline', 'inline', 'none', 'none', 'none');

            mostrarAviso('Pessoa não encontrada. Pode inserir.');
        }

    } catch (erro) {
        limparAtributos();

        campo('InputCpf').value = cpf;

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        mostrarAviso(erro.message);
    }
}

function inserir() {
    oQueEstaFazendo = 'inserindo';

    bloquearAtributos(false);

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso(
        'Preencha os dados e salve. A senha será criada no primeiro acesso.'
    );
}

function alterar() {
    oQueEstaFazendo = 'alterando';

    bloquearAtributos(false);

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso('Altere os dados e salve.');
}

function excluir() {
    oQueEstaFazendo = 'excluindo';

    bloquearAtributos(true);

    visibilidadeDosBotoes('none', 'none', 'none', 'none', 'inline');

    mostrarAviso('Clique em Salvar para confirmar a exclusão.');
}

function cancelarOperacao() {
    limparAtributos();

    visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

    mostrarAviso('Operação cancelada.');
}

async function salvar() {
    const dados = {
        cpf: campo('InputCpf').value.replace(/\D/g, ''),
        nome: campo('InputNome').value,
        telefone: campo('InputTelefone').value,
        email: campo('InputEmail').value,
        cliente: campo('checkboxCliente').checked,
        funcionario: campo('checkboxFuncionario').checked,
        cargo: campo('cargo_id_cargo').value
    };

    const op = oQueEstaFazendo;

    if (!op) return;

    if (op === 'excluindo' && !confirm('Excluir esta pessoa?')) return;

    campo('btSalvar').disabled = true;

    try {
        const resposta = await requisicao(
            `${URL_API}/pessoa${
                op === 'inserindo'
                    ? ''
                    : '/' + encodeURIComponent(pessoa.cpf)
            }`,
            {
                method: op === 'inserindo'
                    ? 'POST'
                    : op === 'alterando'
                        ? 'PUT'
                        : 'DELETE',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify(dados)
            }
        );

        const data = await resposta.json();

        if (!data.sucesso) {
            mostrarAviso(data.mensagem);
            return;
        }

        cancelarOperacao();

        mostrarAviso(data.mensagem);

        await listar();

    } catch (erro) {
        mostrarAviso(erro.message);

    } finally {
        campo('btSalvar').disabled = false;
    }
}

async function listar() {
    try {
        const resposta = await requisicao(`${URL_API}/pessoa/listar`);

        const data = await resposta.json();

        registrosAdmin = data.pessoas;

        renderizarRegistros();

    } catch (erro) {
        campo('outputSaida').textContent = erro.message;
    }
}

function renderizarRegistros() {
    const busca = normalizar(campo('pesquisaAdmin').value);
    const filtro = campo('filtroPerfil').value;

    const registros = registrosAdmin.filter(p =>
        normalizar(Object.values(p).join(' ')).includes(busca) &&
        (!filtro || p['id_' + filtro] != null)
    );

    const saida = campo('outputSaida');

    saida.innerHTML = '';

    for (const p of registros) {
        const card = document.createElement('div');

        card.className = 'admin-registro';

        card.innerHTML = `
            <h4>${escapar(p.nome)}</h4>

            <p>
                CPF: ${escapar(p.cpf)} |
                ${escapar(p.email)}
            </p>

            <p>
                ${p.id_cliente != null ? 'Cliente ' : ''}
                ${p.id_funcionario != null
                    ? 'Funcionário — ' + escapar(p.cargo)
                    : ''}
            </p>
        `;

        const acoes = document.createElement('div');

        acoes.className = 'admin-acoes';

        for (const [rotulo, acao] of [
            ['Selecionar', null],
            ['Alterar', alterar],
            ['Excluir', excluir]
        ]) {
            acoes.appendChild(botaoRegistro(rotulo, () => {
                if (oQueEstaFazendo &&
                    !confirm('Descartar a operação atual?')) return;

                oQueEstaFazendo = '';

                mostrarDadosPessoa(p);

                visibilidadeDosBotoes('inline', 'none', 'inline', 'inline', 'none');

                if (acao) acao();

                campo('InputCpf').scrollIntoView({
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

campo('InputCpf').addEventListener('input', () => {
    if (!oQueEstaFazendo) {
        const cpf = campo('InputCpf').value;

        limparAtributos();

        campo('InputCpf').value = cpf;

        visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');

        mostrarAviso('Clique em Procure.');
    }
});

campo('btInserir').onclick = inserir;

document.querySelectorAll('.admin-pesquisa button').forEach(botao => {
    if (botao.textContent.trim() === 'Novo registro') {
        botao.remove();
    }
});

bloquearAtributos(true);
visibilidadeDosBotoes('inline', 'none', 'none', 'none', 'none');