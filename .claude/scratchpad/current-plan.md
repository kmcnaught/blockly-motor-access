# Plan: Settings modal — close button, Grid 3 restyle, movement radios

## Context

Three distinct but related improvements to the Settings modal (unified via `#shortcutsModal` in `test/maze-game/index.html` + behaviour in `test/maze-game/index.ts` ~lines 3570–3670 + styles in `test/maze-game/maze.css` ~lines 1298–1771).

**User's reported concerns (session 2026-10-23):**

1. **No top-right close button.** Only the footer "Close [Esc]" exists. Switch/keyboard users have to Tab/scan through every control before they can bail — adding an `×` first in order gives a fast escape path. Keep the footer Close (preserves `[Esc]` hint for keyboard discovery); the top-right `×` is redundant-by-design.

2. **Grid 3 chip feels wrong as a "mode" choice.** The three-chip segmented control implies mutual exclusion, but Grid 3 is informational — clicking it doesn't commit anything. User's instruction: keep Grid 3 **on the same line as the other two**, but style it **obviously differently** so it reads as *"a valid alternative"* (another way to drive the app) rather than *"a mutually exclusive option you can choose here"*. So: Pointer / Switches remain a 2-way toggle; Grid 3 becomes a secondary "learn-more" affordance that lives alongside them but doesn't participate in `aria-pressed` state.

3. **"Drag or click" dropdown is opaque.** User suggested radios with illustrations: Drag / Click (show connections highlighted) / Both. We don't have screenshot assets yet, so this step lays out the radio structure with image placeholder slots; real art drops in later.

**Scope**:
- `test/maze-game/index.html` — modal markup
- `test/maze-game/maze.css` — new/altered styles
- `test/maze-game/index.ts` — close handler wiring, Grid 3 chip behaviour change, select-to-radio handler change
- `test/maze-game/messages.ts` — new i18n tokens for close aria-label, option descriptions

**Out of scope**:
- Producing the illustration assets themselves (placeholders only)
- Changing the hidden `switchAccessCheckbox` contract — it stays the single source of truth for pointer-vs-switches state
- Touching other dialogs' close patterns

**Key files to read first**:
- `test/maze-game/index.html:238-440` — modal markup
- `test/maze-game/index.ts:3576-3648` — mode-selector wiring
- `test/maze-game/index.ts:2535-2546` — block-movement handler
- `test/maze-game/maze.css:1298-1771` — modal styles

---

## Step 1: Top-right `×` close button, first in scan/tab order

**Goal**: Add an `×` close button visually in the top-right of `#shortcutsModal`, positioned **first in DOM** (right after `<dialog>` open tag, before `<h2 id="shortcutsModalTitle">`), so it's the first Tab stop and the first switch-scan target when the modal opens.

**Why first in order**: switch users can hit it immediately to bail without scanning the whole modal. Keyboard users can Tab once from `autofocus` → close. Footer Close `[Esc]` stays in place as discoverable keyboard affordance.

**Implementation**:

- **HTML** (`index.html`): add directly after `<dialog id="shortcutsModal" …>`:
  ```html
  <button type="button" id="shortcutsModalCloseX"
          class="modal-close-x" aria-label="Close settings"
          data-scan-item>&times;</button>
  ```
  Place BEFORE the `<h2>` title so DOM order = first.

- **CSS** (`maze.css`): new `.modal-close-x` rule
  - `position: absolute; top: 10px; right: 10px`
  - `width/height: 32px`, square, rounded, no background by default
  - Font-size large enough that × is visually ~20px
  - `:hover`/`:focus-visible` → subtle surface tint, visible focus ring (2px outline, honours theme vars)
  - High-contrast theme: use `--on-surface` for the × glyph and `--border` for focus ring
  - Also add `padding-right: 44px` (or similar) to `.result-modal-title` within the shortcuts modal, so the title doesn't collide with the × on narrow viewports.

- **TS** (`index.ts`): wire a click handler on `#shortcutsModalCloseX` that calls the same close path the footer Close uses. Search for `shortcutsModalClose` in index.ts, add parallel handler for `shortcutsModalCloseX`.

- **Focus management**: existing `focusSelector: '#shortcutsModalClose'` focuses the footer button on open. The × is reachable one Shift-Tab back or forward via Tab wrap. Switch-scan reaches it first naturally via DOM order. **Decision**: keep `focusSelector` on footer Close so the primary action stays obvious.

**Verification**:
- Visually: modal still looks balanced with × in corner.
- Tab order: Shift+Tab from focused footer close → ×. Enter closes.
- Switch-scan: × appears as first scan target in the modal sub-scan frame.
- Esc still closes (native dialog behaviour, unchanged).

---

## Step 2: Grid 3 chip — "alternative" styling, not a mode

**Goal**: Grid 3 chip stays on the same row as Pointer / Switches, but is restyled to read as a **secondary affordance** (external info) rather than a third option in a mutual-exclusion group. Pointer / Switches retain `aria-pressed` radio-like semantics between them; Grid 3 is a plain toggle button that reveals its info panel without affecting the pointer/switches selection.

**Why**: user explicitly wants it readable as "a valid alternative, but not a mutually exclusive option you can choose here". The current implementation makes Grid 3 look like a committed mode when it isn't.

**Visual direction** (will refine in CSS):
- Visual gap / separator before Grid 3 chip.
- Grid 3 chip uses an outlined / transparent-background style instead of the solid chip look.
- Prominent ↗ external arrow icon, link-blue accent text.
- No "pressed/selected" fill colour even when its panel is open — maybe just an underline or subtle outline when active.
- Smaller perceived weight than the two real mode chips.

