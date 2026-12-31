# Retrospective: remove-ignore-build-errors

> Written: 2026-12-31 (after verify passed)
> Commit range: `7b0f464..7c86493` (code/plan/verify commits; retro/PR/archive commits follow)
> Worktree: `/Users/javimb/.t3/worktrees/aine.fyi/t3-e51cf23e-3e0c1e4cb07e562f` (branch `t3/issue-58`, based on `t3/issue-66`)

---

## 0. Evidence

- **Commit range**: `7b0f464..7c86493` (4 commits before retro; branch base `7b0f464` = `t3/issue-66` head)
- **Diff size**: +478 / −3 lines across 8 files at `7c86493` (includes planning docs, verify report, 1-insertion/3-deletion `next.config.ts` change)
- **Tasks done**: 4/6 (`grep -c '^- \[x\]' plan.md` → 4; 2 remaining are the "Push branch" + "Create PR" completion steps, done via finishing-a-development-branch)
- **Active hours**: ~25 min
- **Subagent dispatches**: 3 subagent sessions (Task 1 implementer + reviewer, final whole-branch reviewer)
- **New external dependencies**: none
- **Bugs encountered post-merge**: none (not yet merged)
- **OpenSpec validate state at archive**: pass (`openspec validate --all --json` 13/13 valid; change `--strict` `issues: []`)
- **Test coverage signal**: 317 unit tests / 30 files passing; lines 93.07% / branches 88.05% / funcs 81.08% / stmts 93.07% (thresholds 80/80); clean `next build` exit 0; type-error probe build exit 1; tsc/lint/prettier clean (1 pre-existing `layout.tsx` warning)

Commit chain (chronological):

```
7b0f464 (t3/issue-66 base) docs(deps): record #66 completion in batch ledger
29573c7 docs(build): plan remove-ignore-build-errors
26343d6 chore(build): remove ignoreBuildErrors from next.config.ts
2142725 chore(plan): check off Task 1
7c86493 docs(build): add verification report
```

---

## 1. Wins

- [evidence: 26343d6, `next.config.ts:6`] Removed `typescript: { ignoreBuildErrors: true }` so `nextConfig` is `{}` while keeping the `withNextIntl` wrapper/imports/export untouched — a minimal 1-insertion/3-deletion edit.
- [evidence: task-1-report.md, controller re-run at 2142725] Verified both positive and negative build behavior with probes: clean `npm run build` exit 0; temporary `src/__type-probe.ts` type error made `npm run build` exit 1 with `Failed to type check.` / `Type 'string' is not assignable to type 'number'.`; probe deleted and clean build exit 0.
- [evidence: delta spec, `openspec validate --strict`] MODIFIED `project-setup` `Vercel deployment configuration` directly replaces the contradictory skip-TypeScript rule, preserves all five existing scenario names, updates affected THEN texts, adds `TypeScript type error fails the build`, stays at 494 chars (<500), and validates strict with `issues: []`.
- [evidence: 26343d6, verify.md] Kept scope tight: no CI workflow change (existing Build now type-checks; Check job spec already lists build/lint/typecheck/coverage), no `vercel.json`, source, tests, i18n, Playwright, or dependency changes; all CI gates still pass.
- [evidence: final whole-branch review, 7c86493] Task review and final whole-branch review approved with no Critical/Important findings; final review independently confirmed the delta preserves scenario names, removes the contradiction, and that CI ordering need not change.

## 2. Misses

