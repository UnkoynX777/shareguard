English | [Português (Brasil)](./DESIGN.pt-BR.md)

# Design

This page describes how ShareGuard looks and how its screens behave. The extension has three screens: the popup, the setup guide, and the settings page. All three share the tokens and components in `extension/src/ui`.

## Brand

The logo is a shield with four sound bars. The two outer bars are short and the two inner ones are tall, with a dot between them. The bars stand for the applications you hear, and the gap stands for the one that viewers do not hear.

The sources are `brand/icon.svg` for sizes from 32 pixels up and `brand/icon-small.svg` for 16 and 24 pixels, where the shield keeps two bars so it stays legible. Every PNG and the setup icon are generated from them:

```powershell
node scripts\generate-brand.mjs
```

The script writes the extension icons, the toolbar icons for each state, and `installer\shareguard.ico`. CI runs it with `--check` and fails if a generated file differs from the SVG sources. Edit the SVG, never the PNG.

| Toolbar icon | Meaning |
| --- | --- |
| Purple shield | Protection is on |
| Gray shield | Protection is off |
| Green dot | A share is running |
| Amber dot | The helper is missing, outdated, or reported an error |

When the share is muted, the icon also shows a red MUTE badge.

## Color

Colors are CSS custom properties in `extension/src/ui/tokens.css`. The light and dark themes follow the system setting through `prefers-color-scheme`. Every text color meets WCAG AA contrast, 4.5:1, on the surfaces it is used on.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--accent` | `#5b54e8` | `#8a84ff` | Switches, primary buttons, links, focus |
| `--success` | `#15803d` | `#4ade80` | Protecting, playing indicator |
| `--warning` | `#a16207` | `#fbbf24` | Reconnecting, rules not confirmed |
| `--danger` | `#c2262d` | `#f87171` | Helper missing, muted share |
| `--danger-solid` | `#c2262d` | `#dc2626` | Backgrounds behind white text, such as Blocked and Mute |
| `--text` | `#18181d` | `#ededf2` | Main text |
| `--text-muted` | `#5d5d6c` | `#a4a4b3` | Secondary text |
| `--surface` | `#ffffff` | `#18181c` | Cards |
| `--bg` | `#f7f7f9` | `#111114` | Page background |

## Type and spacing

Text uses Segoe UI Variable, which ships with Windows 11, and falls back to Segoe UI and the system font. Code and diagnostics use Cascadia Mono, then Consolas.

| Token | Size |
| --- | --- |
| `--text-xs` | 11 px, section titles and metadata |
| `--text-sm` | 12 px, secondary text |
| `--text-md` | 13 px, body |
| `--text-lg` | 15 px, status and card titles |
| `--text-xl` | 20 px, page titles |

Spacing follows a 4 pixel grid, from `--space-1` (4 px) to `--space-6` (32 px). Corners use `--radius-sm` (6 px), `--radius-md` (8 px), and `--radius-lg` (12 px).

Motion lasts 120 to 180 ms. With reduced motion turned on in Windows, transitions and the playing indicator stop.

## Popup

From top to bottom:

1. The logo and the protection switch.
2. A status card with one sentence about what is happening. Its dot is green when protecting, amber when reconnecting or when rules were not confirmed, red when the helper is missing or the share is muted, and gray when protection is off.
3. A problem banner with one action, when there is a problem. A missing helper opens the setup guide; an outdated one opens the releases page.
4. During a share, the sites receiving audio with Stop buttons, and the Mute button with its shortcut.
5. Notices about the environment, such as a Remote Desktop session.
6. Search and the profile picker, then the applications in three sections: Playing now, Blocked, and Other applications. Each row shows the application's own icon, or its first letter on a colored square when there is none, and a level meter while it makes sound. The meter is green for an allowed application and red for a blocked one, so you can see a blocked application playing without hearing it in the share.
7. Show background processes, Settings, Help, and a line of playback numbers during a share.

While the first state loads, the status and the list show placeholders. When a rule is applied, a short Rules applied message appears and is read by screen readers.

## Accessibility

- Every control is a native button or input and is reachable with Tab. Focus is always visible.
- Switches use `role="switch"` and `aria-checked`. Allowed and Blocked form a radio group: Tab reaches the selected option and the arrow keys change it.
- `/` moves to the search box. Escape clears it.
- The status card and the Rules applied message are live regions. The problem banner is an alert.
- A row keeps its focus when it moves to another section after a change.
- Color is never the only signal. Every state also has text.

## Text

All visible text is in `extension/public/_locales`, in English (`en`) and Brazilian Portuguese (`pt_BR`). The browser picks the language. A test checks that both files have the same keys and placeholders. Write short sentences that say what is happening and what to do next. Use the product names ShareGuard and ShareGuard for Windows; the word helper appears only in diagnostics.
