# Project Setup

## Purpose

Foundational project scaffolding, tooling, and documentation — Next.js App Router configuration, TypeScript, ESLint, Prettier, pre-commit hooks, Vitest, Vercel deployment, and README.

## Requirements

### Requirement: Next.js App Router project with TypeScript strict

The project SHALL be a Next.js application using App Router with TypeScript strict mode enabled in tsconfig.json. The project SHALL use Node.js 22 (LTS) as defined in `.nvmrc` and `package.json` engines. The npm package name in `package.json` SHALL be `aine.fyi`.

#### Scenario: Project starts and serves a page

- **WHEN** the project is started with `npm run dev`
- **THEN** Next.js dev server SHALL start and serve the default page on localhost

#### Scenario: TypeScript strict mode is enforced

- **WHEN** a TypeScript file with type errors is saved
- **THEN** the build SHALL fail with type errors reported

#### Scenario: Node version is pinned via .nvmrc

- **WHEN** a developer runs `nvm use` in the project root
- **THEN** NVM SHALL switch to the Node.js version specified in `.nvmrc`

#### Scenario: Node version is enforced via package.json engines

- **WHEN** a developer runs `npm install` with a Node version outside the `engines` range
- **THEN** npm SHALL emit a warning about the incompatible Node version

#### Scenario: Package name matches the live domain

- **WHEN** a developer inspects `package.json`
- **THEN** the `name` field SHALL be `aine.fyi`

### Requirement: Docs directory with CIMA API reference

The repository SHALL contain a `docs/` directory with a `cima-api.md` file providing the CIMA API technical reference for contributors.

#### Scenario: Contributor finds CIMA API documentation

- **WHEN** a contributor navigates to the `docs/` directory
- **THEN** they SHALL find `cima-api.md` with the full CIMA API technical reference

#### Scenario: CIMA-API.md is no longer at the repository root

- **WHEN** a contributor looks at the repository root
- **THEN** `CIMA-API.md` SHALL NOT be present at the root level

### Requirement: No internal design doc at root

The repository root SHALL NOT contain `IDEA.md`. Internal design notes are superseded by the OpenSpec specs and README.

#### Scenario: IDEA.md is absent from repository root

- **WHEN** a contributor lists files at the repository root
- **THEN** `IDEA.md` SHALL NOT be present

### Requirement: Merged branches cleaned up

All local and remote git branches that have been merged into `main` SHALL be deleted. Only `main` and any active development branches SHALL remain.

#### Scenario: No merged branches remain locally

- **WHEN** `git branch --merged main` is executed locally
- **THEN** only `main` and the current development branch SHALL appear

#### Scenario: No merged branches remain on remote

- **WHEN** `git branch -r --merged origin/main` is executed
- **THEN** only `origin/main` and `origin/HEAD` SHALL appear

### Requirement: ESLint configuration

The project SHALL include ESLint with Next.js recommended rules and strict configuration.

#### Scenario: Linting catches issues

- **WHEN** `npm run lint` is executed
- **THEN** ESLint SHALL analyze source files and report violations according to the configured ruleset

### Requirement: Prettier configuration

The project SHALL include Prettier with a consistent configuration file and a `.prettierignore` excluding generated and artifact paths (`data/aine-classification.ts`, `coverage`, `playwright-report`, `test-results`) as well as dependencies, build outputs, lockfile, and public assets. The `npm run format:check` script SHALL verify formatting without writing files and exit non-zero when files are not formatted.

#### Scenario: Code formatting is enforced

- **WHEN** `npm run format` is executed
- **THEN** Prettier SHALL format all source files according to the configured rules

#### Scenario: Formatting check passes on a formatted tree

- **WHEN** `npm run format:check` is executed on a formatted tree
- **THEN** Prettier SHALL check files against the configuration without writing and exit with status 0

#### Scenario: Formatting check detects drift

- **WHEN** `npm run format:check` is executed and a tracked source file is not formatted
- **THEN** Prettier SHALL report the file and exit with a non-zero status code

#### Scenario: Generated artifacts are ignored

- **WHEN** `npm run format:check` is executed with generated files present under `.prettierignore` paths (`data/aine-classification.ts`, `coverage/`, `playwright-report/`, `test-results/`)
- **THEN** Prettier SHALL ignore those paths rather than failing on or reformatting them

### Requirement: Pre-commit hooks

The project SHALL use lint-staged to run lint and format checks on staged files before each commit. The pre-commit hook SHALL also run `npx vitest run` and `npx tsc --noEmit` to ensure tests and typechecking pass before a commit is allowed.

