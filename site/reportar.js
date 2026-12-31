// Formulário anónimo: envia para o Worker da Cloudflare, que cria o pedido para revisão.
const API = "https://numeros-spam-api.luiscarlosmadeira.workers.dev/"; // endereço do Worker
const SITEKEY = "0x4AAAAAAGpuMOE0QaG_Gl4x"; // chave pública do Turnstile

const formulario = document.getElementById("formulario");
const estado = document.getElementById("estado");
const botao = document.getElementById("enviar");
let token = "";
let widget;

function mensagem(texto, classe) {
  estado.className = classe ? `caixa ${classe}` : "caixa";
  estado.textContent = texto;
}

function aplicarModo() {
  const remover = formulario.elements.modo.value === "remover";
  document.getElementById("so-reportar").hidden = remover;
  formulario.elements.tipo.required = !remover;
  document.getElementById("titulo").textContent = remover ? "Pedir a remoção" : "Reportar um número";
}

// O número vem no "#" do endereço, que o browser não envia ao servidor.
function lerEndereco() {
  const dados = new URLSearchParams(location.hash.slice(1));
  formulario.elements.modo.value = dados.get("modo") === "remover" ? "remover" : "reportar";
  // Um "+" por codificar chega como espaço: quem liga de outra aplicação pode esquecer o %2B.
  if (dados.get("numero")) formulario.elements.numero.value = dados.get("numero").replace(/^ /, "+");
}

window.iniciarTurnstile = () => {
  widget = window.turnstile.render("#turnstile", {
    sitekey: SITEKEY,
    callback: (t) => (token = t),
    "expired-callback": () => (token = ""),
  });
};

async function enviar(evento) {
  evento.preventDefault();
  if (!token) {
    mensagem("Espera pela verificação anti-robô e carrega outra vez em Enviar.");
    return;
  }
  const { modo, numero, tipo, data } = formulario.elements;
  botao.disabled = true;
  mensagem("A enviar…");
  try {
    const resposta = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modo: modo.value, numero: numero.value, tipo: tipo.value, data: data.value, token }),
    });
    const corpo = await resposta.json();
    if (!resposta.ok) throw new Error(corpo.erro);
    numero.value = "";
    tipo.value = "";
    data.value = "";
    mensagem("Obrigado! O pedido foi enviado e será revisto antes de aparecer no site.", "sucesso");
  } catch (erro) {
    console.error(erro);
    // Um TypeError é falha de rede; os outros trazem a explicação do Worker.
    mensagem(erro instanceof TypeError || !erro.message ? "Não foi possível enviar. Tenta mais tarde." : erro.message, "alerta");
  } finally {
    botao.disabled = false;
    // Cada verificação só serve para um envio.
    token = "";
    window.turnstile?.reset(widget);
  }
}

lerEndereco();
aplicarModo();
formulario.elements.data.max = new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD local
formulario.addEventListener("change", aplicarModo);
formulario.addEventListener("submit", enviar);
// Com a página já aberta, mudar só o "#" não a recarrega.
window.addEventListener("hashchange", () => {
  lerEndereco();
  aplicarModo();
});

const script = document.createElement("script");
script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=iniciarTurnstile";
script.async = true;
script.onerror = () => mensagem("A verificação anti-robô não carregou. Desativa o bloqueador nesta página ou usa o GitHub.", "alerta");
document.head.append(script);
