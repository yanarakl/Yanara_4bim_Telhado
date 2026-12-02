// Funções comuns às páginas administrativas.
async function requisicao(url, opcoes = {}) {
    const resposta = await fetch(url, { ...opcoes, credentials: 'include' });
    if (!resposta.ok) {
        const dados = await resposta.json().catch(() => ({}));
        throw new Error(dados.mensagem || 'Erro na operação.');
    }
    return resposta;
}
function escapar(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function normalizar(valor) {
    return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function botaoRegistro(texto, acao) {
    const botao = document.createElement('button');
    botao.type = 'button'; botao.textContent = texto;
    botao.addEventListener('click', acao);
    return botao;
}
async function verificarAcessoAdmin() {
    try {
        const r = await fetch((location.port==='5500' ? location.protocol+'//'+location.hostname+':3001' : location.origin)+'/auth/sessao', {credentials:'include'});
        const d = await r.json();
        if (!d.autenticado || d.usuario?.perfil !== 'funcionario') location.replace('/frontend/cliente/login/login.html');
    } catch (e) { console.error(e); }
}
verificarAcessoAdmin();
async function sairAdmin(){try{await requisicao((location.port==='5500' ? location.protocol+'//'+location.hostname+':3001' : location.origin)+'/auth/logout',{method:'POST'});location.href='/frontend/cliente/login/login.html';}catch(e){alert(e.message);}}
