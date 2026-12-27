# PureChat — Design System (Master)

## Source & verification
- Skill: `ui-ux-pro-max` (`nextlevelbuilder/ui-ux-pro-max-skill`), installed in Codex and queried on the Linux build server.
- Queries run: `--design-system "AI chat desktop client developer minimal clean"`, `--domain style "swiss minimal clean grid"`, `--domain ux "contrast focus keyboard touch target"`, `--domain product`, `--domain color`, `--domain typography`, `--stack shadcn`, `--stack react`.
- Aggregator `--design-system` returned **AI-Native UI** with purple/cyan marketing palette and landing-page demo pattern. Verified fit: **partial** (it targets marketing pages, recommends AI-purple + cyan gradients, and suggests Google Fonts CDN, which conflicts with offline CSP and the user's rejection of the previous purple gradient UI).
- Selected verified alternative from `styles.csv`: **`minimalism-and-swiss-style` (Minimalism & Swiss Style)** — active, light ✓ / dark ✓, low complexity, high contrast, single accent color, grid-based, no unnecessary shadows/gradients.
- UI/UX Pro Max anti-patterns honored: no emoji icons (Lucide only), `cursor-pointer` on clickables, 150–250ms transitions, WCAG AA ≥ 4.5:1 text contrast, 2px visible focus outline (`outline-offset: 2px`), `prefers-reduced-motion`, web target ≥ 24 CSS px (controls ≥ 28–36px).

## Product principles
1. **Purity is visible**: the request body is a first-class surface, not hidden behind menus. Right-hand Request Inspector shows live preview while composing and exact last-sent payload after sending.
2. **Calm Swiss workbench**: neutral slate surfaces, hairline borders, flat single-blue accent, zero decorative gradients or purple glows. Lucian micro-interactions are retained as functional accents (theme toggle, prompt box, paper-plane send, thinking shimmer, copy-to-check, onboarding mark).
3. **Typography**: locally bundled variable fonts — `Inter Variable` (Latin/UI), `Noto Sans SC Variable` (Chinese), `JetBrains Mono Variable` (code, URLs, JSON, model IDs). Base reading text 14.5px / line-height 1.75; secondary text ≥ 11.5–12.5px at AA contrast; `letter-spacing: 0` for CJK clarity.

## Tokens (WCAG AA verified)
See `tokens.json` for exact machine-readable values.

| Role | Light | Dark |
| --- | --- | --- |
| Page / Sidebar | `#FFFFFF` / `#F8FAFC` | `#0F172A` / `#0B1120` |
| Surface / Surface 2 / Surface 3 | `#FFFFFF` / `#F8FAFC` / `#F1F5F9` | `#161E2E` / `#1E293B` / `#273449` |
| User bubble | `#F1F5F9` (border `#E2E8F0`) | `#1E293B` (border `#E2E8F0` @ 15%) |
| Ink / Ink 2 / Ink 3 | `#0F172A` / `#475569` / `#64748B` | `#F8FAFC` / `#CBD5E1` / `#94A3B8` |
| Accent (fill) / Accent ink | `#2563EB` / `#FFFFFF` (5.17:1) | `#60A5FA` / `#0F172A` (7.02:1) |
| Accent text on page (`accent-2`) | `#1D4ED8` | `#93C5FD` |
| Semantic mint / warn / danger | `#0F766E` / `#B45309` / `#DC2626` | `#34D399` / `#FBBF24` / `#F87171` |

## Geometry & layout
- Window: default 1280×840, min 960×620. Sidebar 256px (collapsible, `Ctrl+B`). Right inspector 360px (docked ≥ 1100px viewport; overlay drawer below 1100px).
- Header: 44px (`h-11`), `drag` region with `no-drag` controls and 142px right reserve for Windows caption buttons.
- Reading column: `max-width: 740px`, centered, `24px` horizontal gutters. Composer aligned to the same 740px column.
- Radius: controls `8px` (`rounded-lg`), cards/bubbles `12–16px`, dialogs `16px`. Shadows subtle and reserved for floating layers/composer.

## Keyboard map
- `Ctrl+N` new conversation · `Ctrl+K` focus conversation search · `Ctrl+B` toggle sidebar
- `Ctrl+J` toggle request inspector · `Ctrl+,` settings · `/` focus composer (when not typing)
- `Ctrl+Enter` always sends; `Enter` sends when `sendOnEnter` is enabled; `Shift+Enter` newline.
