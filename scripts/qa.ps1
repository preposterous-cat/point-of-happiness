param(
  [Parameter(Mandatory = $true)]
  [string]$Scope
)

$ErrorActionPreference = "Stop"
$env:OPENCODE_PERMISSION = '[{"permission":"*","pattern":"*","action":"deny"},{"permission":"read","pattern":"*","action":"allow"},{"permission":"glob","pattern":"*","action":"allow"},{"permission":"grep","pattern":"*","action":"allow"},{"permission":"shell","pattern":"git diff","action":"allow"},{"permission":"shell","pattern":"git diff --stat","action":"allow"},{"permission":"shell","pattern":"git status","action":"allow"},{"permission":"shell","pattern":"git log --oneline -5","action":"allow"},{"permission":"shell","pattern":"git ls-files --others --exclude-standard","action":"allow"},{"permission":"shell","pattern":"npm run lint","action":"allow"},{"permission":"shell","pattern":"npm run build","action":"allow"},{"permission":"shell","pattern":"npx --no-install tsc --noEmit","action":"allow"},{"permission":"read","pattern":".env*","action":"deny"},{"permission":"read","pattern":"**/*.lock","action":"deny"},{"permission":"read","pattern":"package-lock.json","action":"deny"},{"permission":"read","pattern":"pnpm-lock.yaml","action":"deny"},{"permission":"read","pattern":"node_modules/**","action":"deny"},{"permission":"read","pattern":".next/**","action":"deny"},{"permission":"read","pattern":"dist/**","action":"deny"},{"permission":"read","pattern":"build/**","action":"deny"}]'
$prompt = @"
Read .agents/AGENTS.md and obey the OpenCode QA pipeline exactly. QA/testing/bug-hunter only; read-only; never edit files. Review only this scope: $Scope. Inspect the corresponding uncommitted diff and relevant callers. Do not read lockfiles, node_modules, dist, build, .next, or large assets. Run relevant non-destructive checks available in package.json (lint, typecheck, tests/build only if appropriate). Run shell commands one at a time, without semicolons, chaining, pipes, redirects, or echo; use only explicitly permitted commands. Analyze behavior-specific risks as well as command results. Do not claim device/browser testing unless actually performed. Findings must use **Lokasi**, **Masalah**, **Saran Fix**. Output exactly `PASS - Tidak ditemukan bug` only if no bug remains. If commands or environment block verification, report the blocker and do not PASS.
"@

& opencode run --agent qa --model opencode/deepseek-v4.1-flash-free --title "QA: $Scope" --format default $prompt
exit $LASTEXITCODE
