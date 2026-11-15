# Minadent — Locked Design System: Obsidian & Ivory Clinical Pro

**Status:** LOCKED (2026-11-15) — Mandatory across all pages, modules, drawers, modals, and mobile/desktop viewports.

## 1. Core Surface Palette
- **Light Mode (Ivory Alabaster):**
  - App Canvas (`body`, `.qbank-app-shell`): `#F7F4EE` with soft Champagne (`rgba(197, 160, 89, 0.085)`) & Clinical Emerald (`rgba(5, 150, 105, 0.065)`) radial atmosphere.
  - Card Surfaces (`.clinical-bento-card`, `.module-surface`): `linear-gradient(180deg, rgba(255, 253, 249, 0.98) 0%, rgba(248, 244, 236, 0.94) 100%)` with `1px` warm stone hairline `rgba(120, 113, 108, 0.14)` and `rounded-[22px]` squircle geometry.
- **Dark Mode (Deep Obsidian):**
  - App Canvas: `#080A0F` with Champagne Gold (`rgba(212, 175, 55, 0.07)`) & Emerald (`rgba(16, 185, 129, 0.09)`) radial depth.
  - Card Surfaces: `linear-gradient(180deg, rgba(18, 22, 31, 0.95) 0%, rgba(11, 14, 20, 0.98) 100%)` with `1px` hairline `rgba(255, 255, 255, 0.08)` (`rgba(212, 175, 55, 0.25)` on hover).

## 2. Signature Hero & Navigation Chrome
- **Command Hero & Module Headers (`Dashboard.tsx`, `ModuleHeader.tsx`):**
  - Obsidian Ink Hero surface (`#0D111A` → `#141B29`) with `1px` Champagne Gold hairline (`border-amber-400/20`) and crisp white high-contrast typography (`>= 4.5:1` WCAG 2.2 AA).
- **Mobile Floating Dock (`Layout.tsx`, `.clinical-mobile-dock`):**
  - Deep Obsidian frosted glass (`rgba(12, 15, 22, 0.95)`, `backdrop-blur(24px)`), Champagne Gold hairline (`rgba(212, 175, 55, 0.24)`), `rounded-[26px]`, and Emerald-Champagne active pill.
  - Explicit `shrink-0` bottom clearance spacer (`h-[calc(6.5rem+env(safe-area-inset-bottom,0px))]`) on mobile so no content or button is occluded behind the dock.

## 3. Mobile Ergonomics (iPhone & Android)
- **Touch Targets:** Minimum `44×44px` (`min-w-[44px] min-h-[44px] touch-manipulation`) on all interactive controls.
- **Anti-iOS-Zoom Inputs:** `text-base sm:text-xs` (`>= 16px` on mobile) on `<input>` and `<select>` controls.
- **Safe Areas:** `pt-safe`, `pb-safe`, `px-safe` (`env(safe-area-inset-*)`) and `100dvh` viewport height.
