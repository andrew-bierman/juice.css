# Accessibility Guide

`juice.css` is designed so plain semantic HTML meets modern WCAG accessibility practices out of the box, without adding class clutter.

## Keyboard Navigation & Focus Indicators

- **Form Controls (`input`, `select`, `textarea`)**: Display a 3px Apple-blue focus ring (`var(--focus-ring-width)` and `var(--focus)`) on `:focus`, paired with `outline: 2px solid transparent` on `:focus-visible` so Windows High Contrast / Forced Colors mode renders a crisp system focus indicator even when box-shadows are stripped.
- **Buttons, Links, `<summary>`, and `[tabindex]`**: Use `:focus-visible` with `outline: var(--focus-ring-width) solid var(--focus)` and `outline-offset: var(--focus-ring-offset)` so keyboard users get unmistakable focus rings without noisy focus outlines on mouse clicks.
- **Anchor Target Clearance**: Headings and `[id]` elements apply `scroll-margin-top: var(--space-6)` so in-page jump links do not land flush against the top edge of the viewport.

### Skip-to-Content Link

Add a skip link as the first focusable child of `<body>` to let keyboard and screen-reader users jump past navigation:

```html
<body>
  <a href="#main" class="skip-link">Skip to main content</a>
  <header>...</header>
  <main id="main">...</main>
</body>
```

`.skip-link` stays off-screen until focused via keyboard (`Tab`), then slides into the top-start corner above page content (`z-index: var(--z-tooltip)`).

## Screen-Reader Utilities

Use either semantic `data-*` attributes or standard class aliases to provide assistive text without altering visual layout:

```html
<!-- Always visually hidden, announced by screen readers -->
<span class="sr-only">Opens in a new tab</span>
<span class="visually-hidden">Required field</span>
<span data-visually-hidden>Additional context</span>

<!-- Visually hidden until focused -->
<a href="#filters" class="sr-only sr-only-focusable">Jump to filters</a>
<a href="#filters" data-visually-hidden="focusable">Jump to filters</a>
```

## Motion Sensitivity (`prefers-reduced-motion`)

When a visitor enables "Reduce motion" in their operating system (`@media (prefers-reduced-motion: reduce)`):

- `--animation-duration-fast`, `--animation-duration`, and `--animation-duration-slow` collapse to `0.01ms`.
- `html { scroll-behavior: auto; }` disables smooth scrolling.
- Global transition and animation durations collapse to `0.01ms` (`animation-iteration-count: 1`).

## High Contrast & Forced Colors (`forced-colors: active`)

When Windows High Contrast or another forced-colors environment is active:

- Borderless inputs, selects, buttons, textareas, and dialogs automatically gain a `1px solid ButtonText` border so interactive boundaries stay visible.
- All interactive `:focus-visible` states switch to `outline: 2px solid Highlight`.

## Native Color Scheme & Accent Integration

- `variables-light.css` declares `color-scheme: light` and `variables-dark.css` declares `color-scheme: dark`.
- `html` sets `accent-color: var(--links)`.
- Native controls (checkboxes, radio buttons, date/time pickers, scrollbars) automatically adapt to light mode, dark mode, and manual `[data-theme="light"]` / `[data-theme="dark"]` overrides.

## Semantic Form States

No custom classes are needed to communicate validation or loading state:

```html
<label for="email">Email</label>
<input id="email" type="email" aria-invalid="true" aria-describedby="email-error" />
<small id="email-error">Please enter a valid email address.</small>

<button type="submit" aria-busy="true">Saving…</button>
```

- `[aria-invalid="true"]` and `:user-invalid` render a subtle `--error` ring around the field.
- `[aria-busy="true"]` applies `cursor: progress`.
- `:disabled` controls reduce opacity to `0.5` and apply `cursor: not-allowed`.

## Touch Targets & Contrast

- **Minimum Touch Target**: Buttons, inputs, selects, and textareas default to `min-height: var(--tap-target-min)` (`44px`), aligning with Apple HIG and exceeding WCAG 2.5.8 target size requirements.
- **Color Contrast**: Body text (`#1d1d1f` on `#f5f5f7` in light mode; `#f5f5f7` on `#1c1c1e` in dark mode) exceeds 15:1 contrast, well above WCAG AAA (7:1).

## Print Styles (`@media print`)

Printing a `juice.css` page automatically switches to high-contrast ink-friendly colors (`--print-bg`, `--print-text`, `--print-border`, `--print-alt-bg`, `--print-link`), removes viewport max-width constraints, underlines links, prevents awkward page breaks inside code blocks, figures, blockquotes, and table rows, and hides `.skip-link` and closed `<dialog>` elements.
