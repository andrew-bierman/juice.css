# Architecture & Build Pipeline

`juice.css` is structured as a zero-dependency, modular stylesheet built with Bun's native APIs.

## Source Layering (`src/lib/`)

The framework is split into four focused stylesheets so shared design tokens are never duplicated or omitted across theme bundles:

| File | Responsibility |
|------|----------------|
| `src/lib/tokens.css` | Theme-agnostic foundation tokens: font stacks, iOS typography scale, line heights, spacing (`--space-0`..`--space-12`), layout/container widths, radii, border widths, touch targets, focus ring sizing, motion durations, z-index scale, and print palette. |
| `src/lib/variables-light.css` | Light theme color palette, elevation shadows, dialog backdrop, light select arrow SVG, and `color-scheme: light`. |
| `src/lib/variables-dark.css` | Dark theme color palette, elevation shadows, dialog backdrop, dark select arrow SVG, and `color-scheme: dark`. Must maintain 100% custom property key parity with `variables-light.css`. |
| `src/lib/base.css` | Semantic HTML element styling, CSS logical properties for RTL support, opt-in accessibility & container layout primitives, and `@media` rules (`prefers-reduced-motion`, `forced-colors`, `print`, responsive tables). |

### Why `tokens.css` Is Separate

Previously, design tokens lived inside `variables-light.css`. That caused two problems:

1. Standalone `out/juice-dark.css` omitted all typography, spacing, border-radius, and motion variables.
2. `[data-theme="light"]` duplicated every static design token inside `out/juice.css` and `src/demo/theme-overrides.css`.

Separating `tokens.css` guarantees every build (`juice.css`, `juice-light.css`, `juice-dark.css`, and dev mode via `src/demo/juice-dev.css`) gets identical design tokens while keeping `variables-light.css` and `variables-dark.css` symmetric and strictly color/scheme-focused.

## Bundle Composition (`scripts/build.ts` & `scripts/build-utils.ts`)

Pure CSS composition, validation, and minification helpers live in `scripts/build-utils.ts`, while `scripts/build.ts` orchestrates I/O and demo bundling:

| Output Artifact | Composition | Committed? |
|-----------------|-------------|------------|
| `out/juice.css` | `tokens.css` + `variables-light.css` + `@media (prefers-color-scheme: dark)` (`variables-dark.css`) + `[data-theme="light"]` + `[data-theme="dark"]` + `base.css` | Yes (CDN) |
| `out/juice-light.css` | `tokens.css` + `variables-light.css` + `base.css` | Yes (CDN) |
| `out/juice-dark.css` | `tokens.css` + `variables-dark.css` + `base.css` | Yes (CDN) |
| `out/juice*.min.css` | Tokenizer-minified equivalents of the three bundles above | Yes (CDN) |
| `src/demo/theme-overrides.css` | `[data-theme="light"]` + `[data-theme="dark"]` overrides for `bun dev` | Yes |
| `dist/*` | Bundled demo site with versioned `index.html` and hashed assets | No (gitignored) |

### Build-Time Safety Checks

Before writing any artifact to disk, `scripts/build.ts` enforces:

1. **Package version validation**: `package.json` must contain a non-empty `version` string before `{{VERSION}}` injection.
2. **Theme token parity (`validateThemeParity`)**: Fails the build if any `--*` custom property exists in only one of `variables-light.css` or `variables-dark.css`.
3. **`:root` selector integrity (`toDataTheme`)**: Transforms `:root` outside comments and strings and throws if a theme file lacks a `:root` block.
4. **Structural CSS validation (`validateCSS`)**: Verifies every raw and minified output is non-empty with balanced `{}`, `()`, and `[]`, and no unclosed strings or block comments.

### Tokenizer-Aware CSS Minifier (`minifyCSS`)

Regex-only CSS minifiers corrupt valid modern CSS. `minifyCSS` uses a lightweight state machine with block and parenthesis context stacks to guarantee:

- Quoted strings (`"..."`, `'...'`) and backslash escapes (such as typographic `quotes: "\201C" "\201D"`) are copied verbatim.
- Data URIs and unquoted `url(...)` values are never mangled.
- Required whitespace around `+` and `-` inside `calc()`, `min()`, `max()`, and `clamp()` (including nested `var()` calls) is preserved.
- Descendant combinator spaces before pseudo-classes (`nav :focus-visible`, `form :is(input, select)`) are preserved, while declaration colons (`color:var(--text-main)`) and media feature colons (`(max-width:600px)`) are compacted.
- Spaces between at-rule keywords (`@media`, `and`, `not`, `or`) and opening parentheses are preserved.

## Logical Properties & Internationalization

`base.css` uses CSS logical properties (`margin-block`, `margin-inline`, `padding-inline-start`, `padding-inline-end`, `border-inline-start`, `border-block-start`, `border-block-end`, `text-align: start`, `inset-block-start`, `inset-inline-start`) plus `select:dir(rtl)` so right-to-left documents mirror spacing, blockquote accents, definition lists, dropdown arrows, and skip links automatically while resolving identically to physical properties in LTR documents.

## Testing Strategy

Tests are organized into two layers:

1. **Fast Unit & Architecture Tests** (no browser required, ~100ms):
   - `tests/build-utils.test.ts`: Unit tests and golden snapshot fixtures for `minifyCSS`, `validateCSS`, `toDataTheme`, `validateThemeParity`, `extractVarUsages`, `composeDistributionCSS`, and `injectVersion`.
   - `tests/css-architecture.test.ts`: Static verification of source CSS syntax, light/dark parity, zero unresolved `var(--*)` references in `base.css`, standalone dark token completeness, `out/` freshness, and accessibility/layout primitive presence.
2. **Integration & Browser Tests** (Playwright + Chromium against `bun dev`):
   - `tests/build.test.ts`: End-to-end `bun run build` verification.
   - `tests/apple-design.test.ts`, `tests/css-best-practices.test.ts`, `tests/semantic-html.test.ts`, `tests/interactive-elements.test.ts`, `tests/responsive.test.ts`, `tests/visual.test.ts`: Computed style, contrast, focus, interaction, theme switching, and responsive layout verification across mobile, tablet, and desktop viewports.
