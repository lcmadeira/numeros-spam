// Tema claro/escuro. Carregado no <head> para aplicar a escolha antes de a página aparecer.
(function () {
  const raiz = document.documentElement;
  const sistemaEscuro = matchMedia("(prefers-color-scheme: dark)");

  function guardado() {
    try {
      const t = localStorage.getItem("tema");
      return t === "claro" || t === "escuro" ? t : null;
    } catch {
      return null;
    }
  }

  const escolha = guardado();
  if (escolha) raiz.dataset.tema = escolha;

  function atual() {
    return raiz.dataset.tema || (sistemaEscuro.matches ? "escuro" : "claro");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const botao = document.getElementById("tema");
    function atualizar() {
      const escuro = atual() === "escuro";
      botao.dataset.atual = atual();
      botao.setAttribute("aria-label", escuro ? "Mudar para tema claro" : "Mudar para tema escuro");
      botao.title = botao.getAttribute("aria-label");
    }
    botao.addEventListener("click", () => {
      raiz.dataset.tema = atual() === "escuro" ? "claro" : "escuro";
      try {
        localStorage.setItem("tema", raiz.dataset.tema);
      } catch {
        // Sem armazenamento (modo privado): a escolha vale só nesta visita.
      }
      atualizar();
    });
    sistemaEscuro.addEventListener("change", atualizar);
    atualizar();
  });
})();
