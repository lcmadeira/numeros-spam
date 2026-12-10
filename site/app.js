const REPO = "lcmadeira/numeros-spam";
const TIPOS = {
  spam: "spam / telemarketing",
  burla: "burla / phishing",
  silenciosa: "chamada silenciosa ou toque curto",
  robo: "chamada automática",
  outro: "outro",
};

// O que a pessoa escreve -> formato E.164. Sem indicativo assume Portugal.
function normalizar(texto) {
  let n = texto.replace(/[^\d+]/g, "");
  if (n.startsWith("00")) n = "+" + n.slice(2);
  if (n.startsWith("+")) return n;
  if (n.startsWith("351") && n.length === 12) return "+" + n;
  return "+351" + n;
}

function nomePais(codigo) {
  if (!/^[A-Z]{2}$/.test(codigo)) return "Internacional";
  return new Intl.DisplayNames(["pt-PT"], { type: "region" }).of(codigo);
}

function dataPt(iso) {
  return iso.split("-").reverse().join("-");
}

function vezes(n) {
  return n === 1 ? "1 vez" : `${n} vezes`;
}

function descreverTipos(tipos) {
  return Object.entries(tipos)
    .sort((a, b) => b[1] - a[1])
    .map(([t, n]) => `${TIPOS[t] || t} (${n})`)
    .join(", ");
}

function elemento(etiqueta, texto, classe) {
  const e = document.createElement(etiqueta);
  if (texto !== undefined) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

function ligacaoIssue(formulario, numero) {
  const url = new URL(`https://github.com/${REPO}/issues/new`);
  url.searchParams.set("template", formulario);
  if (numero) url.searchParams.set("numero", numero);
  return url.href;
}

// Decide o que mostrar: número exato, correspondências parciais ou nada.
function procurar(numeros, texto) {
  let q = texto.replace(/[^\d+]/g, "");
  if (q.startsWith("00")) q = "+" + q.slice(2);
  const digitos = q.replace(/\D/g, "").length;
  if (digitos < 3) return { tipo: "curto" };

  const e164 = normalizar(texto);
  const achado = numeros.find((n) => n.e164 === e164);
  if (achado) return { tipo: "exato", achado };

  const parciais = numeros.filter((n) => n.e164.includes(q));
  if (parciais.length) return { tipo: "parcial", parciais, q };

  // Só se oferece reportar quando o que foi escrito tem tamanho de número completo.
  const minimo = q.startsWith("+351") ? 12 : q.startsWith("+") ? 10 : 9;
  return digitos >= minimo ? { tipo: "ausente", e164 } : { tipo: "incompleto", q };
}

function mostrarResultado(numeros, texto) {
  const alvo = document.getElementById("resultado");
  const r = procurar(numeros, texto);
  alvo.replaceChildren();
  alvo.className = r.tipo === "exato" || r.tipo === "parcial" ? "caixa alerta" : "caixa";

  if (r.tipo === "curto") {
    alvo.append(elemento("p", "Escreve pelo menos 3 algarismos."));
  } else if (r.tipo === "exato") {
    const n = r.achado;
    alvo.append(
      elemento("strong", `${n.e164} foi reportado ${vezes(n.total)}`),
      elemento("p", `Como: ${descreverTipos(n.tipos)}.`),
      elemento("p", `${nomePais(n.pais)} · primeiro reporte ${dataPt(n.primeiro)}, último ${dataPt(n.ultimo)}.`),
    );
  } else if (r.tipo === "parcial") {
    const total = r.parciais.length;
    alvo.append(elemento("strong", total === 1 ? `1 número contém ${r.q}` : `${total} números contêm ${r.q}`));
    for (const n of r.parciais.slice(0, 20)) {
      alvo.append(elemento("p", `${n.e164} · ${nomePais(n.pais)} · ${descreverTipos(n.tipos)}`));
    }
    if (total > 20) alvo.append(elemento("p", "Escreve mais algarismos para veres os restantes.", "nota"));
  } else if (r.tipo === "incompleto") {
    alvo.append(
      elemento("strong", `Nenhum número na lista contém ${r.q}`),
      elemento("p", "Escreve o número completo para o poderes reportar."),
    );
  } else {
    const p = elemento("p");
    const a = elemento("a", "Reportar este número");
    a.href = ligacaoIssue("reportar.yml", r.e164);
    a.target = "_blank";
    a.rel = "noopener";
    p.append(a);
    alvo.append(
      elemento("strong", `${r.e164} não está na lista`),
      elemento("p", "Isso não garante que seja seguro."),
      p,
    );
  }
}

function barras(id, entradas) {
  const alvo = document.getElementById(id);
  if (!entradas.length) {
    alvo.append(elemento("p", "Ainda sem dados.", "nota"));
    return;
  }
  const maximo = Math.max(...entradas.map(([, n]) => n));
  for (const [nome, n] of entradas) {
    const linha = elemento("div", undefined, "barra");
    const fundo = elemento("span", undefined, "fundo");
    const cheio = elemento("span", undefined, "cheio");
    cheio.style.width = `${(n / maximo) * 100}%`;
    fundo.append(cheio);
    linha.append(elemento("span", nome), fundo, elemento("span", String(n)));
    alvo.append(linha);
  }
}

function mostrarUltimos(numeros) {
  const corpo = document.getElementById("ultimos");
  const recentes = [...numeros].sort((a, b) => b.ultimo.localeCompare(a.ultimo)).slice(0, 20);
  if (!recentes.length) {
    const celula = elemento("td", "Ainda não há números na lista.");
    celula.colSpan = 4;
    const linha = elemento("tr");
    linha.append(celula);
    corpo.append(linha);
  }
  for (const n of recentes) {
    const linha = elemento("tr");
    linha.append(
      elemento("td", n.e164),
      elemento("td", nomePais(n.pais)),
      elemento("td", descreverTipos(n.tipos)),
      elemento("td", dataPt(n.ultimo)),
    );
    corpo.append(linha);
  }
}

function mostrarEstatisticas(s) {
  const ordenar = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  document.getElementById("totais").textContent =
    `Números na lista: ${s.numeros} · Reportes: ${s.reportes}`;
  barras("por-tipo", ordenar(s.tipos).map(([t, n]) => [TIPOS[t] || t, n]));
  barras("por-pais", ordenar(s.paises).slice(0, 10).map(([p, n]) => [nomePais(p), n]));
  barras("por-mes", Object.entries(s.meses).slice(-12).map(([m, n]) => [m.split("-").reverse().join("-"), n]));
}

async function ler(ficheiro) {
  const resposta = await fetch(ficheiro, { cache: "no-cache" });
  if (!resposta.ok) throw new Error(`${ficheiro}: ${resposta.status}`);
  return resposta.json();
}

async function iniciar() {
  document.getElementById("reportar").href = ligacaoIssue("reportar.yml");
  document.getElementById("remover").href = ligacaoIssue("remover.yml");

  const formulario = document.getElementById("pesquisa");
  const campo = document.getElementById("numero");
  try {
    const [numeros, stats] = await Promise.all([ler("data/numeros.json"), ler("data/stats.json")]);
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      mostrarResultado(numeros, campo.value);
    });
    mostrarUltimos(numeros);
    mostrarEstatisticas(stats);
  } catch (erro) {
    console.error(erro);
    formulario.addEventListener("submit", (evento) => evento.preventDefault());
    const alvo = document.getElementById("resultado");
    alvo.className = "caixa alerta";
    alvo.textContent = "Não foi possível carregar a lista. Tenta recarregar a página.";
  }
}

iniciar();
