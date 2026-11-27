# ApexFlow Enterprise Design System (EDS)

The ApexFlow Enterprise Design System is engineered for operational speed, high-density data legibility, and WCAG AA accessibility compliance across all 8 enterprise roles.

---

## 1. Design Tokens & Color Palette

All colors are controlled via CSS custom properties in `src/index.css` and mapped to Tailwind classes in `tailwind.config.js`.

### Light Theme
- **Background**: `--bg: #F7F8FA` (`bg-bg`)
- **Surfaces**: `--surface: #FFFFFF` (`bg-surface`), `--surface-2: #F1F3F6` (`bg-surface-2`)
- **Borders**: `--border: #E4E7EC` (`border-border`), `--border-strong: #D0D5DD` (`border-border-strong`)
- **Text**: `--text: #0B1220` (`text-text`), `--text-secondary: #475467`, `--text-muted: #667085`
- **Primary Accent**: `--accent: #4F46E5` (Indigo), `--accent-hover: #4338CA`, `--accent-soft: #EEF0FF`, `--accent-contrast: #FFFFFF`
- **Semantic Feedback**:
  - Success: `--success: #12B76A` (`bg-emerald-50`, text `#12B76A`)
  - Warning: `--warning: #F79009` (`bg-amber-50`, text `#F79009`)
  - Danger: `--danger: #F04438` (`bg-rose-50`, text `#F04438`)
  - Info: `--info: #2E90FA` (`bg-blue-50`, text `#2E90FA`)
- **Translucent Glass**: `background rgba(255, 255, 255, 0.72)`, `backdrop-filter: blur(14px)`, `border rgba(15, 23, 42, 0.08)`

### Dark Theme (Designed, Non-Inverted)
- **Background**: `--bg: #0B0D12`
- **Sidebar**: `--sidebar: #0F1218`
- **Surfaces**: `--surface: #131720`, `--surface-2: #1A1F2B`
- **Borders**: `--border: #252B38`, `--border-strong: #323A4A`
- **Text**: `--text: #ECEEF3`, `--text-secondary: #A3AAB8`, `--text-muted: #7B8394`
- **Primary Accent**: `--accent: #7C86FF`, `--accent-hover: #939BFF`, `--accent-soft: rgba(124, 134, 255, 0.14)`, `--accent-contrast: #0B0D12`
- **Semantic Feedback**:
  - Success: `--success: #34D399` (soft background `rgba(52, 211, 153, 0.14)`)
  - Warning: `--warning: #FBBF24` (soft background `rgba(251, 191, 36, 0.14)`)
  - Danger: `--danger: #F87171` (soft background `rgba(248, 113, 113, 0.14)`)
  - Info: `--info: #60A5FA` (soft background `rgba(96, 165, 250, 0.14)`)
- **Translucent Glass**: `background rgba(19, 23, 32, 0.66)`, `backdrop-filter: blur(16px)`, `border rgba(255, 255, 255, 0.08)`

---

## 2. Typography: Self-Hosted Geist Sans & Geist Mono

- **Font Family**: `Geist` (UI and Display) & `Geist Mono` (Codes, Document IDs, Currencies, Dates).
- **Scale**:
  - Page Titles: `24px` / `600-700` (`-0.02em` tracking)
  - Section Headings: `18px` / `600` (`-0.015em` tracking)
  - Subsection / Card Headings: `14-16px` / `600`
  - Body Text: `14px` / `400`
  - Tables & Inputs: `13-14px` / `400-500`
  - Secondary / Helper: `12-13px` / `400`
  - Micro Badges & Tags: `11px` / `500-600`
- **Tabular Figures**: Every currency, count, order number, and timestamp enforces `tabular-nums` (`font-mono` where appropriate) to prevent horizontal jitter during live metric updates.

---

## 3. Shape, Elevation & Accessibility

- **Control Height**: `36px` (`h-9`) standard; `44px` on mobile touch targets.
- **Corner Radii**:
  - Controls, Inputs, Buttons: `8px` (`rounded-lg`)
  - Cards, Containers, Tables: `12px` (`rounded-xl`)
  - Modals, Drawers, Floating Dialogs: `16px` (`rounded-2xl`)
- **Borders & Dividers**: Crisp `1px` solid borders using `--border`.
- **Contrast**: Both Light and Dark themes strictly observe WCAG AA contrast (>4.5:1 for body copy; >3.0:1 for interface borders).
- **Non-Color Dependent Indicators**: Every status element (`StatusPill`, `Badge`) contains an explicit textual label and Lucide icon so users never depend on color alone.

---

## 4. Standard Reusable Components

All UI components are centralized in `src/components/ui/`:

| Component | Description | Key Props |
|---|---|---|
| `Button` | Standardized control with 36px height (44px mobile) and loading state | `variant`, `size`, `loading`, `icon` |
| `Input` | 8px radius input with inline validation and label | `label`, `error`, `hint`, `icon` |
| `Select` | Form select dropdown styled to design tokens | `label`, `error`, `options` |
| `Textarea` | Multiline text input with focus ring | `label`, `error`, `hint` |
| `Card` | Solid 12px surface with thin 1px border | `variant: 'solid' \| 'subtle' \| 'glass'` |
| `StatCard` | KPI container with tabular numerals and real data trends | `title`, `value`, `icon`, `change`, `progress` |
| `StatusPill` | Accessible status chip with icon + text label | `status`, `label`, `size`, `showIcon` |
| `Table` | High-density data table with sticky header, sort, and right-aligned numbers | `columns`, `data`, `sortKey`, `sortDirection`, `onSort` |
| `Modal` | Centered 16px radius dialog with backdrop blur | `isOpen`, `onClose`, `title`, `maxWidth` |
| `Drawer` | Slide-in panel or mobile bottom sheet with scroll lock | `isOpen`, `onClose`, `title`, `position`, `size` |
| `Tabs` | Segmented tab switcher with count badges | `tabs`, `activeTab`, `onChange` |
| `EmptyState` | Empty placeholder with icon, description, and primary CTA | `title`, `description`, `icon`, `actionLabel`, `onAction` |
| `ErrorState` | Error boundary placeholder with retry action | `title`, `message`, `onRetry` |
| `Skeleton` | Content loading placeholder | `variant`, `width`, `height` |
| `Breadcrumb` | Route path navigator | `items: { label, href }[]` |
| `ChartWrapper` | Recharts responsive container with theme-aware border and title | `title`, `subtitle`, `action`, `height` |
