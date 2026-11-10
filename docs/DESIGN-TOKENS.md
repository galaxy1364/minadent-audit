# Minadent Design Tokens & Ergonomic Standards (`DESIGN-TOKENS.md`)

Single source of truth for the Minadent clinical software design system (`artifacts/minadent`), aligned with **Apple Human Interface Guidelines (HIG)**, **Material Design 3**, **WCAG 2.2 Level AA**, and **ISO/IEC 25010**.

---

## 1. Color Palette & Clinical Semantic Tokens

| Token / Variable | Light Mode (`:root`) | Dark Mode (`.dark`) | Usage |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#f8fafc` (`slate-50`) | `#0f172a` (`slate-900`) | App shell background & splash canvas |
| `--surface-card` | `#ffffff` (`white`) | `#1e293b` (`slate-800`) | Elevated clinical cards & modals |
| `--brand-primary` | `#7c3aed` (`violet-600`) | `#a78bfa` (`violet-400`) | Brand identity & primary interactive focus |
| `--clinical-teal` | `#0d9488` (`teal-600`) | `#2dd4bf` (`teal-400`) | Clinical procedures & active patient flow |
| `--status-success` | `#059669` (`emerald-600`) | `#34d399` (`emerald-400`) | Completed treatments & settled payments |
| `--status-warning` | `#d97706` (`amber-600`) | `#fbbf24` (`amber-400`) | Pending lab orders & follow-up reminders |
| `--status-danger` | `#e11d48` (`rose-600`) | `#fb7185` (`rose-400`) | Medical alerts (allergies/MRD) & overdue debts |

---

## 2. Modular Typography Scale (Persian / Vazirmatn Optimized)

Persian script requires generous vertical breathing room (`line-height >= 1.6` for body text) and a strict minimum legibility floor.

| Token | CSS Variable | Scale | Minimum Floor | Line Height |
| :--- | :--- | :--- | :--- | :--- |
| `display` | `--text-display` | `1.95rem` | `24px` | `1.25` |
| `title-lg` | `--text-title-lg` | `1.56rem` | `20px` | `1.35` |
| `title` | `--text-title` | `1.25rem` | `18px` | `1.40` |
| `heading` | `--text-heading` | `1.125rem` | `16px` | `1.50` |
| `body` | `--text-body` | `1.0rem` | `15px–16px` | `1.65` |
| `caption` | `--text-caption` | `0.80rem` | `12px` | `1.60` |
| `micro` | `--text-micro` | `0.68rem` | `11px` (Badge/Counter only) | `1.50` |

---

## 3. Touch Target & Operatory Ergonomics (WCAG 2.2 AA & Apple HIG)

- **Primary Operatory Controls & Dock Tabs**: Minimum `48×48px` (`min-h-[48px] min-w-[48px]`, `touch-manipulation`).
- **Header & Dialog Action Buttons**: Minimum `40×40px` to `44×44px` (`min-w-[40px] min-h-[40px]` / `w-11 h-11`) with at least `6px–8px` separation between destructive actions (such as Logout) and frequent actions (such as Sync/Alarms).
- **Text Selection Policy**: `select-none` (`user-select: none`) is applied strictly to interactive chrome (buttons, tabs, badges, headers), while clinical and financial data (patient names, national IDs, phone numbers, RRN codes, Sayad IDs) remain selectable (`select-text`) for rapid copy/paste.

---

## 4. Multi-Platform Shell Architecture (PWA / Android APK / iOS WebClip)

- **Zero Global Scroll Lock with Keyboard Elasticity**: `.qbank-app-shell` locks the outer shell to `100dvh` during normal navigation, while inner panes (`.qbank-scroll-pane`) and authentication screens (`Login.tsx`) scroll smoothly along the Y-axis (`overflow-y-auto`) when the soft keyboard opens or on compact landscape viewports.
- **Orientation Freedom (WCAG 1.3.4)**: `manifest.json` specifies `"orientation": "any"`, enabling both portrait phone usage and landscape tablet/chairside monitor layouts.
- **Portal Isolation**: Every modal, drawer (`MoreDrawer`), and command overlay (`AICommandBar`) renders via `createPortal(..., document.body)` with `.app-modal-overlay`, `role="dialog"`, `aria-modal="true"`, and keyboard `Escape` dismissal.
