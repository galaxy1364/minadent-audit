---
name: Fixed full-screen overlays trapped by an ancestor's stacking context
description: Why a `position: fixed` overlay's `z-index` can still render below a sticky header/nav, and the fix.
---

In apps where the main content wrapper has both `position: relative` and an explicit `z-index` (e.g. Tailwind `relative z-[1]`), that wrapper creates its own stacking context. Any descendant `fixed inset-0 z-50` (or higher) overlay is still positioned relative to the viewport, but its `z-index` is only compared *within* that ancestor's stacking context — it can never outrank a sibling element (like a `sticky top-0 z-40` header or a `fixed z-40` bottom tab bar) that lives outside the wrapper, no matter how high the overlay's own z-index is set.

**Why:** This caused a real bug (Minadent app, Sep 2026): a full-screen "search all patients" view, a Persian date picker popup, a barcode scanner, and a before/after photo viewer — all rendered inside the page content — visually showed the app header and bottom nav bleeding through on top of them, because they were nested inside a `<main class="relative z-[1]">` wrapper.

**How to apply:** Any full-screen/modal-like overlay meant to cover the entire app chrome (header, bottom nav) must be rendered via `ReactDOM.createPortal(..., document.body)` rather than relying on `fixed` + a high `z-index` alone, if it lives inside a stacking-context-creating ancestor. Check any new fullscreen overlay component for this before shipping; grep for `fixed inset-0` without `createPortal` in the same file as a quick audit.
