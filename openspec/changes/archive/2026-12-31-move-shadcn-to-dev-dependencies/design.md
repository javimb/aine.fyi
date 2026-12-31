## Context

`package.json` lists `"shadcn": "^4.4.0"` under `dependencies`, but shadcn is a development CLI for generating/updating components under `src/components/ui/`. No JS/TS module imports shadcn at runtime (`grep -r 'from "shadcn" src'` is empty); `src/components/ui/{button,input}.tsx` are plain local components. `src/app/globals.css:3` imports `shadcn/tailwind.css`, a build-time CSS import compiled by Tailwind/PostCSS during `next build` (build environments install devDependencies). `package-lock.json` is lockfileVersion 3 and is generated with pinned Node 22 / npm 10 (`.nvmrc`), and project rules require lockfile changes to use the pinned toolchain. Keeping a CLI in `dependencies` inflates the production dependency surface.

## Goals / Non-Goals

**Goals:**

- Move `shadcn` from `dependencies` to `devDependencies` in `package.json` (version unchanged).
- Regenerate `package-lock.json` with pinned Node 22 / npm 10 so the lock reflects the move and `npm ci` passes.
- Confirm no runtime JS import of `shadcn` in `src`; confirm `npm run build` still compiles the `shadcn/tailwind.css` import.
- Update the `ui-system` `shadcn/ui setup` requirement via MODIFIED delta (preserve scenario names, add a development-dependency scenario, <500 chars).
- Verify acceptance gates: `npm ci`, `npm run build`, `npm run lint`, `npm run test:coverage`, `tsc --noEmit`, `npm run format:check`, `openspec validate --all --json`.

**Non-Goals:**

- No version bump or removal of `shadcn`, `@base-ui/react`, or other dependencies.
- No changes to components, styles, i18n, tests, Playwright config, CI workflow, or Vercel config.
- No new unit tests (config-pinning tests prohibited; dependency manifest move has no behavioral test seam).
- No unrelated lockfile regeneration or formatting churn.

## Decisions

### D1: Edit `package.json` to move `shadcn` to `devDependencies`

Remove `"shadcn": "^4.4.0"` from `dependencies` and insert it in `devDependencies` in alphabetical order (after `"prettier"` and before `"tailwindcss"`). Version specifier and all other entries stay identical.

### D2: Regenerate lockfile with the pinned toolchain

Run `mise exec node@22 -- npm install` from the repo root after editing `package.json` (Node 22 / npm 10 per `.nvmrc`), updating `package-lock.json` and `node_modules`. Do not use global npm. Verify the lockfile diff contains only the expected move: root `packages[""].dependencies` loses `shadcn` and `packages[""].devDependencies` gains it; the `node_modules/shadcn` entry and any exclusively-dev transitive entries may gain `"dev": true` markers as npm recalculates dev-only reachability, with no version/resolved/integrity changes. Then run `mise exec node@22 -- npm ci` to confirm the lock is consistent and reproducible.

### D3: Spec update via MODIFIED `ui-system` requirement

Modify `shadcn/ui setup` in `openspec/specs/ui-system/spec.md` to add: "The `shadcn` package SHALL be listed under `devDependencies` only (`dependencies` SHALL NOT include it), as a development CLI whose `shadcn/tailwind.css` import is compiled at build time." Preserve all four existing scenario names and add `#### Scenario: shadcn CLI is a development dependency` (WHEN inspecting `package.json` THEN `shadcn` SHALL be in `devDependencies` and absent from `dependencies`). Keep requirement paragraph under 500 chars.

### D4: Verification without a new test

Mark Task 1 `No new test`: no behavioral test seam for a dependency-classification move; config-pinning tests are prohibited by schema rules. Verify with: `grep -r 'from "shadcn" src` (empty), `package.json` inspection, `package-lock.json` diff inspection, `npm ci` exit 0, `npm run build` exit 0, `npm run lint`, `npx tsc --noEmit`, `npm run test:coverage` (317 tests, coverage unchanged), `npm run format:check` (clean), `openspec validate --all --json` (12/12 specs valid), and `openspec validate move-shadcn-to-dev-dependencies --strict --json` (`issues: []`).

## Risks / Trade-offs

- [Vercel/build environment does not install devDependencies] → Vercel and CI install devDependencies by default for builds; `npm ci` and `npm run build` locally confirm the build-time CSS import resolves; no production runtime code imports `shadcn`.
- [Lockfile diff wider than two lines due to npm `dev` markers] → Expected npm behavior when reachability changes; controller inspects the lockfile diff to confirm only the shadcn tree's dev flags change and no versions/integrities churn; pinned npm 10 avoids format/pruning drift.
- [Hidden runtime import of shadcn] → `grep -r 'from "shadcn" src` and build/bundle checks confirm none; `globals.css` import is build-time only.
- [Spec drift] → MODIFIED delta documents devDependency classification; strict validation and archive sync update `ui-system` spec.

## Migration Plan

Dependency manifest and lockfile only; no runtime behavior change. Rollback is reverting the branch/PR. After archive, `ui-system` `shadcn/ui setup` requirement reflects devDependencies classification (no duplicate requirement).
