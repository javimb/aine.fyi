## ADDED Requirements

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
