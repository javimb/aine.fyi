## MODIFIED Requirements

### Requirement: Check job (merge gate)

The CI workflow SHALL include a `check` job that runs: Next.js build, ESLint, Prettier formatting check (`npm run format:check`), TypeScript typecheck (`tsc --noEmit`), and Vitest unit tests with coverage (enforcing 80% threshold). This job MUST pass before a pull request can be merged. This job SHALL NOT run E2E tests.

#### Scenario: All check steps pass

- **WHEN** all steps in the check job succeed
- **THEN** the check job SHALL report success and the PR SHALL be eligible for merge

#### Scenario: Coverage below threshold

- **WHEN** the Vitest coverage step reports line or branch coverage below 80%
- **THEN** the check job SHALL fail and block the PR from merging

#### Scenario: Build or typecheck fails

- **WHEN** `next build` or `tsc --noEmit` fails
- **THEN** the check job SHALL fail and block the PR from merging

#### Scenario: Formatting check fails

- **WHEN** `npm run format:check` reports a file not formatted according to Prettier
- **THEN** the check job SHALL fail and block the PR from merging
