# O Telhado — Restaurante temático

Projeto desenvolvido para a disciplina de Desenvolvimento Web 1, referente ao 4º bimestre de 2026. A aplicação consiste em um restaurante temático inspirado nos filmes do Studio Ghibli, simulando o funcionamento de um estabelecimento real por meio de uma plataforma web.

## Sobre o projeto

O sistema foi desenvolvido utilizando a arquitetura Cliente/Servidor e o padrão MVC (Model-View-Controller), com integração a um banco de dados PostgreSQL.

A aplicação possui duas áreas principais: a visão do cliente, na qual é possível consultar os produtos disponíveis e realizar pedidos, e a visão administrativa, destinada ao gerenciamento do restaurante.

## Funcionalidades

### Área do cliente
- Cadastro e login de usuários.
- Controle de sessão utilizando cookies.
- Visualização dos produtos e suas categorias.
- Adição e remoção de produtos do carrinho.
- Alteração da quantidade de produtos.
- Visualização e edição dos dados do perfil.
- Finalização de pedidos com escolha da forma de pagamento.
- Consulta ao histórico e ao status dos pedidos.
- Recuperação de senha e primeiro acesso por código enviado por e-mail.
- Login e logout com diferenciação entre os perfis de cliente e funcionário.

### Área administrativa
- Acesso restrito por login.
- Gerenciamento de produtos, categorias, pessoas, pedidos e pagamentos.
- Cadastro de clientes e funcionários, com controle dos respectivos perfis.
- Consulta e atualização do status de pedidos e pagamentos.
- Cadastro, edição, consulta e exclusão de registros.
- Gerenciamento de imagens dos produtos.

## Tecnologias utilizadas

- **HTML5:** estruturação das páginas.
- **CSS3:** estilização e organização visual.
- **JavaScript:** interatividade e comunicação entre cliente e servidor.
- **Node.js:** ambiente de execução do servidor.
- **Express:** gerenciamento das rotas e requisições.
- **PostgreSQL:** armazenamento e gerenciamento dos dados.

- **Neon:** hospedagem do banco PostgreSQL.
- **Nodemailer:** envio de e-mails de verificação via SMTP.
- **bcrypt:** proteção das senhas por hash.
- **Multer:** recebimento de imagens dos produtos.

## Organização do projeto

O projeto está dividido em duas partes principais:

- **Frontend:** contém as páginas HTML, arquivos CSS e JavaScript responsáveis pela interface e interação com o usuário.
- **Backend:** contém a configuração do servidor, conexão com o banco de dados, rotas, controllers e middlewares.

A organização segue o padrão MVC, inspirado no projeto Candyshop utilizado na disciplina, separando as responsabilidades de cada parte da aplicação:
- **Model:** responsável pela interação com os dados do banco.
- **View:** corresponde à interface apresentada ao usuário.
- **Controller:** responsável por processar as requisições e executar as regras de negócio.

## Banco de dados

O banco de dados foi desenvolvido em PostgreSQL, utilizando tabelas relacionadas por chaves primárias e estrangeiras.

As principais tabelas são:

| Tabela | Função |
|---|---|
| `pessoa` | Armazena os dados pessoais e de acesso dos usuários. |
| `cliente` | Identifica os usuários cadastrados como clientes. |
| `funcionario` | Identifica os funcionários do restaurante. |
| `categoria` | Armazena as categorias dos produtos. |
| `produto` | Armazena os produtos disponíveis no restaurante. |
| `pedido` | Registra os pedidos realizados. |
| `item_pedido` | Armazena os produtos pertencentes a cada pedido. |
| `pagamento` | Registra as informações de pagamento dos pedidos. |
| `codigo_verificacao` | Armazena informações temporárias de verificação por e-mail. |

### Diagrama do banco de dados

```mermaid
erDiagram
    PESSOA ||--o| CLIENTE : possui
    PESSOA ||--o| FUNCIONARIO : possui
    CATEGORIA ||--o{ PRODUTO : possui
    CLIENTE o|--o{ PEDIDO : realiza
    PEDIDO ||--o{ ITEM_PEDIDO : contem
    PRODUTO ||--o{ ITEM_PEDIDO : participa
    PEDIDO ||--o| PAGAMENTO : possui
```

A tabela `categoria` é independente e possui relacionamento 1:N com `produto`. Os perfis de cliente e funcionário possuem relacionamento 1:1 opcional com pessoa. Cada pedido pode possuir um pagamento, identificado por uma chave estrangeira única. A tabela `item_pedido` associa pedidos aos produtos. A tabela auxiliar `codigo_verificacao` utiliza a chave composta por e-mail e tipo de verificação.

## Identidade visual

A interface utiliza tons de creme, verde-sálvia, verde-musgo, madeira e terracota, com títulos serifados e imagens inspiradas nos filmes do Studio Ghibli. O cardápio está integrado à página inicial, com produtos organizados por categorias. A área administrativa mantém a mesma identidade visual, priorizando a organização dos formulários e registros.

## Como executar o projeto

### Pré-requisitos

- Node.js e npm.
- Banco PostgreSQL local ou hospedado no Neon.
- Conta SMTP configurada, caso sejam utilizadas as funções de verificação por e-mail.

### Instalação

1. Clone o repositório e abra a pasta principal do projeto.
2. Crie um banco PostgreSQL vazio e execute, nesta ordem, `documentação/tables.sql` e `documentação/insert.sql`.
3. Configure o arquivo `backend/.env` com os dados do seu banco. Utilize `backend/.env.example` como referência, quando disponível.

```env
DB_HOST=seu_host
DB_PORT=5432
DB_USER=seu_usuario
DB_PASSWORD=sua_senha
DB_NAME=nome_do_banco
SESSION_SECRET=sua_chave_privada
```

Para habilitar o envio de e-mails, configure também `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` e, se necessário, `SMTP_FROM`, conforme o provedor utilizado.

4. Na pasta principal, onde está o `package.json`, instale as dependências:

```bash
npm install
```

5. Inicie o servidor:

```bash
npm start
```

6. Acesse [http://127.0.0.1:3001](http://127.0.0.1:3001) no navegador. O Live Server é opcional; caso utilizado, mantenha o backend em execução.

**Importante:** não execute os scripts de criação e carga inicial novamente em um banco que já possui cadastros. Para atualizar uma instalação antiga, faça backup e verifique o script `documentação/atualizacao.sql` antes de executá-lo. Nunca publique o `.env`, credenciais ou a pasta `node_modules` no GitHub.

## Pagamentos

O sistema apresenta o fluxo de finalização de pedidos e registro de pagamentos para fins acadêmicos. A versão de referência utiliza pagamentos simulados, sem cobrança bancária real.

## Autoria

**Desenvolvido por:** Yanara Karczetski de Lima
**Turma:** M32
**Disciplina:** Desenvolvimento Web 1  
**Ano:** 2026