#### Scenario: Committing code with lint errors

- **WHEN** a developer commits code that fails ESLint checks
- **THEN** the commit SHALL be rejected

#### Scenario: Committing code with formatting issues

- **WHEN** a developer commits code with formatting inconsistencies
- **THEN** Prettier SHALL auto-format the staged files before the commit proceeds

#### Scenario: Committing code with failing tests

- **WHEN** a developer commits code that causes unit tests to fail
- **THEN** the commit SHALL be rejected

#### Scenario: Committing code with type errors

- **WHEN** a developer commits code that fails TypeScript typechecking
- **THEN** the commit SHALL be rejected

### Requirement: Vitest setup

The project SHALL have Vitest installed and configured with a `npm run test` command. The configuration SHALL use the `jsdom` environment, resolve the `@` alias to `./src`, include coverage configuration with the v8 provider, `text` and `lcov` reporters, and a minimum threshold of 80% for lines and 80% for branches. The `passWithNoTests` option SHALL NOT be present in the configuration.

#### Scenario: Running tests with no test files

- **WHEN** `npm run test` is executed and no test files are found
- **THEN** Vitest SHALL fail with a non-zero exit code

#### Scenario: Running tests with passing test files

- **WHEN** `npm run test` is executed and all test files pass
- **THEN** Vitest SHALL exit with status code 0

#### Scenario: Running tests with coverage enforcement

- **WHEN** `npm run test:coverage` is executed
- **THEN** Vitest SHALL report coverage and fail if lines or branches are below 80%

### Requirement: Vercel deployment configuration

The project SHALL be configured for deployment on Vercel's free (Hobby) tier with no additional infrastructure. Configuration SHALL be version-controlled in code via `vercel.json` and `next.config.ts`. The deployment region SHALL be `cdg1` (Paris, the closest available Vercel region to Spain), ensuring all serverless functions execute close to the CIMA API data source. The Next.js build SHALL skip TypeScript checks (`typescript.ignoreBuildErrors: true`) since these are enforced by the CI pipeline. Note: Next.js 16 no longer runs ESLint during builds, so `eslint.ignoreDuringBuilds` is unnecessary. The project SHALL also have Web Analytics enabled, either via the Vercel Dashboard or the `vercel analytics enable` CLI command.

#### Scenario: Deploying to Vercel

- **WHEN** the project is pushed to the main branch of a connected repository
- **THEN** Vercel SHALL build and deploy the application automatically to the `cdg1` region

#### Scenario: Vercel build optimization

- **WHEN** Vercel runs `next build`
- **THEN** the build SHALL skip TypeScript type checking, relying on CI for quality enforcement (ESLint is not run by Next.js 16 builds by default)

#### Scenario: Configuration is version-controlled

- **WHEN** a developer clones the repository
- **THEN** the Vercel region configuration and build optimizations SHALL be present in `vercel.json` and `next.config.ts`

#### Scenario: Web Analytics is enabled on the project

- **WHEN** the Vercel project is deployed
- **THEN** Web Analytics SHALL be enabled and collecting page view and visitor data

#### Scenario: Analytics data is available in Vercel Dashboard

- **WHEN** a user visits the site after deployment
- **THEN** page views, visitors, referrers, and demographics SHALL be visible in the Vercel project's Web Analytics dashboard

### Requirement: Vercel Analytics component in root layout

The application SHALL render the `<Analytics />` component from `@vercel/analytics/react` inside the root layout's `<body>` element, after `{children}`, to enable cookieless traffic tracking on all pages.

#### Scenario: Analytics component is present in root layout

- **WHEN** the root layout renders
- **THEN** the `<Analytics />` component SHALL be rendered inside `<body>` after `{children}`

#### Scenario: No cookie consent banner is shown

- **WHEN** a user visits any page on the site
- **THEN** no cookie consent dialog or banner SHALL be displayed, as Vercel Analytics does not use cookies

### Requirement: Vercel Analytics package dependency

The `@vercel/analytics` package SHALL be listed as a production dependency in `package.json`.

#### Scenario: Package is installed as a production dependency

- **WHEN** `npm install` is run
- **THEN** `@vercel/analytics` SHALL be present in `dependencies` (not `devDependencies`) in `package.json`

### Requirement: GitHub branch protection enforcement

The `main` branch SHALL require the `check` CI job to pass before merging. This ensures code quality is enforced at the PR level, not at the Vercel build level.

