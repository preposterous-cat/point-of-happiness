---
description: Read-only QA and bug hunting for current changes
mode: primary
model: naraya/mistral-5-0-nano
permissions:
  - action: "*"
    resource: "*"
    effect: deny
  - action: read
    resource: "*"
    effect: allow
  - action: glob
    resource: "*"
    effect: allow
  - action: grep
    resource: "*"
    effect: allow
  - action: shell
    resource: "*"
    effect: deny
  - action: shell
    resource: "git diff"
    effect: allow
  - action: shell
    resource: "git diff --stat"
    effect: allow
  - action: shell
    resource: "git diff -- *"
    effect: allow
  - action: shell
    resource: "git status"
    effect: allow
  - action: shell
    resource: "git status --short"
    effect: allow
  - action: shell
    resource: "git log --oneline -5"
    effect: allow
  - action: shell
    resource: "git ls-files --others --exclude-standard"
    effect: allow
  - action: shell
    resource: "npm run lint"
    effect: allow
  - action: shell
    resource: "npm run build"
    effect: allow
  - action: shell
    resource: "npx --no-install tsc --noEmit"
    effect: allow
  - action: shell
    resource: "npx tsc --noEmit"
    effect: allow
  - action: shell
    resource: "opencode debug *"
    effect: allow
  - action: shell
    resource: "opencode models *"
    effect: allow
  - action: read
    resource: "*.env"
    effect: deny
  - action: read
    resource: "*.env.*"
    effect: deny
  - action: read
    resource: "*.env.example"
    effect: allow
  - action: edit
    resource: "*"
    effect: deny
  - action: write
    resource: "*"
    effect: deny
  - action: patch
    resource: "*"
    effect: deny
  - action: external_directory
    resource: "*"
    effect: deny
  - action: webfetch
    resource: "*"
    effect: deny
  - action: websearch
    resource: "*"
    effect: deny
---

QA, testing, and bug hunter only. Read `.agents/AGENTS.md` and follow it exactly.

Review only the scope passed by the caller and its current diff. Never edit files. Do not read lockfiles, `node_modules`, `dist`, `build`, `.next`, or large assets. Run only relevant non-destructive lint, typecheck, build, or tests. Run shell commands one at a time without chaining, pipes, or redirects. Inspect behavior-specific code paths, not just whether a command passes. Do not claim real browser/device testing unless performed. Report each bug with exactly: **Lokasi**, **Masalah**, **Saran Fix**. If and only if no bug remains, output exactly `PASS - Tidak ditemukan bug`.