- 📌 [nit | evidence: final review Minor] Condensing the 732-char requirement to 494 chars turned the former standalone "Configuration SHALL be version-controlled..." and "The deployment region SHALL be `cdg1`..." statements into participial/`with`-phrases under "The project SHALL deploy...", and shortened the `eslint.ignoreDuringBuilds` note to "ESLint is not run by Next.js 16 builds." Semantics preserved, strict validation clean; no action.
- 📌 [nit | evidence: final review Minor] The scenario THEN "Next.js build configuration (type checking enabled) SHALL be present in ... `next.config.ts`" describes the absence of `ignoreBuildErrors` rather than a literal key; wording understood, optional clarity tweak only.
- 📌 [nit | evidence: task-1-report.md] Local `npm run format:check` again flagged gitignored `.superpowers/sdd/plan/*.md` scratch files; implementer formatted them in place (uncommitted) per the queued learning. No repo/CI impact.
- 📌 [nit | evidence: final review] Local OpenSpec CLI 2.5.0 reports 8 pre-existing main-spec >500-char warnings (CI pins `@fission-ai/openspec@1.8.0`); the change itself strict-validates clean and does not touch main specs. No action.

## 3. Plan deviations

| Plan task | What changed                                                                                                    | Why                                                                                        |
| --------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Task 2    | Push + PR via `finishing-a-development-branch` after verify + retrospective (`gh pr create` base `t3/issue-66`) | Workflow order required by takt schema; batch stack base fixed by manifest                 |
| Task 1    | Implementer formatted gitignored `.superpowers/sdd/plan/*.md` scratch in place (uncommitted)                    | Local Prettier scans nested-gitignored scratch files; committed diff stayed exactly 1 file |

## 4. Skill / workflow compliance

| Skill                                            | Used                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| superpowers:brainstorming                        | ✓ (brainstorm/design/proposal/specs artifacts)                                            |
| superpowers:writing-plans                        | ✓ (plan.md)                                                                               |
| superpowers:using-git-worktrees                  | ✓ (existing linked worktree on stacked branch `t3/issue-58`)                              |
| superpowers:subagent-driven-development          | ✓ (fresh implementer + task reviewer, final whole-branch review)                          |
| (transitive) superpowers:test-driven-development | ✓ (applied via schema `No new test` exception — config-only build flag, no behavior seam) |
| (transitive) superpowers:requesting-code-review  | ✓ (per-task review package + final whole-branch review)                                   |
| openspec-verify-change                           | ✓ (this change's verify.md)                                                               |
| superpowers:finishing-a-development-branch       | ✓ (next step)                                                                             |

### Deliberately Skipped Skills

(none — all skills used or scheduled)

## 5. Surprises

- A long (>500-char) existing requirement that directly contradicts the new behavior must be MODIFIED, not left untouched with an ADDED requirement alongside it; the resolution is to retain every normative rule and all scenario names while trimming only rationale to fit strict validation's 500-char cap.
- Next.js's built-in type check failed the temporary probe in `src/__type-probe.ts` even though the probe was not imported anywhere, because `tsconfig.json` includes `**/*.ts`; this made the type-error build probe clean and unambiguous.
- Keeping CI step order unchanged is sufficient: `next build` now fails on type errors, so the existing `Build` step catches them before the explicit `Typecheck` step, and the `quality-pipeline` Check-job spec needed no delta.

## 6. Promote candidates → long-term learning

- 📥 queued → [`openspec/learnings.md#condense-long-conflicting-requirement-without-dropping-rules`](../../learnings.md#condense-long-conflicting-requirement-without-dropping-rules) 📌 **When a >500-char existing requirement directly contradicts new behavior, MODIFY it retaining every normative rule and scenario name, trimming only rationale to fit strict validation** → **Promote to AGENTS.md**

  > **Why**: `project-setup` `Vercel deployment configuration` was 732 chars and explicitly required `typescript.ignoreBuildErrors: true`; an ADDED requirement would have left contradictory normative claims, while condensing under MODIFIED risked dropping rules (a prior learning). The delta removed the skip-TypeScript rule, kept all other normative rules and all five scenario names, and fit 494 chars with strict validation clean (`7c86493`, final review).
  > **How to apply**: When a conflicting existing requirement already exceeds 500 chars, use `## MODIFIED Requirements` with the same header; copy every existing scenario name verbatim; retain every distinct SHALL/MUST rule (trim rationale/vendor notes only) to stay under 500 chars; add a scenario for the new behavior; run `openspec validate <change> --strict --json` and confirm `issues: []`.