**Behavioural changes** (`index.ts:3611-3648`):
- Remove `aria-pressed` on Grid 3 chip (change to a plain button + separate `aria-expanded` for the panel).
- Grid 3 click: toggles visibility of `#grid3Panel` without hiding the active pointer/switches panel.
- **Layout decision**: `#grid3Panel` becomes a sibling that sits BELOW the active mode panel. Expand/collapse inline card. Keeps the existing panel structure mostly intact, no "where did my settings go" surprise.
- `syncModeUI()` narrows to `syncModeUI(mode: 'pointer' | 'switches')`. Grid 3 panel visibility managed by its own small handler.
- Checkbox-change re-sync loop (~3638): drop the `grid3Active` guard — no longer meaningful.

**Markup touches** (`index.html`):
- Keep the three buttons on the same `.mode-selector` row but add a modifier class to the Grid 3 chip (e.g. `.mode-chip--alt`) so CSS can style it distinctly.
- Grid 3 button: drop `aria-pressed`, add `aria-expanded="false"` + `aria-controls="grid3Panel"`.
- `#grid3Panel` moves outside the `.mode-panels` group so it's not sharing a slot — becomes a sibling below the active mode panel.

**Verification**:
- Clicking Pointer → Switches: the two chips toggle as before. Grid 3 doesn't visually "deselect".
- Clicking Grid 3: info panel appears below the active mode panel; pointer/switches state untouched.
- Switch-scan: all three remain reachable but behave as "two toggle + one reveal".
- Keyboard: Tab lands on each in turn; `aria-expanded` announces correctly on Grid 3.

---

## Step 3: Block-movement — radio group with image placeholder slots

**Goal**: Replace the `<select id="blockMovementSelect">` with a radio-button fieldset. Each option has a label, an image placeholder slot (empty for now; dashed-border box with asset-TBD indicator), and a short description. Options reordered to Drag → Click → Both to match the user's suggested teaching order.

**Markup** (replaces lines 275-282 of `index.html`):
```html
<fieldset class="block-movement-group">
  <legend data-msg="MAZE_SETTING_BLOCK_MOVEMENT">Rearrange blocks using</legend>

  <label class="block-movement-option" data-scan-item>
    <input type="radio" name="blockMovement" value="drag">
    <span class="bm-illustration" data-art="drag" aria-hidden="true"></span>
    <span class="bm-label" data-msg="MAZE_BLOCK_MOVEMENT_DRAG">Drag</span>
    <span class="bm-desc">Drag blocks to move them.</span>
  </label>

  <label class="block-movement-option" data-scan-item>
    <input type="radio" name="blockMovement" value="click-to-move">
    <span class="bm-illustration" data-art="click" aria-hidden="true"></span>
    <span class="bm-label" data-msg="MAZE_BLOCK_MOVEMENT_CLICK">Click</span>
    <span class="bm-desc">Click a block, then click where to drop it. Valid spots highlight.</span>
  </label>

  <label class="block-movement-option" data-scan-item>
    <input type="radio" name="blockMovement" value="both" checked>
    <span class="bm-illustration" data-art="both" aria-hidden="true"></span>
    <span class="bm-label" data-msg="MAZE_BLOCK_MOVEMENT_BOTH">Both</span>
    <span class="bm-desc">Drag, or click to move. Whichever's easier.</span>
  </label>
</fieldset>
```

**CSS**:
- `.block-movement-group` — vertical stack, consistent spacing with surrounding settings
- `.block-movement-option` — flex row (radio + illustration + label/desc stack), bordered card, clickable area the whole row, hover/focus state
- `.bm-illustration` — fixed-size box (e.g. 72×48), dashed border, muted background, placeholder label visible ("Art TBD") until real asset lands. Switch to `background-image` when assets ready — the `data-art` attribute names which asset.
- `.bm-label` — bold
- `.bm-desc` — muted/smaller

**TS** (`index.ts` ~2535-2546):
Replace select-change handler with radio-change handler. Walk `input[name="blockMovement"]`, seed from localStorage, attach change listeners that mirror the previous handler's effects (`setClickToMoveEnabled`, `setMouseDragEnabled`, `setKeepBlockOnMouse`). Boot path (~lines 870-883) also needs updating if it still touches the select.

**i18n** (`messages.ts`): existing `MAZE_BLOCK_MOVEMENT_DRAG` / `_CLICK` / `_BOTH` tokens exist with values "Drag" / "Click-to-move" / "Drag or click". For the radio labels we want shorter: "Drag" / "Click" / "Both". Options: update the token values, OR add new tokens `MAZE_BLOCK_MOVEMENT_*_SHORT`. **Decision**: update in-place (the old dropdown-style strings disappear with the dropdown). Descriptions are new — inline English for now, TODO comment to i18n later.

Run `scripts/check-i18n.ts` after to confirm no broken references.

**Verification**:
- Switching option persists to localStorage, applies correct `setClickToMoveEnabled` / `setMouseDragEnabled` values.
- Keyboard: Tab lands on radios, arrow keys cycle (native fieldset behaviour).
- Switch-scan: each option reachable, Enter commits.
- Visual: placeholders look like placeholders (not pretending to be real art); layout accommodates future image swap-in.

---

## Verification across all three steps

After all three steps land:
- Open settings modal, confirm visual balance (× top-right, title, 3-chip row with Grid 3 visually distinct, right-column still contains Appearance + keyboard reference).
- Keyboard-only tour: Esc works, Tab order sensible, no focus traps.
- Switch-scan tour (requires enabling switches mode): sub-scan frame reaches × first, cycles through chips (two toggles + one reveal), controls, footer.
- Theme coverage: light / dark / HC — × glyph legible, chip restyle legible, radio placeholders legible.
- Smoke: `npm run start:maze` boots cleanly; no console errors on modal open/close.
