# Enforce Prettier Formatting in CI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Add a non-mutating `format:check` script and CI `check` job step that fails on formatting drift, ignore generated artifacts, and fix the 10 existing formatting violations in an isolated `style:` commit.

**Architecture:** Add `"format:check": "prettier --check ."` to `package.json`, run `npm run format:check` as a `Format check` step in the CI `check` job, extend `.prettierignore` with `data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results`, and format drifting files in a separate `style:` commit before the CI feature commit. Update `quality-pipeline` and `project-setup` specs via MODIFIED requirements.

**Tech Stack:** Prettier 3.8, npm scripts, GitHub Actions YAML, OpenSpec.

**Spec:** `openspec/changes/enforce-prettier-formatting-in-ci/specs/quality-pipeline/spec.md` and `openspec/changes/enforce-prettier-formatting-in-ci/specs/project-setup/spec.md`
**Design:** `openspec/changes/enforce-prettier-formatting-in-ci/design.md`
**Proposal:** `openspec/changes/enforce-prettier-formatting-in-ci/proposal.md`

**Branch:** `t3/issue-67` (based on `t3/issue-68`)

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git/node commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` stays untouched.
- No new dependencies; no changes to `messages/es-ES.json`, API routes, test semantics/assertions, Playwright config, visual baselines, `.prettierrc`, or `e2e`/`openspec` CI jobs.
- Keep formatting-only changes in a separate `style:` commit; feature/CI changes in a separate `ci(format):` commit.
- Delta specs MODIFY existing requirements (`quality-pipeline` Check job and `project-setup` Prettier configuration), preserve all existing scenario names, keep requirement paragraphs under 500 chars, and `openspec validate enforce-prettier-formatting-in-ci --strict --json` reports no issues.
- Schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them.
- Project rules — conventional commits; pre-commit gates must pass; TDD mandatory (except steps explicitly marked `No new test`); coverage must not decrease.
- `No new test` marker: this change is script/CI/ignore/formatting-only with no behavioral test seam; both implementation tasks are marked `No new test` and name their verification commands.

## Review Focus

- `package.json` defines `format:check` as `prettier --check .` (non-mutating).
- `.github/workflows/ci.yml` `check` job runs `npm run format:check`; `e2e` and `openspec` jobs and existing check steps unchanged.
- `.prettierignore` includes `data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results` plus existing entries, ending with a newline.
- 10 existing drift files are fixed in a separate `style:` commit; `npm run format:check` exits 0 on current tree and fails on an unformatted tracked file.
- Spec delta uses MODIFIED Requirements for both existing requirements, preserves existing scenario names, and each requirement paragraph stays <500 chars.

---

## Task 1: Fix existing Prettier formatting drift in a separate style commit

**Files:**

- Modify formatting-only in: `openspec/changes/archive/2026-08-09-barcode-scanner-improvements/{brainstorm,design,plan,proposal,retrospective,verify}.md`, `openspec/changes/archive/2026-08-09-barcode-scanner-improvements/specs/barcode-scanner/spec.md`, `openspec/changes/archive/2026-08-09-barcode-scanner-improvements/tasks.md`, `openspec/config.yaml`, `openspec/schemas/takt/schema.yaml`

**Interfaces:**

- Consumes: Prettier 3.8 config (`.prettierrc`) and current `.prettierignore`.
- Produces: formatted tree where `npx prettier --check .` exits 0 with no content changes outside formatting.

- [x] **Step 1: Format the existing drift files**

`No new test: formatting-only commit; verified by `npx prettier --check .` exiting 0 and diff inspection below.`

Run:

```bash
mise exec node@22 -- npx prettier --write \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/brainstorm.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/design.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/plan.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/proposal.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/retrospective.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/verify.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/specs/barcode-scanner/spec.md \
  openspec/changes/archive/2026-08-09-barcode-scanner-improvements/tasks.md \
  openspec/config.yaml \
  openspec/schemas/takt/schema.yaml
```

- [x] **Step 2: Verify formatting-only scope**

Run:

```bash
mise exec node@22 -- npx prettier --check .
git diff --stat
openspec validate --all --json
```

Expected: Prettier exits 0; diff touches only the 10 listed files; OpenSpec validation remains 12/12 specs valid (or current valid count) with no new errors; review diff contains only whitespace/Markdown/YAML layout changes.

- [x] **Commit:** `style: apply Prettier formatting to existing files`

---

## Task 2: Add format:check script, CI check step, and generated-artifact ignores

**Files:**

- Modify: `package.json`, `.github/workflows/ci.yml`, `.prettierignore`

**Interfaces:**

- Consumes: formatted tree from Task 1 (Prettier check exits 0).
- Produces: `"format:check": "prettier --check ."` script, `Format check` step in CI `check` job, and `.prettierignore` entries `data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results`.

- [x] **Step 1: Add script, CI step, and ignore entries**

`No new test: script/CI/ignore configuration with no behavioral unit-test seam; verified by clean/dirty format:check probes and workflow inspection below.`

Apply these edits:

- `package.json`: add `"format:check": "prettier --check .",` after `"format": "prettier --write .",`.
- `.github/workflows/ci.yml`: add after the `Lint` step in the `check` job:
  ```yaml
  - name: Format check
    run: npm run format:check
  ```
- `.prettierignore`: append `data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results` (one per line, trailing newline), keeping existing entries.

- [x] **Step 2: Verify format:check clean pass, drift failure, and ignored artifacts**

Run:

```bash
mise exec node@22 -- npm run format:check
mise exec node@22 -- npx prettier --file-info data/aine-classification.ts
```

Expected: `npm run format:check` exits 0; `--file-info` reports `"ignored": true` for `data/aine-classification.ts`.

Then verify drift failure and generated ignores with temporary probes (remove all probes afterward):

```bash
printf 'const formatProbe={a:1,b:2}\n' > src/format-check-probe.ts
mise exec node@22 -- npm run format:check; test $? -ne 0
rm src/format-check-probe.ts
mkdir -p coverage playwright-report test-results
printf 'a{color:red}' > coverage/format-probe.css
printf '<html><body><div>x</div></body></html>' > playwright-report/format-probe.html
printf '{"a":1,"b":2}' > test-results/format-probe.json
mise exec node@22 -- npm run format:check
rm -f coverage/format-probe.css playwright-report/format-probe.html test-results/format-probe.json
mise exec node@22 -- npm run format:check
```

Expected: unformatted `src/format-check-probe.ts` makes `format:check` exit non-zero and report the file; probes under `coverage/`, `playwright-report/`, `test-results/` are ignored and `format:check` exits 0; after cleanup, clean tree passes.

- [x] **Step 3: Verify workflow scope and project gates**

Run:

```bash
mise exec node@22 -- git diff -- .github/workflows/ci.yml package.json .prettierignore
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: workflow diff adds only the `Format check` step in `check`; `e2e`/`openspec` jobs unchanged; 317 unit tests pass with coverage thresholds; tsc exit 0; lint exit 0 (1 pre-existing `layout.tsx` unused-import warning allowed).

- [x] **Commit:** `ci(format): enforce Prettier formatting check in CI`

---

## Task 3: Push and Create PR

**Files:**

- No file changes beyond prior tasks plus verification/retrospective/learnings/archive artifacts created by the controller.

- [x] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-67`

Expected: branch pushed, pre-push hooks (if any) pass.

- [x] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base t3/issue-68 --head t3/issue-67 --title "ci(format): enforce Prettier formatting check in CI" --body-file <generated PR body>`

Expected: PR created and URL recorded; formatting-only commit noted in PR description; do not merge.
