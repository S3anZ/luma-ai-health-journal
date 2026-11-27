# Design System: Luma — AI Health Companion

## Stitch generation brief

Design a complete, responsive web application for **Luma**, an AI health companion that helps people organize symptoms, understand possible next steps, and prepare for conversations with licensed clinicians. Generate a cohesive multi-screen product: **Overview dashboard, AI conversation, Health history, and Profile & settings**. Include desktop and mobile layouts, realistic sample content, and the important empty, loading, error, and safety states. Treat this as a thoughtful health product, not a medical device or a claim to diagnose.

## 1. Visual Theme & Atmosphere

Build a **clinical field journal**: precise like a well-run care practice, calm like a paper notebook, and quietly contemporary. The UI should feel human and composed rather than futuristic or overdecorated. Density 5/10, asymmetry 7/10, motion 4/10. Use editorial spacing, fine dividers, small labeled annotations, and occasional offset compositions to create character. Keep every element in a clear spatial zone; use asymmetry through grid proportions and whitespace, never by layering text over images.

The shell has a narrow, persistent left navigation rail on desktop with a small Luma wordmark, four labeled destinations, and a compact account switcher at the bottom. The content area is a restrained, left-aligned working canvas with a comfortable max width. On mobile, replace the rail with a compact top bar and a fixed bottom navigation with 44px or larger touch targets. Avoid a marketing landing page: show the signed-in product immediately.

## 2. Color Palette & Roles

- **Porcelain Canvas** `#F6F7F5` — app background; neutral, slightly softened white.
- **Paper Surface** `#FFFFFF` — primary work surfaces and form fields.
- **Graphite Ink** `#202522` — primary text and headings; never use pure black.
- **Quiet Slate** `#68716C` — supporting copy, labels, and timestamps.
- **Hairline Sage** `#DDE3DE` — separators, outlines, and inactive controls.
- **Deep Thyme** `#39745F` — the one accent for primary actions, active navigation, focus rings, and selected states. Keep it muted, never neon.
- **Soft Alert** `#A94F43` — reserved semantic error/emergency color only; do not use as a decorative second accent.

Keep surfaces mostly flat. Use subtle elevation only for anchored overlays or an active dialog; never add colored glow or gradient backgrounds. Maintain legible contrast for all labels and controls.

## 3. Typography Rules

- **Interface and headings:** `Satoshi`, with a sans-serif fallback. Use a restrained scale and weight-led hierarchy; headlines should feel precise, not oversized.
- **Body:** `Satoshi`, 16px minimum, 1.55 line height, and roughly 65 characters per line for long explanations.
- **Clinical metadata and metrics:** `JetBrains Mono`, used sparingly for dates, measurements, and status codes.
- Use sentence case. Give numbers and units a consistent baseline and never rely on color alone to explain status.
- Do not use serif fonts in the application UI.

## 4. Screens & Content

### Overview dashboard

Open with a personal, useful greeting and a compact “How are you feeling today?” entry point that continues the conversation flow. Build an asymmetric two-column desktop layout: the main column contains a **Recent check-in** summary with date and user-confirmed symptoms; the slimmer side column contains **Your care notes** and an upcoming reminder. Add a small “Patterns over time” visualization using a clean line or dot plot, with labeled dates and a plain-language caption. Include a recent activity list separated by hairlines rather than a row of equal cards. Show a privacy note and a visible route to recent conversations. Do not invent diagnosis rates, certainty percentages, or clinical outcomes.

### AI conversation

Design a focused, readable chat workspace with a clear conversation title, a quiet “AI health companion” identity label, and a persistent, legible reminder that Luma offers general information and does not replace a clinician. Keep user and assistant messages distinct through alignment, typography, and light surface treatment—not cartoon bubbles. The assistant should ask one question at a time and explain uncertainty plainly. Use a composer with a labeled text area, attach symptom note action, and a tactile “Send” button. Offer a few compact starter prompts when the conversation is empty. Include a calm inline urgent-care notice when symptoms described may require immediate attention, with a direct instruction to contact local emergency services for an emergency. Never make emergency advice depend on an AI response.