#### Scenario: PR with failing CI cannot merge

- **WHEN** a pull request has a failing `check` status check
- **THEN** GitHub SHALL prevent the pull request from being merged

#### Scenario: PR with passing CI can merge

- **WHEN** a pull request has a passing `check` status check
- **THEN** GitHub SHALL allow the pull request to be merged

### Requirement: Vercel output directory is gitignored

The `.vercel/` directory SHALL remain in `.gitignore` to prevent committing local Vercel configuration and project metadata.

#### Scenario: Running vercel pull locally

- **WHEN** a developer runs `vercel pull` locally
- **THEN** the `.vercel/` directory SHALL be created locally but SHALL NOT be tracked by git

### Requirement: README.md exists at project root

A `README.md` file SHALL exist at the project root containing the following sections in order: project description with live URL, color-coded risk indicator legend, data freshness indicator, legal disclaimer, and a development setup section at the end.

#### Scenario: Visitor opens the repository

- **WHEN** a visitor navigates to the repository on GitHub
- **THEN** GitHub SHALL render the README.md on the repository landing page

### Requirement: Project description with live URL

The README SHALL contain a project description section that explains the application identifies whether commercial medications contain NSAID (AINE) compounds by querying the CIMA API, displays the result via a color-coded risk indicator, and links to the live deployment at **aine.fyi**.

#### Scenario: New visitor reads the project description

- **WHEN** a new visitor reads the project description
- **THEN** they SHALL understand the app's purpose and see a link to the live site at aine.fyi

### Requirement: Data freshness indicator

The README SHALL include a line showing when the principios activos classification was last updated, using the format `<!-- last-updated: YYYY-MM-DD -->` as an HTML comment alongside a human-readable date string. This line SHALL be automatically maintained by the generation script.

#### Scenario: Visitor checks data freshness

- **WHEN** a visitor reads the data freshness line
- **THEN** they SHALL see the date the principios activos list was last updated

#### Scenario: Generation script updates the freshness marker

- **WHEN** the `generate-aines` script runs
- **THEN** it SHALL update the `<!-- last-updated -->` HTML comment and the human-readable date string in `README.md` with the current date

### Requirement: Development Setup section

The README SHALL contain a `Development Setup` section (at the end of the document) with prerequisites (Node.js version), installation steps (`npm install`), the command to start the dev server (`npm run dev`), available scripts, and tech stack overview.

#### Scenario: Developer clones the repo and follows instructions

- **WHEN** a developer clones the repository and follows the Development Setup section
- **THEN** they SHALL be able to run the application locally on `npm run dev`

### Requirement: Available scripts documentation

The README SHALL list all npm scripts from `package.json` (`dev`, `build`, `start`, `lint`, `format`, `test`) with a one-line description for each, inside the Development Setup section.

#### Scenario: Developer looks up available commands

- **WHEN** a developer reads the scripts section
- **THEN** they SHALL know what each npm script does without opening `package.json`

### Requirement: Tech stack overview

The README SHALL list the key technologies: Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, Vitest, and the CIMA API, inside the Development Setup section.

#### Scenario: Developer reviews dependencies

- **WHEN** a developer reads the tech stack section
- **THEN** they SHALL know the primary frameworks and libraries used in the project

### Requirement: Legal disclaimer

The README SHALL include a disclaimer stating the application is an informational tool based on public data and does not replace professional medical advice.

#### Scenario: User sees medical disclaimer

- **WHEN** a user reads the disclaimer section
- **THEN** they SHALL be informed that the tool does not substitute professional medical consultation

### Requirement: No hardcoded secrets or tokens in source code

The source code in `src/`, `scripts/`, `data/`, and configuration files SHALL NOT contain hardcoded secrets, API keys, tokens, or passwords. Any sensitive values MUST be loaded from environment variables or external configuration.

#### Scenario: Source code scan finds no secrets

- **WHEN** the codebase is scanned with a pattern matching common secret formats (token, secret, password, api_key, api.key)
- **THEN** no hardcoded sensitive values SHALL be found in source or config files

#### Scenario: Hardcoded HTTPS URLs are only public endpoints

- **WHEN** the codebase is scanned for hardcoded `https://` URLs
- **THEN** all found URLs SHALL be either the CIMA API public endpoint (`cima.aemps.es`) or other known public resources — no internal or authenticated endpoints

### Requirement: Gitignore covers sensitive patterns

