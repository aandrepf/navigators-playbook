# navigators-playbook

Vite + React + TypeScript app. This repository is worked on with Antigravity / Orca workers and specialized agents.

## Orchestration & Worker Delegation

- The root session in `/Users/andre.figueiredo/ORCHESTRATIONS/navs-playbook` (`main`) acts strictly as the **Orchestrator / Project Manager**.
- Never execute implementation, UX/Figma changes, API changes, frontend changes, or QA work directly from the orchestrator session, and **never use internal subagent tools** for worktree tasks. Always dispatch a real **Orca Worker** in its respective child worktree via `orca orchestration worker-start --environment local --worktree path:<worktree-path> --agent antigravity --keep-open`:
  - `ux-designer` → `/Users/andre.figueiredo/ORCHESTRATIONS/navs-playbook/ux` (branch `ux`, `docs/design/` and Figma)
  - `backend` → `/Users/andre.figueiredo/ORCHESTRATIONS/navs-playbook/api` (branch `api`, `apps/api/` and `docs/api/`)
  - `frontend` → `/Users/andre.figueiredo/ORCHESTRATIONS/navs-playbook/web` (branch `web`, `apps/web/`)
  - `qa` → `/Users/andre.figueiredo/ORCHESTRATIONS/navs-playbook/qa` (branch `qa`, `e2e/`)
- **Provider / Quota Fallback**: Always check whether an orchestrator or worker is stalled because its provider exhausted quota/credits (e.g., `429` / `FreeUsageLimitError` / rate-limit). When that happens, stop/fence the stalled dispatch cleanly and continue the same task using an alternative available agent/provider in Orca (e.g., switching between `antigravity`, `opencode`, `codex`, `claude`, etc.) rather than waiting indefinitely or retrying the exhausted provider unchanged.

## Git & Pull Request Policy

- **Never merge directly into `main`** without an open Pull Request reviewed and explicitly approved by the user.
- Always integrate worktree deliverables (`ux`, `api`, `web`, `qa`) onto a dedicated feature/fix branch (e.g., `feat/<card>-<slug>`), push it, and open a PR for user review before merging into `main`.

## UX & Figma Workflow (Component-First)

- **Single visual source of truth**: The **Figma `Navs Playbook`** file (`6Ix8cUX0Xaj2Q44w7A1YQC`) is the sole active visual reference. Verification captures/exports must live **only in the session artifact directory** — never commit PNGs or screenshots under `docs/`. Do **not** edit or maintain the frozen legacy HTML prototype under `docs/design/prototype/`.
- **Component-First**: Before designing or modifying any UI screen in Figma, always create or update the required reusable `COMPONENT` / `COMPONENT_SET` masters inside the **`Componentes`** Section first, and then build/update the screen using component instances.

## Agent skills

### Issue tracker

Issues live as markdown files under `.scratch/<feature>/` in this repo, not on GitHub. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles use their default label strings. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
