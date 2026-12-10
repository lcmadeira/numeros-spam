#!/usr/bin/env bash
# Aplica uma issue aprovada, faz commit e push, e responde na issue.
# Uso: aplicar-issue.sh adicionar|remover
set -euo pipefail

accao=$1
mensagem=$(mktemp)

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# Várias aprovações seguidas podem correr em paralelo: se o push falhar,
# volta a partir da main atualizada e aplica outra vez.
for tentativa in 1 2 3 4 5 6; do
  git fetch --quiet origin main
  git reset --quiet --hard origin/main

  estado=0
  python3 scripts/aplicar.py "$accao" "$mensagem" || estado=$?
  if [ "$estado" -eq 2 ]; then
    gh issue comment "$ISSUE_NUMBER" --body-file "$mensagem"
    gh issue edit "$ISSUE_NUMBER" --remove-label "$ETIQUETA"
    exit 0
  elif [ "$estado" -ne 0 ]; then
    exit "$estado"
  fi

  git add data
  if git diff --cached --quiet; then
    break
  fi
  git commit --quiet -m "dados: $accao (issue #$ISSUE_NUMBER)"
  if git push --quiet origin HEAD:main; then
    break
  fi
  if [ "$tentativa" -eq 6 ]; then
    echo "Não consegui fazer push ao fim de $tentativa tentativas." >&2
    exit 1
  fi
  sleep $((tentativa * 3))
done

# Um push feito com o GITHUB_TOKEN não dispara outros workflows.
gh workflow run pages.yml --ref main
gh issue comment "$ISSUE_NUMBER" --body-file "$mensagem"
gh issue close "$ISSUE_NUMBER"
