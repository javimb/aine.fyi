## Why

The app still serves the default create-next-app/Vercel favicon from `src/app/favicon.ico` and ships unused default Next.js SVGs in `public/`, so browser tabs and direct `/favicon.ico` requests show a generic Vercel icon rather than the project's identity. Replacing these with a project-specific capsule icon and cleaning up unused defaults gives the site a recognizable tab icon on every route.

## What Changes

- Add project icon assets `public/icon.svg` (vector capsule mark) and `public/favicon.ico` (matching 16×16 + 32×32 ICO).
- Declare both icons in root layout `generateMetadata().icons` (`/icon.svg` SVG, `/favicon.ico` `sizes: "any"`, shortcut `/favicon.ico`).
- Remove the default `src/app/favicon.ico` and unused default create-next-app SVGs (`public/next.svg`, `public/vercel.svg`, `public/globe.svg`, `public/file.svg`, `public/window.svg`).
- Add unit coverage for the generated metadata and Playwright E2E coverage that `/favicon.ico` and `/icon.svg` serve the project assets and that home and results states declare the icon links.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `project-setup`: adds requirements for project favicon/icon assets served on all routes with layout metadata, and removal of unused create-next-app default assets.

## Impact

- Affected files: `public/icon.svg`, `public/favicon.ico`, `src/app/layout.tsx`, `src/app/layout.test.tsx`, `e2e/exhaustive/favicon.spec.ts`; deleted `src/app/favicon.ico` and `public/{next,vercel,globe,file,window}.svg`.
- No API, dependency, query, classification, or i18n changes; no visual baseline changes.
