#!/bin/sh
set -eu

project=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PATH="${PATH:-}:/opt/homebrew/bin:/usr/local/bin"
export PATH

if ! command -v node >/dev/null 2>&1 ||
    ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)'; then
    printf '%s\n' "Node.js 24 이상을 설치한 뒤 다시 실행해 주세요." >&2
    exit 1
fi

if ! xcode-select -p >/dev/null 2>&1; then
    printf '%s\n' "터미널에서 xcode-select --install을 실행하고 설치를 마친 뒤 다시 실행해 주세요." >&2
    exit 1
fi

if command -v codex >/dev/null 2>&1; then
    codex_cli=$(command -v codex)
else
    codex_cli="/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex"
    if [ ! -x "$codex_cli" ]; then
        printf '%s\n' "ChatGPT 데스크톱 앱을 /Applications에 설치하거나 Codex CLI를 설치해 주세요." >&2
        exit 1
    fi
fi

"$project/macos/build.sh"
"$codex_cli" plugin marketplace add "$project"
"$codex_cli" plugin add chiikawa-buddy@chikawa-local
open "$project/dist/Buddy Card.app"
printf '%s\n' "Codex 설정 → Hooks에서 chiikawa-buddy@chikawa-local 훅을 검토하고 신뢰해 주세요."
