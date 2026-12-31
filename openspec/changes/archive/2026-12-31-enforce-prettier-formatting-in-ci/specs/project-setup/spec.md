## MODIFIED Requirements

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
