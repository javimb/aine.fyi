## ADDED Requirements

### Requirement: Site metadata and social preview

The application SHALL set `metadataBase` to `https://aine.fyi` and emit canonical, robots, Open Graph, and Twitter card metadata with a committed 1200×630 PNG preview image at `/og-image.png` on the home page.

#### Scenario: Production metadata base and canonical link

- **WHEN** the root layout generates metadata or the home page `/` renders
- **THEN** `metadataBase` SHALL resolve to `https://aine.fyi`
- **AND** the document head SHALL contain `<link rel="canonical" href="https://aine.fyi/">`

#### Scenario: Robots and social tags are emitted

- **WHEN** the home page `/` renders
- **THEN** the head SHALL contain a robots meta with `index, follow`
- **AND** Open Graph tags SHALL include `og:url` `https://aine.fyi/`, `og:type` `website`, `og:site_name` from `app.title`, and `og:image` `https://aine.fyi/og-image.png` with width 1200 and height 630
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
