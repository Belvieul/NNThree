# The Non-Negotiable Three — Product Requirements Document (PRD)

## Project Overview
"The Non-Negotiable Three" is a hyper-minimalist, local desktop execution widget built on Electron. Its sole purpose is to keep the user focused on exactly three high-priority daily actions without the visual or functional bloat of traditional productivity suites.

## Core Architectural Rules
- **100% Local Execution:** No remote APIs, analytics, sync engines, or external cloud databases.
- **Node Modules Sandbox:** All source-code processing engines must completely ignore the `node_modules` directory.
- **State Persistence:** The complete state of the application must persist seamlessly across system restarts using lightweight frontend `localStorage`.

---

## Technical Specifications & Window Geometry (`main.js`)
The application window must launch as a persistent desktop widget using the following constraints:
- **Dimensions:** Fixed resolution of `360px` width by `220px` height. Window resizing must be explicitly disabled (`resizable: false`).
- **Chrome/Decoration:** Frame-less, header-less, and borderless configuration (`frame: false`, `transparent: true`).
- **Layer Stacking:** Pinned to top-level window layer (`alwaysOnTop: true`) to maintain immediate visual feedback over full-screen IDEs and web browsers.
- **Interactivity:** The entire background area must support OS-level mouse-dragging (`-webkit-app-region: drag`) while protecting the functional input zones from accidental drag overrides (`-webkit-app-region: no-drag`).

---

## Visual Design & UI System (`index.html`)

### Color Palette & Typography
- **Background:** Low-opacity, deep matte charcoal/black (`rgba(18, 18, 18, 0.95)`) with an ultra-faint container border (`rgba(255, 255, 255, 0.05)`).
- **Accent Color:** High-contrast minimalist neon teal (`#00ffcc`) used exclusively for focused inputs and checked checkbox fill states.
- **Typography:** System sans-serif stack (`-apple-system`, `BlinkMacSystemFont`, `Segoe UI`). Font sizing must be highly disciplined, optimized for utility.

### Component Layout Hierarchy
1. **Header Zone:** A low-opacity, tracking-spaced upper metadata tag displaying "NON-NEGOTIABLE THREE" in fixed uppercase formatting.
2. **Execution Matrix:** A single vertical stack containing exactly three task items. Each row maps directly to:
   - A custom square checkbox element featuring smooth CSS color transformations on click transitions.
   - An border-free alphanumeric text input box with a subtle bottom underline that activates and turns teal upon cursor focus.
3. **Completed State:** Checking a checkbox element must instantly strike through the sibling input text field (`text-decoration: line-through`) and lower its global opacity to indicate task resolution.

---

## Data Model & Lifecycle State Engine

### LocalStorage Schema
The app tracks state via a single flat JSON object key named `nn3_state`:

```json
{
  "t1": "string (Task 1 input contents)",
  "c1": "boolean (Task 1 checkbox state)",
  "t2": "string (Task 2 input contents)",
  "c2": "boolean (Task 2 checkbox state)",
  "t3": "string (Task 3 input contents)",
  "c3": "boolean (Task 3 checkbox state)"
}