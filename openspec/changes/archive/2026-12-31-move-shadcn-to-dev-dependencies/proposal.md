## Why

`package.json` lists the shadcn CLI under `dependencies`, so it is installed as a production dependency even though it is only a development generator and nothing imports it at runtime. Moving it to `devDependencies` and regenerating the lockfile removes it (and its dev-only transitive tree) from the production dependency surface.

## What Changes

- Move `"shadcn": "^4.4.0"` from `dependencies` to `devDependencies` in `package.json` (same version specifier).
- Regenerate `package-lock.json` with the pinned Node 22 / npm 10 toolchain (and refresh `node_modules`); verify the lockfile diff contains only the expected move.
- Confirm no runtime JS import of `shadcn` exists in `src` (the `@import "shadcn/tailwind.css"` in `globals.css` is a build-time CSS import and continues to resolve).
- Update the `ui-system` `shadcn/ui setup` requirement via a MODIFIED delta to document that `shadcn` is a development dependency (existing scenario names preserved, new classification scenario added).

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `ui-system`: modifies the `shadcn/ui setup` requirement to state that the `shadcn` CLI SHALL be listed under `devDependencies` only and adds a scenario asserting the dependency classification.

## Impact

- Affected files: `package.json`, `package-lock.json` (shadcn move only), `openspec/specs/ui-system/spec.md` (after archive), and change artifacts.
- No source/component/runtime behavior change, no version bump or package removal, no changes to tests, i18n, Playwright config, CI workflow, or Vercel config.
