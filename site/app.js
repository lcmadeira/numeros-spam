const REPO = "lcmadeira/numeros-spam";
const VISIVEIS = 5; // linhas à vista com a lista recolhida (igual no style.css)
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

// Emoji da bandeira a partir do código do país ("PT" -> 🇵🇹).
function bandeira(codigo) {
  if (!/^[A-Z]{2}$/.test(codigo)) return "🌐";
  return String.fromCodePoint(...[...codigo].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

function pais(codigo) {
  return `${bandeira(codigo)} ${nomePais(codigo)}`;
}

function legivel(n) {
  return n.formatado || n.e164;
}

function dataPt(iso) {
  return iso.split("-").reverse().join("-");
}

function vezes(n) {
  return n === 1 ? "1 vez" : `${n} vezes`;
}

function elemento(etiqueta, texto, classe) {
  const e = document.createElement(etiqueta);
  if (texto !== undefined) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

function etiquetas(tipos) {
  const grupo = elemento("span", undefined, "etiquetas");
  for (const [t, n] of Object.entries(tipos).sort((a, b) => b[1] - a[1])) {
    const texto = n > 1 ? `${TIPOS[t] || t} · ${n}` : TIPOS[t] || t;
    grupo.append(elemento("span", texto, `etiqueta t-${t}`));
  }
  return grupo;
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
    const tipos = elemento("p");
    tipos.append(etiquetas(n.tipos));
    alvo.append(
      elemento("strong", `⚠️ ${legivel(n)} foi reportado ${vezes(n.total)}`),
      tipos,
      elemento("p", `${pais(n.pais)} · primeiro reporte ${dataPt(n.primeiro)}, último ${dataPt(n.ultimo)}.`),
    );
  } else if (r.tipo === "parcial") {
    const total = r.parciais.length;
    alvo.append(elemento("strong", total === 1 ? `1 número contém ${r.q}` : `${total} números contêm ${r.q}`));
    for (const n of r.parciais.slice(0, 20)) {
      const linha = elemento("div", undefined, "achado");
      linha.append(
        elemento("span", `${bandeira(n.pais)} ${legivel(n)}`, "numero"),
        etiquetas(n.tipos),
      );
      alvo.append(linha);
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
  for (const [nome, n, classe] of entradas) {
    const linha = elemento("div", undefined, classe ? `barra ${classe}` : "barra");
    const fundo = elemento("span", undefined, "fundo");
    const cheio = elemento("span", undefined, "cheio");
    cheio.style.width = `${(n / maximo) * 100}%`;
    fundo.append(cheio);
    linha.append(elemento("span", nome), fundo, elemento("span", String(n)));
    alvo.append(linha);
  }
}

function celula(rotulo, conteudo, classe) {
  const td = elemento("td", undefined, classe);
  td.dataset.rotulo = rotulo;
  td.append(conteudo);
  return td;
}

function mostrarUltimos(numeros) {
  const corpo = document.getElementById("ultimos");
  const recentes = [...numeros].sort((a, b) => b.ultimo.localeCompare(a.ultimo));
  prepararExpandir(recentes.length);
  if (!recentes.length) {
    const vazia = elemento("td", "Ainda não há números na lista.");
    vazia.colSpan = 4;
    const linha = elemento("tr");
    linha.append(vazia);
    corpo.append(linha);
  }
  for (const n of recentes) {
    const linha = elemento("tr");
    linha.append(
      celula("Número", legivel(n), "numero"),
      celula("País", pais(n.pais)),
      celula("Reportado como", etiquetas(n.tipos)),
      celula("Último", dataPt(n.ultimo)),
    );
    corpo.append(linha);
  }
}

function prepararExpandir(total) {
  if (total <= VISIVEIS) return;
  const tabela = document.getElementById("lista");
  const botao = document.getElementById("expandir");
  const atualizar = () => {
    const recolhida = tabela.classList.contains("recolhida");
    botao.textContent = recolhida ? `Mostrar todos (${total}) ▾` : "Mostrar menos ▴";
    botao.setAttribute("aria-expanded", String(!recolhida));
  };
  botao.addEventListener("click", () => {
    tabela.classList.toggle("recolhida");
    atualizar();
    // Ao recolher, não deixar a pessoa perdida a meio da página.
    if (tabela.classList.contains("recolhida")) tabela.closest("section").scrollIntoView({ block: "nearest" });
  });
  botao.hidden = false;
  atualizar();
}

function resumo(chave, valor, singular, plural) {
  document.getElementById(`total-${chave}`).textContent = valor;
  document.getElementById(`rotulo-${chave}`).textContent = valor === 1 ? singular : plural;
}

function mostrarEstatisticas(s) {
  const ordenar = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  resumo("numeros", s.numeros, "número na lista", "números na lista");
  resumo("reportes", s.reportes, "reporte", "reportes");
  resumo("paises", Object.keys(s.paises).length, "país", "países");
  barras("por-tipo", ordenar(s.tipos).map(([t, n]) => [TIPOS[t] || t, n, `t-${t}`]));
  barras("por-pais", ordenar(s.paises).slice(0, 10).map(([p, n]) => [pais(p), n]));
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
