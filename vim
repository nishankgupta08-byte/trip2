bizar.ro — Reference-Inspired Design System
Reference: https://bizar.ro/
Status: Provisional reconstruction brief. The live page could not be reliably rendered/inspected in this session. Palette, typography, spacing, components, and page composition below are proposed working tokens—not verified measurements or claims about the live site. Replace with observed values after reviewing desktop and mobile screenshots.
Design intent
Create a bold, art-directed, web-native experience with an unmistakable point of view. Keep the composition intentional and slightly unconventional rather than template-like. Let typography, layout rhythm, and a few distinctive visual moments carry the identity; avoid piling on effects.
Visual principles
Editorial first: strong headline hierarchy, deliberate asymmetry, and clear content groupings.
One focal point per viewport: make the most important message or visual impossible to miss.
Contrast with restraint: use a mostly neutral foundation and one signature accent; don't turn every section into a highlight.
Texture over decoration: use purposeful photography, graphic marks, or subtle grain only when they support the content.
Distinctive but usable: unusual layouts should still have predictable navigation and legible content.
Color tokens (starter palette — tune from screenshot)
Token
Hex
Role
--color-canvas
#F4F2ED
Warm off-white page background
--color-ink
#151515
Main text, dark blocks
--color-surface
#FFFFFF
Cards and content surfaces
--color-muted
#76736E
Secondary text, metadata
--color-line
#D6D2CB
Hairline separators
--color-accent
#E84B2C
Calls to action and key emphasis only
--color-accent-contrast
#FFFFFF
Text on accent surfaces
Color usage: canvas and ink should dominate. Accent is a signal, not wallpaper. Maintain WCAG AA contrast for text and controls.
Typography
Starter stack (substitute actual reference fonts when verified):
Display: Space Grotesk, Arial, sans-serif; weight 600–700; tight tracking and line-height.
Body/UI: Inter, system-ui, sans-serif; weight 400–500; comfortable reading line-height.
Mono / utility (optional): IBM Plex Mono, monospace; small labels, dates, index numbers.
Role
Desktop
Mobile
Weight / line-height
Hero display
clamp(3.5rem, 9vw, 8.5rem)
clamp(2.6rem, 13vw, 4.4rem)
700 / 0.92–1.0
Section title
clamp(2rem, 4vw, 4.25rem)
clamp(1.8rem, 8vw, 3rem)
650 / 1.0
Card title
1.5–2rem
1.25–1.5rem
600 / 1.1
Body
1rem–1.125rem
1rem
400 / 1.55–1.7
Eyebrow
0.75rem–0.875rem
0.75rem
500 / 1.3; optional uppercase tracking
Typography rules:
Headlines are short, expressive, and allowed to wrap naturally.
Avoid using all-caps for paragraphs.
Use tracking only for labels or display typography where it adds character.
Do not shrink body text to make a layout fit; reflow instead.
Layout & spacing
Base unit: 8px.
Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128px.
Grid: 12-column desktop; 6-column tablet; 4-column mobile, with CSS grid where composition benefits.
Content width: 1440px maximum; page gutters 5vw desktop, 20–24px mobile.
Section spacing: 80–144px desktop; 56–88px mobile, depending on narrative pacing.
Whitespace: leave large quiet zones around hero statements and between major content chapters.
Asymmetry: use intentional offsets and spans, but keep reading order logical in DOM.
Shape, borders, and depth
Radius: 0–4px for editorial/graphic elements; 8–16px only for interactive or media containers if needed. Avoid defaulting every component to pill or rounded-card style.
Borders: 1px solid --color-line; dark dividers can use --color-ink at low opacity.
Shadows: rare, soft, and reserved for overlays or floating controls. Prefer flat surfaces and borders.
Layering: use overlapping shapes or offset blocks only as purposeful composition—not as decoration on every section.
Components
Navigation
Compact and legible; logo/wordmark gets visual priority.
Use restrained navigation labels and a clear active/hover state.
Mobile: collapse into a menu with a large, easy-to-hit trigger; preserve focus order.
Buttons and links
Primary CTA: accent fill with high-contrast text; strong weight; minimum 44px height.
Secondary CTA: ink outline or understated text link.
Hover: 150–220ms color/underline/position change, no exaggerated bounce.
Keyboard focus: visible 2px outline with offset; never rely on color alone.
Content blocks / cards
Cards should not be uniform if the content hierarchy differs. Use varied size and placement for featured vs. supporting content.
Media crops use object-fit: cover; specify aspect ratios intentionally.
Card borders and surface changes are preferred over heavy shadows.
Media and imagery
Favor high-quality, intentional art direction over generic stock imagery.
Keep a consistent crop logic per section; provide alt text for meaningful images.
Use lazy loading below the fold and a priority image only for the main hero.
Footer
Visually close the page with a clear final CTA or summary, compact navigation, and any required contact/social details.
Motion & interaction
Timing: 160–260ms for UI; 400–700ms for page/section reveal.
Easing: cubic-bezier(.22,.61,.36,1) for gentle, decisive movement.
Use motion to reinforce hierarchy: subtle entrance, hover feedback, sticky transitions, or a purposeful reveal.
Avoid scroll-jacking, forced delays, or animations that block content.
Respect prefers-reduced-motion: reduce and provide static states.
Responsive behavior
< 600px: single-column layout; reduce display sizes and section gaps; stack CTAs; keep margins at 20–24px; never horizontal-scroll.
600–900px: 2-column grid where suitable; reduce large overlaps and offsets.
900–1200px: adapt grid spans and headline widths; keep the hierarchy.
> 1200px: full art-directed grid with max-width container; whitespace expands outside it.
Ensure all unusual desktop layouts have a clean mobile reflow and logical reading order.
Accessibility
Semantic HTML and landmark structure.
Keyboard-accessible menus, links, and buttons.
Visible focus states; adequate contrast; descriptive image alt text.
Never communicate state through color alone.
Minimum interactive target size 44×44px where practical.
Honor reduced-motion preference and avoid flashing effects.
Implementation tokens
:root {
  --color-canvas: #F4F2ED;
  --color-ink: #151515;
  --color-surface: #FFFFFF;
  --color-muted: #76736E;
  --color-line: #D6D2CB;
  --color-accent: #E84B2C;
  --color-accent-contrast: #FFFFFF;

  --font-display: "Space Grotesk", Arial, sans-serif;
  --font-body: "Inter", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", monospace;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;
  --space-24: 96px;
  --space-32: 128px;

  --radius-sm: 2px;
  --radius-md: 8px;
  --radius-lg: 16px;
  --content-max: 1440px;
  --ease-standard: cubic-bezier(.22,.61,.36,1);
  --duration-fast: 180ms;
  --duration-reveal: 560ms;
}
Do / Don't
Do
Give each viewport one clear visual anchor.
Use a consistent grid and repeatable spacing tokens.
Keep content copy concise and let typography breathe.
Make mobile feel designed, not merely stacked.
Verify actual reference details before finalizing tokens.
Don't
Invent exact brand colors or fonts and label them verified.
Add gradients, glow, blur, or rounded cards without a clear role.
Use arbitrary spacing values throughout the codebase.
Sacrifice accessibility or reading order for visual tricks.
Recreate proprietary copy, logos, or assets without permission.
Build prompt
Use this DESIGN.md as the design-system starting point for a responsive website implementation. Build with a deliberate editorial composition, strong typographic hierarchy, generous whitespace, clean grid logic, restrained accent usage, accessible interactions, and smooth but understated motion. Treat all tokens as provisional until the live reference can be visually inspected. Replace the starter palette/font tokens with measured reference values after screenshot review. Do not copy source text, logos, or imagery; create original content and assets.
