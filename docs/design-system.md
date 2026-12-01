# Geolof design system

Geolof uses native CSS custom properties and CSS Modules. No utility framework, generated component library, or runtime theme package is required. The live catalog is at `/design` while running `pnpm dev` or `pnpm dev:web`; Vite excludes it from built JavaScript.

## Shared tokens

`src/styles/tokens.css` is the source of truth. It is loaded once by `global.css`; modules consume its values with `var()`. `global.css` contains only base element styles, resets, and accessibility defaults.

| Family | Purpose |
| --- | --- |
| `--palette-*` | Raw brand colors, used to define semantic tokens. |
| `--color-*` | Semantic page, surface, text, border, action, focus, and status colors. |
| `--space-*`, `--layout-*` | Spacing scale and shared content widths. |
| `--text-*`, `--weight-*`, `--leading-*` | Typography scale, emphasis, and line height. |
| `--radius-*`, `--control-height*`, `--shadow-*` | Common control sizes and surface treatment. |
| `--motion-fast`, `--focus-*`, `--layer-*` | Interaction timing, outlines, and overlay order. |

Product styles use semantic colors rather than palette entries. Red identifies lost reports, destructive actions, and validation errors; blue identifies found reports and primary actions. Status badges also include text; color is not the only cue. The supported theme is light.

### Blue brand accent

Blue is the persistent brand accent across the product, not only the found-item status. The homepage and reports directory heroes use `--gradient-hero`, anchored by `--color-heading` and `--color-primary`; navigation selection, links, focus rings, and primary buttons carry the same blue thread. Keep that accent when adding new top-level pages so orientation and primary actions feel related. Reserve red for lost items, destructive actions, and errors.

## Component contracts

- `Button` supports native buttons, router links and anchors. Actions use buttons; navigation uses links. Only native buttons accept `disabled`.
- Pair `Field` with `Input`, `Select`, or `Textarea`. `name` sets the control ID, and the field connects its label, hint, and error to the control. Keep a visible label; placeholder text is not a label.
- Reuse `Surface.module.css` for cards and other elevated panels. Page modules own page layout and padding. Use `ReportCard` for report links; its accent and media stay inside the rounded surface.
- `Badge` is for report status; `MetadataBadge` is for text such as categories. Only statuses are uppercase.
- `Notice` handles persistent inline feedback. Use `role="alert"` for newly actionable errors, not static copy. `Toast` is for short, polite status updates.

Add new variants to their component module and demonstrate meaningful states in the catalog. Use keyboard navigation to check focus and verify narrow screens before shipping.
