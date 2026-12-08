# Asset Inventory Portal — Agent & UI Guidelines

## UI & Design System Uniformity (Mandatory)
1. **No Module Eyebrow Labels Above Page Titles:**
   - Do **not** render uppercase eyebrow labels (e.g., `• PROCUREMENT`, `• CONTRACTS`) above page `<h1>` titles. Keep only the breadcrumb (`Procurement > Purchases`) and the page title + subtitle.
2. **KPI Cards Must Match Categories / Maintenance Standard:**
   - Grid: `display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 12px;`
   - Card: `background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px;`
   - Label: `font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 4px;`
   - Value: `font-size: 22px; font-weight: 700; color: #0f172a; line-height: 1.15;`
   - Subtext / Note: `font-size: 11px; color: #94a3b8; margin-top: 4px;`
   - Active card: `border-color: #1d6774; background: #f8fbfb;`
3. **Uniform Form & Modal Layout:**
   - All form fields in modals and drawers must stack `label` **above** full-width `input` / `select` / `textarea` (`display: flex; flex-direction: column; gap: 6px;` with `width: 100%; box-sizing: border-box;`).
   - Never place form labels inline to the left of inputs in multi-column modal grids.
   - Use consistent `16px` grid gaps, `12px`–`14px` label-to-input alignment, and `height: 38px` (or `padding: 8px 12px`) for all text inputs and selects.
4. **Live Data Only (No Fake Fallbacks):**
   - Never hardcode mock numbers or fallback strings in KPIs, tables, or detail views. Always render live API data or clean `0` / empty / error states.
5. **Standard 8px Border Radius & White Drawer Backgrounds:**
   - Use `border-radius: 8px` uniformly for all cards, inner boxes, inputs, selects, and action buttons (use `999px` / `50%` only for pill badges, progress bars, and circular avatars).
   - Keep drawer and modal body backgrounds clean white (`#ffffff`) rather than tinted grey/teal surfaces.
