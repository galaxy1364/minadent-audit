---
name: Un-overridable global CSS via #root id selectors
description: Fixing global CSS that silently beats component-level Tailwind classes app-wide.
---

A global stylesheet rule like `#root :is(button, input, header, nav, ...) { box-shadow: ... }`
uses an id selector (`#root`), which gives it more specificity than any single
Tailwind utility class on the target element (e.g. `shadow-none`). The
component author removes the offending Tailwind class, the element still
looks the same, and it looks like a caching bug — it is actually a
specificity bug.

**Correction:** Tailwind 3's `@layer base { ... }` is NOT a native CSS
cascade layer — verified by compiling with the Tailwind 3.4 CLI and finding
no `@layer` keyword in the output; it is flattened to plain CSS in place of
the `@tailwind base;` directive. It only changes *source position*, not
specificity, so wrapping a high-specificity selector in `@layer base` alone
does not make it overridable — the id selector still outranks a class every
time regardless of order.

**Why:** Rewriting every call site to add an explicit opt-in class is
sometimes infeasible (hundreds of JSX call sites across a large app), but the
fix must still produce a selector a component can genuinely beat with one
class.

**How to apply:** Wrap the ENTIRE selector — including the `#root` scope and
any `:not()`/pseudo-class state — in `:where(...)`, e.g.
`:where(#root) :where(button, input, ...):where(:not(:disabled)):where(:hover)`.
`:where()` contributes zero specificity per the CSS spec, so the whole rule
sits at specificity (0,0,0) and any single Tailwind utility class
(`shadow-none`, `hover:shadow-none`, ...) on the component always wins,
regardless of source order. Combine with a small number of explicit opt-in
classes (e.g. `.surface-card`, `.app-header`) for structural/chrome elements
worth naming directly, while using the zero-specificity element-selector
rule as the default for everything else.
