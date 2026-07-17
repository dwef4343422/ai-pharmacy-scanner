# UI/UX Design System Specification (Phase 2)

## 1. Design Philosophy
The AI Pharmacy Scanner is designed with an **"Apple-quality" UI**, prioritizing minimal aesthetics, absolute clarity, and fluid performance. Because pharmacists operate in fast-paced environments (often holding devices with one hand while handling medication), the interface is engineered for **One-Hand Usage** and high-contrast legibility.

## 2. Core UI Principles
*   **Minimalism & Whitespace:** Generous margins and paddings. Only essential information is displayed on the top level.
*   **One-Hand Usage (Thumb Zone):** Primary actions (Scan, Confirm, Navigation) are pinned to the bottom of the screen. Search bars and filters are easily reachable or pullable.
*   **Large Tap Targets:** Minimum touch target size of 56px (`h-14` in Tailwind) for buttons and inputs.
*   **Fluid Animations:** 60fps hardware-accelerated transitions using Framer Motion. Elements respond to touch with subtle scaling (`scale: 0.95`).
*   **True Dark Mode:** A deep, battery-saving dark mode (`bg-black` instead of dark gray) with elevated surfaces (`bg-zinc-900`) for depth.

## 3. Color Palette (System iOS Style)
*   **Primary:** iOS Blue (`#007AFF` / Tailwind `blue-500` to `blue-600`)
*   **Success:** System Green (`#34C759` / Tailwind `green-500`)
*   **Destructive:** System Red (`#FF3B30` / Tailwind `red-500`)
*   **Background (Light):** `zinc-50`
*   **Background (Dark):** `black`
*   **Surface (Light):** `white`
*   **Surface (Dark):** `zinc-900`
*   **Text (Light):** `zinc-900` (Primary), `zinc-500` (Secondary)
*   **Text (Dark):** `zinc-50` (Primary), `zinc-400` (Secondary)

## 4. Typography
*   **Font Family:** Inter (System San-Francisco equivalent).
*   **Headings:** `tracking-tight` with heavy font-weights (`font-semibold` or `font-bold`).
*   **Readability:** High contrast ratios.

## 5. Screen Breakdown
1.  **Splash:** Minimal animated logo presentation, seamless transition to Auth.
2.  **Login:** Clean PIN/Biometric placeholder interface. No visual clutter.
3.  **Dashboard:** At-a-glance metrics (Items Scanned, Low Stock alerts) using bento-box card layouts.
4.  **Live Scanner:** Immersive, full-screen camera view (`bg-black`). Floating, translucent bottom controls. Large shutter button.
5.  **Review Screen:** Post-scan verification. Detected items appear in a clean, scrollable list with quick +/- incrementers.
6.  **Inventory:** Searchable list of all items. Alphabetical or categorical sorting.
7.  **History & Reports:** Timeline of past scan sessions with visual diffs (Comparison).
8.  **Settings:** Simple toggles for Dark/Light mode, Haptics, and ERP integration prep.

## 6. Interaction Architecture
*   **Navigation:** A floating, translucent Bottom Tab Bar (`backdrop-blur-xl`).
*   **Modals & Sheets:** Forms (like Manual Edit) appear as bottom sheets sliding up, allowing easy dismissal via downward swiping gestures.
