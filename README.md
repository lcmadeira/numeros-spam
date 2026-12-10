# Números de spam e burla

Lista aberta de números reportados por chamadas de spam, burla ou indesejadas.

- Site: https://lcmadeira.github.io/numeros-spam/
- [Reportar um número](https://github.com/lcmadeira/numeros-spam/issues/new?template=reportar.yml)
- [Pedir a remoção](https://github.com/lcmadeira/numeros-spam/issues/new?template=remover.yml)

Um número na lista significa apenas que alguém o reportou. Os números podem ser falsificados.

## Moderação (dono do repositório)

| Issue | Ação |
|---|---|
| Reporte teu | nada: é aprovado automaticamente |
| Reporte bom de outra pessoa | pôr a etiqueta `aprovado` |
| Reporte mau | pôr a etiqueta `rejeitado` e fechar (ou apagar a issue) |
| Pedido de remoção aceite | pôr a etiqueta `remover-aprovado` |

As Actions atualizam `data/`, publicam o site, respondem e fecham a issue.
Só o dono do repositório consegue despoletá-las.

## Desenvolvimento

```sh
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python -m unittest discover -s tests
python scripts/build.py && python -m http.server -d site
```

`data/numeros.json` é a fonte de verdade; `site/data/` é gerado e não vai para o Git.
`data/removidos.json` guarda o SHA-256 dos números removidos.
