# Números de spam e burla

Lista aberta de números reportados por chamadas de spam, burla ou indesejadas.

- Site: https://lcmadeira.github.io/numeros-spam/
- [Reportar um número](https://lcmadeira.github.io/numeros-spam/reportar.html) (sem conta)
- [Pedir a remoção](https://lcmadeira.github.io/numeros-spam/reportar.html#modo=remover) (sem conta)
- Também por *issue*: [reportar](https://github.com/lcmadeira/numeros-spam/issues/new?template=reportar.yml) · [remover](https://github.com/lcmadeira/numeros-spam/issues/new?template=remover.yml)

Um número na lista significa apenas que alguém o reportou. Os números podem ser falsificados.

## O que faz o site

- **Verificar um número.** Com o número completo, mostra se está registado, o tipo, quantas vezes
  foi reportado, o país e as datas. Se não estiver, convida a registá-lo.
  Com parte de um número (3 algarismos ou mais), mostra as correspondências com os últimos 3
  algarismos escondidos.
- **Bloquear no telemóvel.** «Descarregar para bloquear» entrega um vCard com um único contacto,
  «SPAM (lista)», que tem todos os números.
- **Estatísticas** por tipo, país e mês. Tema claro/escuro.
- **Como reconhecer uma chamada de burla** e o que fazer: texto fixo no `index.html`, que também dá
  aos motores de pesquisa algo para ler (o resto da página é preenchido por JavaScript).

A página não mostra a lista de números, mas ela é pública: está no vCard, em CSV, em JSON e neste
repositório.

## Usar a lista noutra aplicação

A lista é CC0: pode ser usada sem pedir autorização. O ficheiro para aplicações é
<https://lcmadeira.github.io/numeros-spam/data/numeros.json>, uma lista de objetos:

| Campo | Conteúdo |
|---|---|
| `e164` | número em formato internacional (`+351…`) |
| `formatado` | o mesmo número, com espaços, para mostrar |
| `pais` | código do país (`PT`, `FR`, …) |
| `total` | quantas vezes foi reportado |
| `tipos` | contagem por tipo: `spam`, `burla`, `silenciosa`, `robo`, `outro` |
| `primeiro`, `ultimo` | datas do primeiro e do último reporte (`AAAA-MM-DD`) |

- Basta descarregar uma vez por dia. Substituir a lista toda de cada vez, para que um número
  removido também desapareça.
- Mostrar um aviso em vez de bloquear: os números podem ser falsificados.
- Para um botão «Denunciar», abrir o formulário com o número no `#` (o `+` escreve-se `%2B`):
  `https://lcmadeira.github.io/numeros-spam/reportar.html#numero=%2B351912345678`.
  É a pessoa que escolhe o tipo e envia; o Worker só aceita pedidos vindos do site.

Há também um CSV, <https://lcmadeira.github.io/numeros-spam/data/spam.csv>, com as colunas
`numero`, `pais`, `total`, uma contagem por tipo (`spam`, `burla`, `silenciosa`, `robo`, `outro`),
`primeiro` e `ultimo`.

No [CallShield](https://github.com/SysAdminDoc/CallShield) (Android), o endereço do CSV pode ser
acrescentado como lista externa (*external blocklist*). Assim os números ficam **bloqueados**, em vez
de só assinalados. A compatibilidade foi vista no código da aplicação, não testada num telemóvel.
As denúncias feitas no CallShield não chegam a esta lista.

## Como funciona

```
formulário do site ──> Worker da Cloudflare ──> issue (etiqueta "anonimo") ──┐
formulário do GitHub ─────────────────────────> issue (etiqueta "reporte") ──┤
                                                                             v
                          aprovação por etiqueta ──> Action altera data/ ──> publica no GitHub Pages
```

Não há base de dados: `data/numeros.json` é a fonte de verdade.

## Moderação (dono do repositório)

O dono é o único que consegue aprovar ou remover.

| O que chega | O que fazer |
|---|---|
| Reporte teu, feito no formulário do GitHub | nada: é aprovado automaticamente |
| Reporte de outra pessoa (GitHub ou anónimo) | `aprovado` para aceitar; fechar a issue para recusar |
| Pedido de remoção | `remover-aprovado` para aceitar; fechar a issue para recusar |

Um reporte teu feito no formulário **do site** conta como anónimo e espera por aprovação.

Depois de aprovar, a Action atualiza `data/`, publica o site, responde e fecha a issue. Demora um a
dois minutos. Se o reporte não puder ser aceite (número inválido ou bloqueado), a Action explica na
issue e tira a etiqueta; corrige o texto e volta a pô-la.

### Etiquetas

| Etiqueta | Significado |
|---|---|
| `reporte` | reporte feito no formulário do GitHub |
| `anonimo` | enviado pelo formulário do site |
| `remocao` | pedido de remoção |
| `aprovado` | **ação:** entra na lista |
| `remover-aprovado` | **ação:** sai da lista e fica bloqueado |
| `rejeitado` | só para organização; não despoleta nada |

### Remoções

Um número removido sai da lista e fica bloqueado, mesmo que não estivesse nela.
`data/removidos.json` guarda só o SHA-256 de cada um. Para desbloquear, calcular o do número e
apagar essa linha:

```sh
python3 -c 'import hashlib; print(hashlib.sha256(b"+351XXXXXXXXX").hexdigest())'
```

O número continua no texto da issue até ela ser apagada (*Delete issue*), e no histórico do Git se
chegou a estar na lista. O texto das issues não é escrito no registo das Actions.

## Ficheiros

| Caminho | Para quê |
|---|---|
| `site/index.html`, `app.js` | página principal: pesquisa e estatísticas |
| `site/reportar.html`, `reportar.js` | formulário anónimo; no topo do `.js` estão o endereço do Worker e a chave pública do Turnstile |
| `site/privacidade.html` | privacidade. As estatísticas (Cloudflare Web Analytics) estão só aqui e no `index.html`: o URL do `reportar.html` leva o número |
| `site/style.css`, `tema.js` | aspeto e tema. Ao alterar CSS ou JS, subir o `?v=` em **todos** os HTML que o incluem, para evitar cache antiga |
| `site/partilha.png` | imagem mostrada ao partilhar o link; fonte em `design/partilha.svg` |
| `data/numeros.json`, `removidos.json` | dados; alterados pelas Actions |
| `scripts/numeros.py` | ler issues, validar números, somar reportes, remover |
| `scripts/aplicar.py`, `aplicar-issue.sh` | usados pelas Actions para aplicar uma issue aprovada |
| `scripts/build.py` | gera `site/data/` (JSON, CSV, vCard, estatísticas), que não vai para o Git |
| `worker/` | Worker da Cloudflare que recebe o formulário anónimo |
| `.github/dependabot.yml` | atualizações semanais das GitHub Actions |
| `LICENSE`, `data/LICENSE` | licenças do código e da lista |

| Action | Quando corre |
|---|---|
| `aprovar.yml` | etiqueta `aprovado`, ou reporte aberto pelo dono |
| `remover.yml` | etiqueta `remover-aprovado` |
| `notificar.yml` | issue `anonimo` nova: menciona o dono, para gerar a notificação |
| `pages.yml` | push para `main` ou depois de uma aprovação: testa, gera e publica |
| `testes.yml` | pull requests |

## Pesquisa, estatísticas e portfólio

- O sitemap e o `robots.txt` do domínio vivem no repositório
  [`lcmadeira.github.io`](https://github.com/lcmadeira/lcmadeira.github.io): este projeto não tem os seus.
  Uma página nova para indexar tem de ser acrescentada lá.
- `index.html` e `privacidade.html` têm `canonical` e o Cloudflare Web Analytics (sem cookies); as
  visitas aparecem no painel de `lcmadeira.github.io`, no caminho `/numeros-spam/`.
- O portfólio tem um cartão deste projeto com uma captura da página principal: se o topo da página
  mudar muito, refazer a captura (instruções em `docs/manutencao.md` desse repositório).

## Segurança

Cada página tem uma `Content-Security-Policy` numa meta tag: um recurso externo novo (script, API,
`iframe`) tem de ser acrescentado lá, senão o browser bloqueia-o. Não há scripts nem `style="…"`
dentro do HTML.

| Página | O que pode carregar além do próprio site |
|---|---|
| `index.html`, `privacidade.html` | Cloudflare Web Analytics |
| `reportar.html` | Cloudflare Turnstile e o Worker do formulário |

As GitHub Actions estão fixadas por SHA e o Dependabot propõe as atualizações. A regra «Proteger
main» (*Settings → Rules*) impede apagar o ramo e o push forçado; não exige pull request, porque as
Actions fazem push direto dos dados.

Depois de mexer na CSP, abrir as três páginas publicadas com a consola do browser aberta e confirmar
que o widget do Turnstile aparece no formulário.

## Licença

O código é MIT (`LICENSE`). A lista de números (`data/`, e o que o site gera a partir dela) é
CC0 1.0, domínio público (`data/LICENSE`).

## Desenvolvimento

As Actions fazem commits na `main`: fazer `git pull` antes de editar. Alterações ao código vão por
ramo e pull request (corre `testes.yml`, que inclui o `shellcheck`); o merge na `main` publica o site.

```sh
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python -m unittest discover -s tests
node --test worker/test/*.test.js
python scripts/build.py && python -m http.server -d site
```

## Worker do formulário anónimo

Publicado em `https://numeros-spam-api.luiscarlosmadeira.workers.dev/`. Só aceita pedidos vindos do
site, confirma o Turnstile, limita a 5 envios por minuto e por IP, e não aceita texto livre.
Nunca usa a etiqueta `reporte`: como a issue é criada com o token do dono, seria aprovada sozinha.

O token do GitHub foi criado **sem data de expiração**. Só dá acesso às issues deste repositório; se
houver suspeita de fuga, apagá-lo no GitHub, criar outro e repetir o `secret put GITHUB_TOKEN`.

```sh
cd worker
npm test
npx wrangler@4 login
npm run deploy                               # após alterar o Worker; as Actions não o publicam
npx wrangler@4 secret put GITHUB_TOKEN       # token fine-grained: só este repo, Issues leitura/escrita
npx wrangler@4 secret put TURNSTILE_SECRET   # chave secreta do widget Turnstile
```

Para testar em local, usar `npx wrangler@4 dev` com um ficheiro `.dev.vars` e as
[chaves de teste do Turnstile](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

## Problemas

| Sintoma | Causa provável e solução |
|---|---|
| Formulário anónimo diz «Não foi possível registar o pedido» | token do GitHub apagado ou inválido: criar outro e repetir `secret put GITHUB_TOKEN` |
| Formulário diz «ainda não está disponível» | falta um dos segredos no Worker |
| Aprovado mas não aparece no site | ver a execução de «Publicar site»; relançar com `gh workflow run pages.yml` |
| Alteração ao site não se vê | cache do browser: Ctrl+Shift+R |
