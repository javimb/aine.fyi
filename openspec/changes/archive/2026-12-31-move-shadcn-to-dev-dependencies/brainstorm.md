## Context Sources

- GitHub issue [#66 — Move shadcn from dependencies to devDependencies](https://github.com/javimb/aine.fyi/issues/66) (body, labels `enhancement`/`ready`): `package.json` lists `"shadcn": "^4.4.0"` under `dependencies`; shadcn is a generator/CLI used while developing components; nothing imports it at runtime; acceptance asks to move it to `devDependencies`, regenerate `package-lock.json`, confirm no runtime import, and keep the lockfile diff to the expected move.
- Current `package.json` line 34: `"shadcn": "^4.4.0"` in `dependencies`; not present in `devDependencies`.
- `src/components/ui/{button,input}.tsx` are plain local components; `grep -r 'from "shadcn" src'` finds no JS/TS import.
- `src/app/globals.css` line 3 contains `@import "shadcn/tailwind.css";` — this is a build-time CSS import resolved by PostCSS/Tailwind during `next build`, not a runtime JS import; build environments install `devDependencies` (local, CI, Vercel default), so moving the package to `devDependencies` does not affect the runtime bundle.
- `package-lock.json` lockfileVersion 3, generated with pinned Node 22 / npm 10 (`.nvmrc`); `node_modules/shadcn` entry is version 4.4.0.
- Existing `openspec/specs/ui-system/spec.md` `shadcn/ui setup` requirement covers CLI initialization and component usage, not dependency classification.

## Design Summary

Move `"shadcn": "^4.4.0"` from `dependencies` to `devDependencies` in `package.json` and regenerate `package-lock.json` with the pinned Node 22 / npm 10 toolchain (`mise exec node@22 -- npm install`). Confirm no runtime JS import of `shadcn` exists in `src` (`grep -r 'from "shadcn" src` empty) and that the build-time CSS import still resolves (`npm run build`). Update the `ui-system` `shadcn/ui setup` requirement via a MODIFIED delta to document that the CLI is a development dependency, preserving existing scenario names and adding a dependency-classification scenario. Verify with `npm ci`, `npm run build`, `npm run lint`, `npm run format:check`, `npm run test:coverage`, and `tsc --noEmit`; no new unit test (`No new test`) because a dependency-manifest move has no behavioral test seam and config-pinning tests are prohibited.

## Alternatives Considered

### Option A: Move to `devDependencies` and regenerate lockfile with pinned npm (chosen)

- **Approach**: Edit `package.json` to move `shadcn` to `devDependencies` (sorted with existing dev entries), run `mise exec node@22 -- npm install` to update `package-lock.json` and `node_modules`, verify acceptance commands.
- **Pros**: Matches issue scope and acceptance criteria exactly; removes shadcn and its dev-only transitive tree from the production dependency surface; pinned toolchain preserves lockfile format and avoids npm 11 pruning regressions.
- **Cons**: One package manifest plus lockfile diff; needs a full `npm ci` to confirm lock consistency.
- **Why chosen**: Direct, minimal, and satisfies the issue.

### Option B: Leave `shadcn` in `dependencies`

- **Approach**: No change.
- **Pros**: Zero diff.
- **Cons**: Installs a development CLI in production and inflates the runtime dependency surface, contrary to the issue.
- **Why not chosen**: Fails the acceptance criteria.

### Option C: Remove `shadcn` entirely

- **Approach**: Uninstall shadcn and delete its config/components.
- **Pros**: Smallest dependency tree.
- **Cons**: Breaks the documented shadcn CLI workflow (`npx shadcn@latest add ...` / spec `ui-system` scenario) and the `shadcn/tailwind.css` import in `globals.css`.
- **Why not chosen**: Out of scope; shadcn CLI remains a development tool.

## Agreed Approach

Option A. Move `shadcn` from `dependencies` to `devDependencies`, regenerate `package-lock.json` with pinned Node 22 / npm 10, verify acceptance commands and that the lockfile diff contains only the move, and update the `ui-system` `shadcn/ui setup` requirement via MODIFIED delta. No new test: dependency-manifest move only.

## Key Decisions

- `shadcn` stays at `"^4.4.0"`; only its dependency section changes (`dependencies` → `devDependencies`).
- Regenerate lockfile and `node_modules` with `mise exec node@22 -- npm install` (Node 22 / npm 10), never a global/newer npm.
- Keep `@import "shadcn/tailwind.css"` in `src/app/globals.css`; it is a build-time CSS import and resolves with devDependencies installed.
- MODIFIED delta for `ui-system` `shadcn/ui setup`: preserve all four existing scenario names, add one scenario for devDependencies classification.

## Open Questions

- None — resolved from issue, `package.json`, `package-lock.json`, and source inspection.
