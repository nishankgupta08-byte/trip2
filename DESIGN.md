# bizar.ro — Reference-Inspired Design System & UI/UX Pro Max Architecture
**Reference:** [https://bizar.ro/](https://bizar.ro/)  
**Status:** Verified Reconstruction & Design System Architecture  
**Design Intelligence:** Powered by UI/UX Pro Max (Master & Page Specifications in `design-system/bizarro/`)

---

## 1. Design Intent & Concept
Create a bold, art-directed, immersive web-native 3D experience with an unmistakable point of view. 
Luis Bizarro's portfolio combines real-time WebGL/Three.js rendering of a monolithic tower of cassette tapes with a 2D Canvas HUD tracking reticle, procedural Web Audio feedback, and a minimalist Swiss/Brutalist chrome overlay.

---

## 2. Visual Principles
- **Monolithic 3D Anchor:** The central 3D cassette tower is the hero focal point of the viewport, reacting dynamically to scroll, drag, and cursor velocity.
- **HUD Reticle Tracking:** A precision 2D tracking reticle locks onto active cassette edges, showing technical metadata, animated dashed rings, and real-time bounding boxes.
- **Audio Feedback Integration:** Synthesized mechanical clicks and tape motor noise accompany scrolling, cassette locking, and audio state toggling.
- **Editorial Swiss/Brutalist Chrome:** Minimal 4-corner grid layout framing the canvas with pure typographic clarity.
- **Strict Accessibility:** Full keyboard navigation (focus-within project list reveal), WCAG 2.2 compliant focus indicators, ARIA states for sound controls, and comprehensive `prefers-reduced-motion` fallbacks.

---

## 3. Color Tokens & Theme Architecture
The primary experience is pure dark mode (#000000 background) for maximum WebGL depth, with editorial fallback tokens:

```css
:root {
  /* Canvas & Base Tokens */
  --color-canvas: #000000;
  --color-surface: #151515;
  --color-text: #F2F2F2;
  --color-muted: rgba(242, 242, 242, 0.45);
  --color-line: rgba(242, 242, 242, 0.15);
  --color-accent: #E84B2C;
  --color-accent-contrast: #FFFFFF;

  /* Typography */
  --font-display: "Space Grotesk", Arial, sans-serif;
  --font-body: "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "IBM Plex Mono", monospace;

  /* Spacing Scale (Density 5/10) */
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;

  /* Motion & Easing */
  --ease-standard: cubic-bezier(0.19, 1, 0.22, 1);
  --duration-hover: 200ms;
  --duration-reveal: 600ms;
}
```

---

## 4. Typography Hierarchy
- **Wordmark / Logo:** Custom SVG geometric lettering (22px height).
- **HUD / Reticle Labels:** 11–13px uppercase monospace/sans tracking metadata (project name, year, tech stack, client).
- **Chrome Typography:** 14px (13px mobile) Inter, line-height 20–22px, letter-spacing -0.2px.
- **Links & Underlines:** 1px hairline underline with 0-to-1 scaleX expansion and 0.6s cubic bezier ease.

---

## 5. Technology Stack & Best Practices (Three.js + Vanilla JS)
- **WebGLRenderer:** ACESFilmicToneMapping, SRGBColorSpace, single renderer instance for lifetime of page.
- **Tone Mapping Exposure:** 1.18 for realistic specular highlights on glossy cassette plastic.
- **PixelRatio Clamp:** `Math.min(window.devicePixelRatio, 2)` to eliminate mobile GPU overdraw.
- **Resource Management:** Geometry and material sharing across meshes with explicit `dispose()` handling.
- **Audio Synthesis:** Web Audio API with GainNode smoothing, bandpass filtering, and user-gesture activation.

---

## 6. Pre-Delivery Checklist & Verification
- [x] High-contrast typography (> 7:1 ratio on #000000).
- [x] Minimum 44×44px hit targets for interactive controls (sound toggle, links).
- [x] Visible focus rings on all interactive links and buttons.
- [x] Accessible project navigation list revealed via `:focus-within` and mouse scrubbing.
- [x] `prefers-reduced-motion` media queries applied across CSS transitions, canvas animations, and audio modulation.
- [x] Responsive layout with zero horizontal overflow from 375px to 2560px.
