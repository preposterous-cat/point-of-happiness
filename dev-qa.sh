#!/usr/bin/env bash
set -euo pipefail

TASK="${1:-}"
if [[ -z "$TASK" ]]; then
  echo 'Usage: ./dev-qa.sh "Deskripsi tugas"' >&2
  exit 2
fi

opencode run "Baca STATUS.md dulu sebagai konteks singkat. Tugas: $TASK. Jangan jalankan test atau buat unit test, cukup implementasikan kodenya lalu berhenti."

# Pre-flight: prefer project scripts; this repository currently has lint only.
if node -e 'const s=require("./package.json").scripts||{}; process.exit(s.typecheck?0:1)' 2>/dev/null; then
  npm run typecheck
elif node -e 'const s=require("./package.json").scripts||{}; process.exit(s.lint?0:1)' 2>/dev/null; then
  npm run lint
elif [[ -f tsconfig.json ]] && command -v npx >/dev/null 2>&1; then
  npx --no-install tsc --noEmit
else
  echo "Info: tidak ada script lint/typecheck; pre-flight dilewati."
fi

DIFF="$(git diff -U3 -- . ':(exclude)QA_REPORT.md' ':(exclude)dev-qa.sh' ':(exclude).agents/**' ':(exclude)AGENTS.md' ':(exclude)STATUS.md' ':(exclude)**/*.lock' ':(exclude)package-lock.json' ':(exclude)pnpm-lock.yaml')"
UNTRACKED="$(git ls-files --others --exclude-standard | grep -Ev '(^|/)(node_modules|dist|build|\.next)/|(^|/)(package-lock\.json|pnpm-lock\.yaml|[^/]*\.lock)$|(^|/)(QA_REPORT\.md|dev-qa\.sh|AGENTS\.md|STATUS\.md)$|^\.agents/' || true)"

CONTEXT="$DIFF"
if [[ -n "$UNTRACKED" ]]; then
  while IFS= read -r file; do
    [[ -f "$file" ]] || continue
    CONTEXT+=$'\n\n--- NEW FILE: '"$file"$' ---\n'
    CONTEXT+="$(cat -- "$file")"
  done <<< "$UNTRACKED"
fi

if [[ -z "${CONTEXT//[[:space:]]/}" ]]; then
  echo "Tidak ada perubahan kode untuk QA; skrip dihentikan."
  exit 0
fi

PROMPT="QA read-only untuk perubahan berikut saja. Jalankan test/build/lint yang relevan, jangan edit file apa pun. Untuk bug UI/interaksi, bedakan tap yang tidak memicu handler dari request yang gagal: periksa pemuatan/hydration client, error JS, chunk/resource gagal atau diblokir, overlay/hit-test, lalu handler dan API. Untuk akses lewat LAN/dev, cocokkan host perangkat dengan log dev server dan allowedDevOrigins; jangan menebak berdasarkan status API saja. Catat browser/viewport yang benar-benar diuji dan jangan mengklaim browser perangkat diuji jika tidak tersedia. Buktikan hipotesis memakai log/reproduksi yang terkait, lakukan test perilaku relevan di lingkungan lokal/test (hindari perubahan data production), dan laporkan kepastian serta batas pengujian. Simpan ringkasan bug ke QA_REPORT.md (atau tulis persis 'PASS - Tidak ditemukan bug' jika bersih). Ikuti format laporan dalam .agents/AGENTS.md.\n\nPERUBAHAN:\n$CONTEXT"
agy -p "$PROMPT"

# Optional one-pass auto-fix, intentionally disabled:
# opencode run "Perbaiki hanya temuan QA_REPORT.md, jangan jalankan test." && ./dev-qa.sh "$TASK (QA ulang setelah perbaikan)"
