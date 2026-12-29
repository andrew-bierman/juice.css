<p align="center">
  <img src="https://em-content.zobj.net/source/apple/391/beverage-box_1f9c3.png" width="120" alt="juice.css logo">
</p>

<h1 align="center">juice.css</h1>

<p align="center">
  <strong>Drop-in CSS to make simple websites look beautiful.</strong><br>
  Apple-inspired styling for semantic HTML. No classes required.
</p>

<p align="center">
  <a href="https://github.com/andrew-bierman/juice.css/releases"><img src="https://img.shields.io/github/v/release/andrew-bierman/juice.css?style=flat-square" alt="Release"></a>
  <a href="https://github.com/andrew-bierman/juice.css/blob/main/LICENSE"><img src="https://img.shields.io/github/license/andrew-bierman/juice.css?style=flat-square" alt="License"></a>
  <a href="https://www.jsdelivr.com/package/gh/andrew-bierman/juice.css"><img src="https://img.shields.io/jsdelivr/gh/hm/andrew-bierman/juice.css?style=flat-square" alt="jsDelivr hits"></a>
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square" alt="Zero dependencies">
</p>

<p align="center">
  <a href="https://juice-css.pages.dev/">Live Demo</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#theming">Theming</a> ·
  <a href="#accessibility">Accessibility</a> ·
  <a href="#opt-in-primitives">Primitives</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

---

## Features

| Feature | Description |
|---------|-------------|
| **Classless** | Just write semantic HTML — no classes required |
| **Dark Mode** | Automatic light/dark theme via `prefers-color-scheme`, native `color-scheme`, and `data-theme` overrides |
| **Accessible** | `:focus-visible` keyboard rings, `prefers-reduced-motion`, `forced-colors`, print styles, and opt-in screen-reader helpers |
| **Logical & RTL-Ready** | CSS logical spacing, borders, and alignment for seamless LTR/RTL rendering |
| **Responsive** | Looks great on mobile, tablet, and desktop with 44px minimum touch targets |
| **Lightweight** | ~20KB minified (auto theme), ~16.5KB for standalone light or dark |
| **Customizable** | Override typography, spacing, layout, motion, shadows, or colors via CSS custom properties |

## Quick Start

Add one line to your `<head>`:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/andrew-bierman/juice.css@0.0.2/out/juice.min.css">
```

That's it! Your HTML is now styled.

### Theme Options

| Theme | File | Description |
|-------|------|-------------|
| **Auto** | `juice.min.css` | Switches light/dark with system preference + `data-theme` overrides |
| **Light** | `juice-light.min.css` | Always light theme with full design tokens |
| **Dark** | `juice-dark.min.css` | Always dark theme with full design tokens |

> Unminified versions are also available without `.min` for debugging.

### Manual & Scoped Theme Switching

When using `juice.css` / `juice.min.css`, force a theme on `<html>` or scope any container subtree using `data-theme`:

```html
<!-- Force dark mode for the entire document -->
<html lang="en" data-theme="dark">

<!-- Or scope a single dark section inside a light page -->
<section data-theme="dark">
  <h2>Dark Callout</h2>
  <p>Inherits dark colors and native dark color-scheme automatically.</p>
</section>
```

## What Gets Styled?

juice.css styles all semantic HTML elements:

- **Typography** - Headings (`text-wrap: balance`), paragraphs (`text-wrap: pretty`), links, lists, blockquotes, definition lists
- **Forms** - Inputs, buttons, selects (with RTL arrow positioning), textareas, checkboxes, radios, range sliders, color pickers, `[aria-invalid="true"]` / `:user-invalid` validation rings
- **Tables** - Responsive horizontal scroll on small viewports with hover states
- **Code & Inline** - Inline code, keycap `<kbd>`, `<samp>`, `<var>`, `<q>` typographic quotes, `<abbr>`, `<mark>`, `<del>`/`<ins>`
- **Media** - Responsive images, figures, figcaptions, videos
- **Interactive** - Apple-style `<details>`/`<summary>` accordions, `<dialog>` with backdrop blur, `<progress>`, and `<meter>`
- **Print** - Dedicated `@media print` styles using `--print-*` tokens

## Accessibility

juice.css bakes accessibility into the default stylesheet (see [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) for the full guide):

- **Keyboard Focus (`:focus-visible`)**: High-visibility Apple-blue focus rings on links, buttons, `<summary>`, `[tabindex]`, and form controls, plus transparent outlines for Windows High Contrast mode.
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: Automatically disables smooth scrolling and collapses transition/animation durations.
- **Forced Colors (`forced-colors: active`)**: Restores explicit control borders and `Highlight` focus outlines when OS high-contrast mode strips shadows and backgrounds.
- **Native `color-scheme` & `accent-color`**: Scrollbars, date pickers, checkboxes, and radios automatically match the active theme and Apple blue accent.
- **Form Validation States**: Semantic `[aria-invalid="true"]` and `:user-invalid` inputs display an error ring using `--error`, and `[aria-busy="true"]` sets a progress cursor.
- **Touch Targets**: Interactive controls default to the 44px Apple HIG minimum (`--tap-target-min`).

## Opt-In Primitives

juice.css remains 100% classless by default, while offering a tiny set of semantic `data-*` attributes (with optional class aliases) for common accessibility and layout needs:

| Primitive | Attribute / Class | Purpose |
|-----------|-------------------|---------|
| **Visually Hidden** | `data-visually-hidden`, `.sr-only`, `.visually-hidden` | Hide visually while keeping accessible to screen readers |
| **Focusable Hidden** | `data-visually-hidden="focusable"`, `.sr-only-focusable` | Reveal visually when focused |
| **Skip Link** | `.skip-link` | Floating skip-to-content link revealed on keyboard focus |
| **Container** | `data-container` (`narrow` \| `wide`), `.container` | Enables `container-type: inline-size` with configurable max-width (`--measure` / `--content-max-width` / `--content-max-width-wide`) |
| **Vertical Stack** | `data-stack`, `.stack` | Flex column layout spaced by `--stack-gap` (default `--space-4`) |
| **Inline Cluster** | `data-cluster`, `.cluster` | Wrapping horizontal flex group spaced by `--cluster-gap` (default `--space-3`) |

```html
<a href="#main" class="skip-link">Skip to main content</a>

