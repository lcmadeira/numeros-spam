"""Aplica uma issue aprovada aos dados. Usado pelas GitHub Actions.

Uso: aplicar.py adicionar|remover FICHEIRO_DA_MENSAGEM
Lê ISSUE_NUMBER e ISSUE_DATE do ambiente, e o texto da issue do ficheiro do evento
(GITHUB_EVENT_PATH). O texto não passa por variáveis do workflow porque essas aparecem
no registo público da execução, e o número removido ficaria visível.
Sai com 0 se aplicou, 2 se a submissão não pode ser aceite.
"""

import json
import os
import sys
from pathlib import Path

import numeros as lista


def ler_corpo():
    evento = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    return evento["issue"]["body"] or ""


def main(accao, ficheiro_mensagem):
    numeros = lista.carregar(lista.FICHEIRO_NUMEROS)
    removidos = lista.carregar(lista.FICHEIRO_REMOVIDOS)
    corpo = ler_corpo()
    try:
        if accao == "adicionar":
            mensagem = lista.adicionar(
                numeros,
                removidos,
                corpo,
                int(os.environ["ISSUE_NUMBER"]),
                os.environ["ISSUE_DATE"][:10],
            )
        elif accao == "remover":
            mensagem = lista.remover(numeros, removidos, corpo)
        else:
            raise SystemExit(f"Ação desconhecida: {accao}")
    except lista.Erro as erro:
        Path(ficheiro_mensagem).write_text(f"Não foi possível aplicar: {erro}\n", encoding="utf-8")
        return 2
    lista.guardar(lista.FICHEIRO_NUMEROS, numeros)
    lista.guardar(lista.FICHEIRO_REMOVIDOS, removidos)
    Path(ficheiro_mensagem).write_text(mensagem + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
