## ADDED Requirements

### Requirement: Callout, muted text, and overlay button contrast

The `:root` callout tokens SHALL be `--callout: oklch(0.52 0.14 75)`, `--callout-bg: oklch(0.97 0.02 75)`, and `--callout-border: oklch(0.52 0.14 75)` so disclaimer callout text meets WCAG 2.1 AA contrast against its background. The `--muted-foreground` token SHALL be `oklch(0.50 0.01 255)` so muted text and neutral active-ingredient pills meet WCAG 2.1 AA contrast against `--muted` and `--background`. On the scanner overlay's black backdrop, permission-denied action buttons SHALL render legible text with at least 4.5:1 contrast against their respective rendered backgrounds.

#### Scenario: Disclaimer callout meets WCAG 2.1 AA contrast

- **WHEN** the disclaimer callout renders with `--callout` text on `--callout-bg`
- **THEN** the contrast ratio SHALL be at least 4.5:1 for normal text

#### Scenario: Muted foreground meets WCAG 2.1 AA contrast

- **WHEN** muted text or a neutral CompoundPill renders with `--muted-foreground` on `--muted` or `--background`
- **THEN** the contrast ratio SHALL be at least 4.5:1 for normal text

#### Scenario: Scanner overlay permission-denied buttons are legible

- **WHEN** the scanner overlay shows the permission-denied state on its black backdrop
- **THEN** the dismiss and retry buttons SHALL render text with at least 4.5:1 contrast against their respective rendered backgrounds

---

## MODIFIED Requirements

### Requirement: Status color tokens

The `:root` CSS custom properties SHALL define four status color token groups, each with a main color, a background tint, and a border color. The tokens and their oklch values SHALL be:

- `--status-red`: `oklch(0.55 0.24 25)`, `--status-red-bg`: `oklch(0.97 0.03 25)`, `--status-red-border`: `oklch(0.55 0.24 25)`
- `--status-amber`: `oklch(0.52 0.14 75)`, `--status-amber-bg`: `oklch(0.97 0.02 75)`, `--status-amber-border`: `oklch(0.52 0.14 75)`
- `--status-green`: `oklch(0.50 0.15 150)`, `--status-green-bg`: `oklch(0.96 0.02 150)`, `--status-green-border`: `oklch(0.50 0.15 150)`
- `--status-yellow`: `oklch(0.52 0.13 90)`, `--status-yellow-bg`: `oklch(0.97 0.02 90)`, `--status-yellow-border`: `oklch(0.52 0.13 90)`

These tokens SHALL also be mapped to Tailwind utility classes via the `@theme inline` block.

#### Scenario: Status red tokens are available

- **WHEN** a component applies `bg-status-red-bg` or `border-status-red-border` or `text-status-red`
- **THEN** the corresponding oklch color SHALL be applied correctly

#### Scenario: All status colors meet WCAG 2.1 AA

- **WHEN** status text is rendered on a status background
- **THEN** the contrast ratio between the status text color and the status background color SHALL be at least 4.5:1 for normal text and 3:1 for large text