<main id="main" data-container="narrow" data-stack>
  <h1>Article Title</h1>
  <div data-cluster>
    <button type="button">Primary</button>
    <a href="#details">Learn more</a>
  </div>
</main>
```

## Theming

Customize any aspect with CSS variables:

```css
:root {
  --links: #ff2d55;
  --button-base: #ff2d55;
  --content-max-width: 960px;
  --background: #fafafa;
}
```

<details>
<summary><strong>View all CSS variables</strong></summary>

```css
:root {
  /* Font Families */
  --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "Roboto", "Helvetica Neue", Arial, sans-serif;
  --font-mono: "SF Mono", Monaco, "Cascadia Code", "Roboto Mono", monospace;

  /* Layout & Containers */
  --content-max-width: 800px;
  --content-max-width-wide: 1200px;
  --content-padding: var(--space-5);
  --measure: 65ch;
  --dialog-max-width: 500px;

  /* Spacing Scale (4px base) */
  --space-0: 0;
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-7: 1.75rem;
  --space-8: 2rem;
  --space-9: 2.1875rem;
  --space-10: 2.5rem;
  --space-12: 3rem;

  /* Radius, Borders, Touch & Focus */
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-full: 9999px;
  --border-thin: 0.5px;
  --border-base: 1px;
  --tap-target-min: 44px;
  --focus-ring-width: 3px;
  --focus-ring-offset: 2px;

  /* Motion */
  --animation-duration-fast: 0.1s;
  --animation-duration: 0.15s;
  --animation-duration-slow: 0.3s;
  --animation-easing: ease;

  /* Backgrounds (Light defaults) */
  --background-body: #ffffff;
  --background: #f5f5f7;
  --background-alt: #ffffff;

  /* Text */
  --text-main: #1d1d1f;
  --text-bright: #000000;
  --text-muted: #86868b;

  /* Interactive */
  --links: #007aff;
  --focus: rgba(0, 122, 255, 0.4);
  --selection: rgba(0, 122, 255, 0.2);

  /* Buttons */
  --button-base: #007aff;
  --button-hover: #0051d5;
  --button-text: #ffffff;

  /* Forms */
  --form-text: #1d1d1f;
  --form-placeholder: #86868b;
  --border: #d2d2d7;

  /* Code */
  --code: #1d1d1f;
  --code-bg: #f5f5f7;

  /* Elevation & Overlays */
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.16);
  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.12);
  --shadow-lg: 0 10px 40px rgba(0, 0, 0, 0.2);
  --backdrop: rgba(0, 0, 0, 0.5);

  /* Semantic */
  --success: #34c759;
  --warning: #ff9500;
  --error: #ff3b30;
  --variable: #34c759;

  /* Print */
  --print-bg: #ffffff;
  --print-text: #000000;
  --print-border: #000000;
  --print-alt-bg: #f2f2f2;
  --print-link: #0000ff;
}
```

</details>

## Documentation

- [Architecture & Build Pipeline](docs/ARCHITECTURE.md) — Modular token architecture, bundle composition, CSS minifier guarantees, and test layers.
- [Accessibility Guide](docs/ACCESSIBILITY.md) — Keyboard focus, reduced motion, forced colors, screen-reader helpers, and print styling.

## Browser Support

| Browser | Support |
|---------|---------|
| Chrome | Last 2 versions |
| Firefox | Last 2 versions |
| Safari | Last 2 versions |
| Edge | Last 2 versions |
| Mobile | iOS Safari, Chrome Android |

## Development

```bash
# Clone
git clone https://github.com/andrew-bierman/juice.css.git
cd juice.css

# Install
bun install

# Install Playwright browsers (required for browser tests)
bun run playwright:install

# Dev server with hot reload
bun dev

# Build distribution CSS (out/) and demo site (dist/)
bun run build

# Run fast unit & CSS architecture tests (no browser required)
bun test tests/build-utils.test.ts tests/css-architecture.test.ts

# Run full test suite (requires dev server on port 3000)
bun run test
```

## Credits

- [water.css](https://github.com/kognise/water.css) - The OG classless CSS framework
- [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) - Design inspiration
- [Bun](https://bun.sh) - Build tooling

## License

MIT © [Andrew Bierman](https://github.com/andrew-bierman)
