## Context

`next.config.ts` currently sets `typescript: { ignoreBuildErrors: true }`, so `next build` skips TypeScript type checking. CI's `check` job runs a separate `npx tsc --noEmit` step, but Vercel production builds (and any direct `next build` path) only run `next build` — a type error can therefore ship through a path that bypasses the CI typecheck (e.g., a hotfix pushed to `main`). The CI `check` job currently runs Build → Lint → Format check → Typecheck → Unit tests with coverage. The `project-setup` `Vercel deployment configuration` requirement (lines 151-178) explicitly requires the build to skip TypeScript checks and has a `Vercel build optimization` scenario asserting that; its requirement paragraph is 732 chars. Issue #58 asks to remove the flag, fix any surfaced type errors (none expected: `tsc --noEmit` currently passes), optionally make CI typecheck before building, and keep CI passing.

## Goals / Non-Goals

**Goals:**

- Remove `typescript.ignoreBuildErrors` from `next.config.ts` so `next build` runs TypeScript type checking and fails on type errors.
- Keep `npm run build` succeeding on a clean tree; confirm a temporary type error makes `npm run build` fail.
- Keep CI (`build`, `lint`, `tsc --noEmit`, `test:coverage`) green without changing CI workflow steps.
- Update `project-setup` `Vercel deployment configuration` via MODIFIED delta to require type-checking builds, preserving all existing scenario names and normative rules under 500 chars, adding a type-error scenario.

**Non-Goals:**

- No change to `.github/workflows/ci.yml` (no CI step reorder, no new jobs/steps).
- No change to `withNextIntl` plugin, `vercel.json`, `eslint` settings, source code, components, styles, tests, i18n, Playwright config, visual baselines, or dependencies.
- No new unit tests (config-pinning tests prohibited; build-flag behavior verified by build probes).
- No type-error fixes expected (`tsc --noEmit` currently passes); if any surface, out-of-scope code fixes would stop the task for review.

## Decisions

### D1: Remove the TypeScript escape hatch from `next.config.ts`

Change:

```ts
const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: true },
};
```

to:

```ts
const nextConfig: NextConfig = {};
```

Keep `createNextIntlPlugin("./src/i18n/request.ts")` wrapper and `export default withNextIntl(nextConfig);` unchanged. `next build` now runs Next.js's built-in TypeScript check by default.

### D2: Keep CI workflow unchanged

The `check` job already runs `npm run build`, `npm run lint`, `npm run format:check`, `npx tsc --noEmit`, and `npm run test:coverage`. With the flag removed, `next build` also type-checks, so both CI and Vercel builds fail on type errors; the existing explicit Typecheck step remains as a fast dedicated signal. Reordering steps (optional in the issue) would change the `quality-pipeline` Check-job spec wording for no acceptance benefit, so it is left unchanged.

### D3: MODIFIED `project-setup` `Vercel deployment configuration` requirement

Rewrite the requirement paragraph (494 chars) to remove the skip-TypeScript rule and require type-checking builds while retaining all normative rules: Vercel Hobby tier with no additional infrastructure; version-controlled in `vercel.json` and `next.config.ts`; region `cdg1` (Paris) close to the CIMA API data source; build SHALL type-check and fail on TypeScript errors (`typescript.ignoreBuildErrors` SHALL NOT be enabled); ESLint is not run by Next.js 16 builds; Web Analytics enabled via Dashboard or `vercel analytics enable`. Keep all five existing scenario names verbatim:

- `Deploying to Vercel` — unchanged.
- `Vercel build optimization` — THEN updated to "the build SHALL fail on TypeScript type errors (ESLint is not run by Next.js 16 builds by default)".
- `Configuration is version-controlled` — THEN updated to say region configuration and Next.js build configuration (type checking enabled) are present in `vercel.json` and `next.config.ts`.
- `Web Analytics is enabled on the project` — unchanged.
- `Analytics data is available in Vercel Dashboard` — unchanged.
  Add new scenario `TypeScript type error fails the build` (WHEN a TypeScript type error exists in the project THEN `npm run build` / `next build` SHALL fail with a non-zero exit code). MODIFIED (not ADDED) is required because the existing requirement asserts the opposite behavior; this follows the `modify-conflicting-requirements-in-delta-specs` learning while retaining every normative rule under the 500-char limit.

### D4: Verification without a new test

Mark Task 1 `No new test`: a config-only build flag has no behavioral test seam, and config-pinning tests (asserting `ignoreBuildErrors` absent) are prohibited by schema rules. Verify with: `grep` confirming `next.config.ts` has no `ignoreBuildErrors`; `npm run build` exit 0 on clean tree; temporary probe file `src/__type-probe.ts` with an intentional type error → `npm run build` exits non-zero and reports the TS error, then delete probe and confirm clean build/tsc again; `npm run lint`, `npx tsc --noEmit`, `npm run test:coverage` (317 tests, 93.07%/88.05% coverage), `npm run format:check`, `openspec validate --all --json`, and `openspec validate remove-ignore-build-errors --strict --json` (`issues: []`).

## Risks / Trade-offs

- [Next.js build now takes longer due to type checking] → Accepted; closing the Vercel/direct-build gap is the point of the issue, and CI already runs typecheck separately.
- [A latent type error newly fails builds] → Verification runs `npm run build` on the clean tree and `npx tsc --noEmit`; any surfaced error stops the task for review instead of shipping unrelated code fixes.
- [Main spec contradiction if only an ADDED requirement were used] → MODIFIED requirement replaces the contradictory skip-TypeScript text and preserves all scenario names/normative rules under 500 chars.
- [CI spec drift from keeping workflow unchanged] → `quality-pipeline` Check job already lists build/lint/typecheck/coverage; no workflow change means no delta needed there.

## Migration Plan

Config-only change plus spec delta; no runtime or user-facing behavior change. Rollback is reverting the branch. After archive, `project-setup` `Vercel deployment configuration` reflects type-checking builds and no longer asserts `ignoreBuildErrors: true` (no duplicate requirement).
