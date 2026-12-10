# Números de spam e burla

Lista aberta de números reportados por chamadas de spam, burla ou indesejadas.

- Site: https://lcmadeira.github.io/numeros-spam/
- [Reportar um número](https://lcmadeira.github.io/numeros-spam/reportar.html) (sem conta)
- [Pedir a remoção](https://lcmadeira.github.io/numeros-spam/reportar.html#modo=remover) (sem conta)
- Também por *issue*: [reportar](https://github.com/lcmadeira/numeros-spam/issues/new?template=reportar.yml) · [remover](https://github.com/lcmadeira/numeros-spam/issues/new?template=remover.yml)

Um número na lista significa apenas que alguém o reportou. Os números podem ser falsificados.

## Moderação (dono do repositório)

| Issue | Ação |
|---|---|
| Reporte teu | nada: é aprovado automaticamente |
| Reporte bom de outra pessoa | pôr a etiqueta `aprovado` |
| Reporte mau | pôr a etiqueta `rejeitado` e fechar (ou apagar a issue) |
| Pedido de remoção aceite | pôr a etiqueta `remover-aprovado` |

Os pedidos do formulário anónimo chegam com a etiqueta `anonimo` (nunca são aprovados
sozinhos) e o bot menciona o dono para gerar a notificação.

As Actions atualizam `data/`, publicam o site, respondem e fecham a issue.
Só o dono do repositório consegue despoletá-las.

## Worker do formulário anónimo (`worker/`)

```sh
cd worker
npm test
npx wrangler@4 login
npm run deploy
npx wrangler@4 secret put GITHUB_TOKEN       # token fine-grained: só este repo, Issues leitura/escrita
npx wrangler@4 secret put TURNSTILE_SECRET   # chave secreta do widget Turnstile
```

O endereço do Worker e a chave pública do Turnstile ficam no topo de `site/reportar.js`.
Quando o token do GitHub expirar, o formulário deixa de funcionar: criar outro e repetir o `secret put`.

## Desenvolvimento

```sh
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python -m unittest discover -s tests
python scripts/build.py && python -m http.server -d site
```

`data/numeros.json` é a fonte de verdade; `site/data/` é gerado e não vai para o Git.
`data/removidos.json` guarda o SHA-256 dos números removidos.