The `.gitignore` file SHALL include patterns that prevent sensitive files from being committed: `.env*` (environment files), `*.pem` (certificate/key files), `/coverage` (coverage output), `.vercel` (Vercel local config), and `*.tsbuildinfo` (TypeScript build artifacts).

#### Scenario: Environment files are ignored

- **WHEN** a developer creates a `.env` or `.env.local` file
- **THEN** git SHALL NOT track the file

#### Scenario: PEM key files are ignored

- **WHEN** a developer adds a `.pem` file to the project directory
- **THEN** git SHALL NOT track the file

#### Scenario: Existing gitignore patterns are verified present

- **WHEN** `.gitignore` is reviewed
- **THEN** it SHALL contain patterns for `.env*`, `*.pem`, `/coverage`, `.vercel`, and `*.tsbuildinfo`

### Requirement: Project favicon and icon metadata

The application SHALL serve project-specific icons at `/favicon.ico` (multi-size ICO) and `/icon.svg` (SVG) and SHALL declare them in root layout metadata so browser tabs on home and results pages show the project icon.

#### Scenario: Favicon.ico serves the project ICO

- **WHEN** a client requests `/favicon.ico`
- **THEN** the response SHALL be HTTP 200 with image content type and bytes matching the project ICO
- **AND** it SHALL NOT be the default create-next-app/Vercel icon

#### Scenario: SVG icon is served

- **WHEN** a client requests `/icon.svg`
- **THEN** the response SHALL be HTTP 200 with `image/svg+xml` content matching the project SVG icon

#### Scenario: Icon links are declared on home and results states

- **WHEN** the home page or a results state renders
- **THEN** the document head SHALL declare icon links for `/icon.svg` and `/favicon.ico`

### Requirement: Unused default create-next-app assets removed

The repository SHALL NOT retain unused create-next-app default assets. The default favicon SHALL be replaced by project icon assets and unused default `public/*.svg` files SHALL be removed.

#### Scenario: Default assets are absent

- **WHEN** the repository is inspected
- **THEN** `src/app/favicon.ico`, `public/next.svg`, `public/vercel.svg`, `public/globe.svg`, `public/file.svg`, and `public/window.svg` SHALL be absent
- **AND** `public/icon.svg` and `public/favicon.ico` SHALL be present

### Requirement: Site metadata and social preview

The application SHALL set `metadataBase` to `https://aine.fyi` and emit canonical, robots, Open Graph, and Twitter card metadata with a committed 1200×630 PNG preview image at `/og-image.png` on the home page.

#### Scenario: Production metadata base and canonical link

- **WHEN** the root layout generates metadata or the home page `/` renders
- **THEN** `metadataBase` SHALL resolve to `https://aine.fyi`
- **AND** the document head SHALL contain `<link rel="canonical" href="https://aine.fyi">`

#### Scenario: Robots and social tags are emitted

- **WHEN** the home page `/` renders
- **THEN** the head SHALL contain a robots meta with `index, follow`
- **AND** Open Graph tags SHALL include `og:url` `https://aine.fyi`, `og:type` `website`, `og:site_name` from `app.title`, and `og:image` `https://aine.fyi/og-image.png` with width 1200 and height 630
- **AND** Twitter tags SHALL include `twitter:card` `summary_large_image` and `twitter:image` `https://aine.fyi/og-image.png`

#### Scenario: Social preview image is served

- **WHEN** a client requests `/og-image.png`
- **THEN** the response SHALL be HTTP 200 with an image/png content type and bytes matching the committed `public/og-image.png`
- **AND** its PNG IHDR dimensions SHALL be 1200×630

### Requirement: Web app manifest and icons

The application SHALL serve a committed web app manifest at `/manifest.webmanifest`, link it from the document head, and provide committed 192×192 and 512×512 PNG icons referenced by the manifest.

#### Scenario: Manifest is served and linked

- **WHEN** the home page `/` renders and a client requests `/manifest.webmanifest`
- **THEN** the head SHALL contain `<link rel="manifest" href="/manifest.webmanifest">`
- **AND** the response SHALL be HTTP 200 JSON with `name`, `short_name`, `description`, `start_url` `/`, `display` `standalone`, `theme_color`, `background_color`, and an `icons` array

#### Scenario: Manifest icons exist at declared sizes

- **WHEN** a client requests `/icon-192.png` and `/icon-512.png`
- **THEN** each response SHALL be HTTP 200 image/png with bytes matching the committed `public/` files
- **AND** their PNG IHDR dimensions SHALL be 192×192 and 512×512 respectively
- **AND** the manifest icons SHALL declare those sizes and `image/png` types
