## Context Sources

- GitHub issue [#58 — Remove typescript.ignoreBuildErrors from next.config.ts](https://github.com/javimb/aine.fyi/issues/58) (body, labels `enhancement`/`ready`): `next.config.ts` sets `typescript: { ignoreBuildErrors: true }`; CI runs `npx tsc --noEmit` separately, but Vercel builds only run `next build`, which currently skips type errors, so a broken type can ship via a direct/hotfix path even when CI would catch it in PRs. Scope: remove `typescript.ignoreBuildErrors`, fix any type errors that surface, optionally make CI build fail fast by typechecking before build; acceptance: config no longer sets `ignoreBuildErrors`, `npm run build` succeeds on clean checkout, introducing a type error makes `npm run build` fail, CI (`build`, `lint`, `tsc --noEmit`, `test:coverage`) still passes.
- Current `next.config.ts`: wraps `nextConfig` with `createNextIntlPlugin`; `nextConfig` is `{ typescript: { ignoreBuildErrors: true } }`.
- Current `.github/workflows/ci.yml` `check` job order: Build → Lint → Format check → Typecheck (`tsc --noEmit`) → Unit tests with coverage. With `ignoreBuildErrors` removed, `next build` itself type-checks, so the separate Typecheck step still agrees and fails first at Build; no CI ordering change required for the issue's acceptance.
- `openspec/specs/project-setup/spec.md` `Vercel deployment configuration` (lines 151-178, 732-char paragraph) currently requires: "The Next.js build SHALL skip TypeScript checks (`typescript.ignoreBuildErrors: true`) since these are enforced by the CI pipeline" and scenario `Vercel build optimization` says the build skips type checking; scenario `Configuration is version-controlled` mentions "build optimizations".
- Existing learnings in `openspec/learnings.md`: `#68` requires MODIFIED deltas for conflicting existing requirements; an older learning warns not to condense long requirements and drop normative rules. Here the existing requirement directly asserts the opposite behavior, so it must be MODIFIED with all normative rules retained while fitting the 500-char strict limit.

## Design Summary

Remove `typescript: { ignoreBuildErrors: true }` from `next.config.ts` (`const nextConfig: NextConfig = {};`), so `next build` runs Next's built-in TypeScript type check and fails on type errors. Keep the CI workflow unchanged (its existing Build, Lint, Format check, Typecheck, and Unit coverage steps still pass and now agree with Vercel builds). Update `project-setup` `Vercel deployment configuration` via MODIFIED delta: remove the skip-TypeScript rule, state the build SHALL type-check and fail on TypeScript errors with `typescript.ignoreBuildErrors` not enabled, preserve all five existing scenario names (updating THEN text for `Vercel build optimization` and `Configuration is version-controlled`), and add a scenario `TypeScript type error fails the build`. Keep the requirement paragraph <500 chars by trimming only rationale while retaining every normative rule. Verify without a new unit test (`No new test`): clean `npm run build` passes; a temporary type-error probe makes `npm run build` fail (then remove probe); lint, `tsc --noEmit`, `test:coverage`, `format:check`, and `openspec validate --all --json` pass; confirm config no longer contains `ignoreBuildErrors`.

## Alternatives Considered

### Option A: Remove the flag, keep CI as-is, MODIFY the Vercel deployment spec requirement (chosen)

- **Approach**: `next.config.ts` sets empty `nextConfig` (no `typescript` key); leave `.github/workflows/ci.yml` steps unchanged; update `Vercel deployment configuration` via MODIFIED delta preserving scenario names and all normative rules (<500 chars).
- **Pros**: Matches issue acceptance exactly; Vercel/direct `next build` and CI now both fail on type errors; no duplicate/contradictory main-spec requirement; no CI churn.
- **Cons**: `Build` in CI now runs type checking too (duplicated by existing `Typecheck` step), slightly extra time; `Typecheck` step remains for fast explicit signal.
- **Why chosen**: Minimal, safe, and keeps specs coherent.

### Option B: Remove flag and reorder CI so Typecheck runs before Build

- **Approach**: Move `Typecheck` step before `Build` in the `check` job so a type error fails fast.
- **Pros**: Faster feedback on type errors before README build work.
- **Cons**: Issue marks this optional; changes existing CI step order/spec `quality-pipeline` Check job requirement ("runs: Next.js build, ESLint, ... TypeScript typecheck ..."), adding scope and another spec delta.
- **Why not chosen**: Not required by acceptance; `next build` already fails on type errors and existing order preserves spec wording.

### Option C: Leave the flag and rely on CI typecheck

- **Approach**: No change.
- **Pros**: Zero diff.
- **Cons**: Vercel builds and direct `next build` still skip type errors; fails issue acceptance.
- **Why not chosen**: Does not close the gap.

### Option D: ADD a separate requirement leaving the old one untouched

- **Approach**: Add a new "Build type-checking" requirement while leaving `Vercel deployment configuration` unchanged.
- **Pros**: Avoids rewriting the 732-char requirement.
- **Cons**: Main spec would contain contradictory normative claims (old text says build SHALL skip TypeScript checks; new text says it SHALL fail on them).
- **Why not chosen**: Contradictory spec; MODIFIED with all normative rules retained is coherent and valid under 500 chars.

## Agreed Approach

Option A. `next.config.ts` drops `typescript.ignoreBuildErrors`; CI unchanged; MODIFIED `project-setup` `Vercel deployment configuration` requirement (scenario names preserved, new type-error scenario, requirement paragraph <500 chars). No new test: config-only build gate, verified with clean/type-error build probes and quality gates.

## Key Decisions

- `nextConfig` becomes `{}`; no other `next.config.ts` changes (`withNextIntl` wrapper and options untouched).
- No CI workflow change: existing Build, Lint, Format check, Typecheck, and Unit coverage remain required and agree with Vercel `next build`.
- MODIFIED `Vercel deployment configuration` requirement preserves all five existing scenario names and normative rules, removes only the skip-TypeScript rule and unnecessary rationale to stay under 500 chars, and adds `TypeScript type error fails the build`.
- No new test (`No new test`): config-pinning tests prohibited; verified by clean build, temporary type-error probe build failure, and gates.

## Open Questions

- None — resolved from issue, `next.config.ts`, CI workflow, and project-setup spec.
