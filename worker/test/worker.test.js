import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import worker, { montarIssue, validar } from "../src/index.js";

const ORIGEM = "https://lcmadeira.github.io";
const fetchOriginal = globalThis.fetch;
let chamadas = [];

function simular({ humano = true, github = 201 } = {}) {
  chamadas = [];
  globalThis.fetch = async (url, opcoes) => {
    chamadas.push({ url: String(url), opcoes });
    if (String(url).includes("siteverify")) return Response.json({ success: humano });
    return new Response("{}", { status: github });
  };
}
afterEach(() => (globalThis.fetch = fetchOriginal));

const ambiente = (extra = {}) => ({
  REPO: "lcmadeira/numeros-spam",
  ORIGEM,
  GITHUB_TOKEN: "token-de-teste",
  TURNSTILE_SECRET: "segredo-de-teste",
  LIMITE: { limit: async () => ({ success: true }) },
  ...extra,
});

const valido = { modo: "reportar", numero: "+351 912 345 678", tipo: "burla", data: "2026-12-01", token: "x" };

function pedir(corpo = valido, { origem = ORIGEM, metodo = "POST", env = ambiente() } = {}) {
  const opcoes = { method: metodo, headers: { Origin: origem } };
  if (metodo === "POST") opcoes.body = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
  return worker.fetch(new Request("https://api.exemplo/", opcoes), env);
}

const issueCriada = () => JSON.parse(chamadas.find((c) => c.url.includes("api.github.com")).opcoes.body);
const criouIssue = () => chamadas.some((c) => c.url.includes("api.github.com"));

describe("worker", () => {
  it("cria a issue de um reporte válido", async () => {
    simular();
    const r = await pedir();
    assert.equal(r.status, 201);
    assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGEM);
    const issue = issueCriada();
    assert.deepEqual(issue.labels, ["anonimo"]);
    assert.match(issue.body, /### Número de telefone\n\n\+351 912 345 678\n/);
    assert.match(issue.body, /### Tipo de chamada\n\nBurla \/ phishing\n/);
    assert.match(issue.body, /### Data da chamada\n\n2026-12-01\n/);
  });

  it("cria um pedido de remoção", async () => {
    simular();
    const r = await pedir({ modo: "remover", numero: "912345678", token: "x" });
    assert.equal(r.status, 201);
    assert.deepEqual(issueCriada().labels, ["anonimo", "remocao"]);
  });

  it("nunca usa a etiqueta que aprova automaticamente", () => {
    for (const modo of ["reportar", "remover"]) {
      const { labels } = montarIssue({ modo, numero: "912345678", tipo: "spam", data: "" });
      assert.ok(!labels.includes("reporte") && !labels.includes("aprovado"));
    }
  });

  it("ignora texto livre enviado por fora do formulário", async () => {
    simular();
    await pedir({ ...valido, notas: "@alguem insulto", titulo: "outro", labels: ["reporte"] });
    const issue = issueCriada();
    assert.equal(issue.title, "Reporte anónimo");
    assert.ok(!JSON.stringify(issue).includes("insulto"));
    assert.deepEqual(issue.labels, ["anonimo"]);
  });

  it("recusa outra origem", async () => {
    simular();
    assert.equal((await pedir(valido, { origem: "https://outro.exemplo" })).status, 403);
    assert.ok(!criouIssue());
  });

  it("responde ao preflight e recusa GET", async () => {
    assert.equal((await pedir(null, { metodo: "OPTIONS" })).status, 204);
    assert.equal((await pedir(null, { metodo: "GET" })).status, 405);
  });

  it("recusa quando o Turnstile falha ou falta o token", async () => {
    simular({ humano: false });
    assert.equal((await pedir()).status, 403);
    assert.ok(!criouIssue());
    simular();
    assert.equal((await pedir({ ...valido, token: "" })).status, 403);
    assert.ok(!criouIssue());
  });

  it("recusa dados inválidos", async () => {
    simular();
    const maus = [
      { ...valido, numero: "123" },
      { ...valido, numero: "912345678\n### Tipo de chamada" },
      { ...valido, numero: 912345678 },
      { ...valido, tipo: "constructor" },
      { ...valido, data: "2026-02-31" },
      { ...valido, data: "ontem" },
      { ...valido, modo: "apagar" },
      "isto não é json",
      "null",
    ];
    for (const corpo of maus) assert.equal((await pedir(corpo)).status, 400, JSON.stringify(corpo));
    assert.ok(!criouIssue());
  });

  it("limita os envios", async () => {
    simular();
    const env = ambiente({ LIMITE: { limit: async () => ({ success: false }) } });
    assert.equal((await pedir(valido, { env })).status, 429);
    assert.ok(!criouIssue());
  });

  it("recusa pedidos enormes", async () => {
    simular();
    assert.equal((await pedir({ ...valido, lixo: "a".repeat(5000) })).status, 413);
  });

  it("sem segredos não faz nada", async () => {
    simular();
    assert.equal((await pedir(valido, { env: ambiente({ GITHUB_TOKEN: "" }) })).status, 503);
    assert.equal(chamadas.length, 0);
  });

  it("não expõe o erro do GitHub", async () => {
    simular({ github: 401 });
    const r = await pedir();
    assert.equal(r.status, 502);
    assert.ok(!(await r.text()).includes("401"));
  });

  it("aceita um reporte sem data", () => {
    const pedido = validar({ ...valido, data: "" });
    assert.match(montarIssue(pedido).body, /### Data da chamada\n\n_No response_/);
  });
});