### Health history

Present a searchable, filterable chronological timeline of conversations and user-entered health notes. Each row shows date, topic, user-confirmed symptoms, and whether a clinician follow-up was saved. Provide clear filters and an empty state that explains how to start a first check-in. Keep sensitive details collapsed until a row is opened; make deletion and export actions explicit and confirm destructive actions.

### Profile & settings

Use a simple profile header with avatar initials, display name, and email. Organize settings into clearly labeled sections: **Personal details**, **Health preferences** (units, language, accessibility), **Privacy & data** (export, retention, delete account), and **Sign-in & security**. Use standard labeled controls with helper text, visible save feedback, and inline error messages. Include notification preferences without preselecting consent. Do not imply that the app can access medical records unless the screen explicitly shows a connected source.

## 5. Component Styling

- **Buttons:** 10px radius, clear text labels, 44px minimum height. Primary action uses Deep Thyme with white text. Secondary actions are quiet outlined or text buttons. On press, translate down 1px; show a visible keyboard focus ring.
- **Inputs:** labels above fields, helper text below when useful, and errors directly below the affected field. Use a clear focus border and preserve typed text after recoverable errors.
- **Surfaces:** 12px corner radius, fine border, generous padding. Prefer whitespace and hairline separators over a grid of raised cards.
- **Navigation:** active destination uses a pale thyme tint plus a text label and icon; never communicate selection by color alone.
- **Charts:** sparse, captioned, and readable without color. Include units, date range, and a text summary; avoid gauge dials and unexplained scores.
- **Empty states:** composed, useful guidance with one clear next action; no emoji or generic “No data” dead ends.
- **Loading:** skeletons that match the shape of incoming content. Errors appear inline with a retry action; avoid generic spinning loaders.

## 6. Layout, Responsiveness & Motion

Use a 12-column desktop grid inside a centered max-width of 1360px. Keep the sidebar stable, with the primary content aligned to a consistent left edge. Favor an 8px spacing rhythm and generous vertical gaps between sections. At widths below 768px, collapse all multi-column content to one column, move navigation to a compact mobile pattern, keep the composer above the keyboard, and prevent horizontal scrolling. Scale headings with `clamp()` and preserve comfortable reading measure.

Motion should be restrained and functional: short opacity and transform transitions, a gentle stagger as timeline rows appear, and subtle press feedback. Honor reduced-motion preferences. Never animate layout dimensions, use perpetual shimmer on settled content, or make motion necessary to understand clinical status.

## 7. Safety, Trust & Copy

Use plain language and distinguish user-reported information from generated suggestions. Label generated content as AI-generated. Do not present a condition as a confirmed diagnosis, fabricate medical citations, use fake precision, or promise accuracy. Keep “This is general information, not a diagnosis” visible in the conversation experience. Give urgent symptoms an unmistakable, accessible route to real-world help. Use realistic but fictional sample names and notes, and include a discreet privacy explanation near sensitive health data.

## 8. Anti-Patterns (Never Use)

- No generic AI dashboard with purple/blue neon, glowing gradients, glassmorphism, or a robot mascot.
- No centered hero or oversized marketing headline inside the signed-in application.
- No three equal feature cards, identical KPI tiles, or decorative dashboard widgets without a user purpose.
- No Inter, generic serif fonts, pure black, emojis, custom cursor, or oversized gradient text.
- No fake metrics such as “99.9% accurate,” confidence scores, invented diagnoses, or unsupported medical claims.
- No vague AI copy such as “unlock your health,” “next-gen,” “seamless,” or “your doctor in your pocket.”
- No text-over-image overlap, unnecessary stock photography, dense medical jargon, or hidden safety language.
