// Recebe o formulário anónimo do site e cria uma issue no GitHub para o dono rever.
//
// Variáveis (wrangler.jsonc): REPO, ORIGEM, LIMITE (rate limiting).
// Segredos (wrangler secret put): GITHUB_TOKEN, TURNSTILE_SECRET.

// Chave enviada pelo site -> texto que o scripts/numeros.py reconhece.
export const TIPOS = {
  spam: "Spam / telemarketing",
  burla: "Burla / phishing",
  silenciosa: "Chamada silenciosa ou toque curto",
  robo: "Chamada automática (robô)",
  outro: "Outro",
};

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TAMANHO_MAXIMO = 4096;

export class Erro extends Error {
  constructor(estado, mensagem) {
    super(mensagem);
    this.estado = estado;
  }
}

// Só passam valores de formato fixo: nada de texto livre chega ao GitHub.
export function validar(dados, hoje = new Date()) {
  const modo = dados?.modo;
  if (modo !== "reportar" && modo !== "remover") throw new Erro(400, "Pedido inválido.");

  const numero = typeof dados.numero === "string" ? dados.numero.trim() : "";
  const digitos = numero.replace(/\D/g, "").length;
  if (!/^\+?[0-9 ().-]{6,30}$/.test(numero) || digitos < 9 || digitos > 15) {
    throw new Erro(400, "Número inválido. Escreve-o completo; se for estrangeiro, com o indicativo (+44 …).");
  }
  if (modo === "remover") return { modo, numero };

  if (!Object.hasOwn(TIPOS, dados.tipo)) throw new Erro(400, "Escolhe o tipo de chamada.");

  const data = typeof dados.data === "string" ? dados.data : "";
  if (data) {
    // Um dia de folga por causa dos fusos horários.
    const limite = new Date(hoje.getTime() + 86_400_000).toISOString().slice(0, 10);
    const real = /^\d{4}-\d{2}-\d{2}$/.test(data)
      && !Number.isNaN(Date.parse(data))
      && new Date(data).toISOString().startsWith(data);
    if (!real || data < "2000-01-01" || data > limite) throw new Erro(400, "Data inválida.");
  }
  return { modo, numero, tipo: dados.tipo, data };
}

// A etiqueta "reporte" NUNCA pode entrar aqui: a issue é criada com o token do dono
// e o aprovar.yml publica automaticamente as issues "reporte" do dono.
export function montarIssue(pedido) {
  const campo = (titulo, valor) => `### ${titulo}\n\n${valor || "_No response_"}\n`;
  if (pedido.modo === "remover") {
    return {
      title: "Pedido de remoção anónimo",
      labels: ["anonimo", "remocao"],
      body: campo("Número de telefone", pedido.numero),
    };
  }
  return {
    title: "Reporte anónimo",
    labels: ["anonimo"],
    body: [
      campo("Número de telefone", pedido.numero),
      campo("Tipo de chamada", TIPOS[pedido.tipo]),
      campo("Data da chamada", pedido.data),
    ].join("\n"),
  };
}

async function confirmarHumano(token, ip, segredo) {
  if (typeof token !== "string" || !token || token.length > 2048) {
    throw new Erro(403, "Falta a verificação anti-robô. Recarrega a página e tenta de novo.");
  }
  const resposta = await fetch(SITEVERIFY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: segredo, response: token, remoteip: ip }),
  });
  const resultado = await resposta.json();
  if (!resultado.success) {
    throw new Erro(403, "A verificação anti-robô falhou. Tenta de novo.");
  }
}

async function criarIssue(issue, env) {
  const resposta = await fetch(`https://api.github.com/repos/${env.REPO}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "numeros-spam-worker",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(issue),
  });
  if (!resposta.ok) {
    // Só o código: a resposta do GitHub não vai para quem enviou o formulário.
    console.error(`GitHub respondeu ${resposta.status}`);
    throw new Erro(502, "Não foi possível registar o pedido. Tenta mais tarde.");
  }
}

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ORIGEM,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    };
    const responder = (estado, corpo) => Response.json(corpo, { status: estado, headers: cors });

    if (request.headers.get("Origin") !== env.ORIGEM) return responder(403, { erro: "Origem não permitida." });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return responder(405, { erro: "Método não permitido." });

    try {
      if (!env.GITHUB_TOKEN || !env.TURNSTILE_SECRET) {
        console.error("Faltam segredos no Worker.");
        throw new Erro(503, "O formulário ainda não está disponível.");
      }
      const ip = request.headers.get("CF-Connecting-IP") ?? "desconhecido";
      const { success } = await env.LIMITE.limit({ key: ip });
      if (!success) throw new Erro(429, "Demasiados envios. Espera um minuto.");

      const texto = await request.text();
      if (texto.length > TAMANHO_MAXIMO) throw new Erro(413, "Pedido demasiado grande.");
      let dados;
      try {
        dados = JSON.parse(texto);
      } catch {
        throw new Erro(400, "Pedido inválido.");
      }

      const pedido = validar(dados);
      await confirmarHumano(dados.token, ip, env.TURNSTILE_SECRET);
      await criarIssue(montarIssue(pedido), env);
      return responder(201, { ok: true });
    } catch (erro) {
      if (erro instanceof Erro) return responder(erro.estado, { erro: erro.message });
      console.error(erro);
      return responder(500, { erro: "Algo correu mal. Tenta mais tarde." });
    }
  },
};
