#!/usr/bin/env bash
# 把 sanjin-film 装进本地 agent 的 skills 目录。
#   ./install.sh                 软链接（默认，改一处三个 agent 同时生效）
#   ./install.sh --copy          复制安装
#   ./install.sh --target DIR    只装到指定目录
#   ./install.sh --uninstall     移除软链接
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NAME="sanjin-film"
MODE="link"
TARGETS=""

while [ $# -gt 0 ]; do
  case "$1" in
    --copy) MODE="copy"; shift ;;
    --uninstall) MODE="remove"; shift ;;
    --target)
      [ -n "${2:-}" ] || { echo "--target 需要一个目录"; exit 1; }
      TARGETS="$TARGETS$2
"
      shift 2 ;;
    -h|--help) sed -n '2,6p' "$0"; exit 0 ;;
    *) echo "不认识的参数：$1"; exit 1 ;;
  esac
done

if [ -z "$TARGETS" ]; then
  for base in "$HOME/.claude/skills" "$HOME/.codex/skills" "$HOME/.gemini/skills"; do
    [ -d "$base" ] && TARGETS="$TARGETS$base
"
  done
fi

if [ -z "$TARGETS" ]; then
  echo "没找到任何 agent 的 skills 目录。先建一个，或用 --target 指定。"
  exit 1
fi

printf '%s' "$TARGETS" | while IFS= read -r base; do
  [ -n "$base" ] || continue
  dest="$base/$NAME"

  if [ "$MODE" = "remove" ]; then
    if [ -L "$dest" ]; then rm "$dest"; echo "已移除 $dest"
    elif [ -d "$dest" ]; then echo "跳过 $dest：不是软链接，手动删"
    fi
    continue
  fi

  mkdir -p "$base"
  if [ -L "$dest" ]; then rm "$dest"; fi
  if [ -d "$dest" ]; then
    echo "跳过 $dest：已存在真实目录。备份后删掉再装，或用 --copy 覆盖"
    continue
  fi

  if [ "$MODE" = "copy" ]; then
    mkdir -p "$dest"
    (cd "$ROOT" && tar -cf - --exclude .git --exclude node_modules --exclude .DS_Store .) | (cd "$dest" && tar -xf -)
    echo "已复制 $dest"
  else
    ln -s "$ROOT" "$dest"
    echo "已链接 $dest -> $ROOT"
  fi
done

echo
echo "装完检查：让 agent 说一句「用 sanjin-film 帮我拆这一期」"
