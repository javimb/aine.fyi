## Why

`next.config.ts` sets `typescript: { ignoreBuildErrors: true }`, so `next build` skips TypeScript type checking; CI runs `tsc --noEmit` separately, but Vercel builds only run `next build`, meaning a broken type can ship through a direct/hotfix path even when CI would catch it. Removing the flag makes production builds fail on type errors like CI does.

## What Changes

- Remove `typescript: { ignoreBuildErrors: true }` from `next.config.ts` (`nextConfig` becomes `{}`; `withNextIntl` wrapper unchanged).
- Keep the CI workflow unchanged: its `Build`, `Lint`, `Format check`, `Typecheck`, and `Unit tests with coverage` steps still pass and now agree with Vercel's `next build`.
- Update the `project-setup` `Vercel deployment configuration` requirement via a MODIFIED delta: the build SHALL type-check and fail on TypeScript errors, `typescript.ignoreBuildErrors` SHALL NOT be enabled, existing scenario names preserved, and a `TypeScript type error fails the build` scenario added.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `project-setup`: modifies the `Vercel deployment configuration` requirement to require build-time TypeScript type checking (no `ignoreBuildErrors`), updates the `Vercel build optimization` and `Configuration is version-controlled` scenarios, and adds a type-error build failure scenario.

## Impact

- Affected files: `next.config.ts`, `openspec/specs/project-setup/spec.md` (after archive), and change artifacts.
- No source/component/test/i18n/Playwright/CI workflow/Vercel config/dependency changes; CI's existing steps remain green.
