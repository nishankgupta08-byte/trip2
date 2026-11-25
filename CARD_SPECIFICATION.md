# Card Orientation & Layout Specification — bizar.ro

**Project:** `bizar.ro` Creative Technologist Portfolio Recreation  
**Component:** Horizontally Scrollable Project Card Carousels  
**Standard:** UI/UX Pro Max Design System & WCAG 2.2 Compliance  
**Status:** Approved & Implemented in Production  

---

## 1. Executive Summary & Design Intent

The **Card Orientation & Layout Specification** defines the structural, typographic, motion, and interaction rules for project cards across `bizar.ro`. Rather than stacking cards vertically in a conventional grid, all card sections are engineered as **single-row, horizontally scrollable carousels** that mirror the mechanical, tape-reel nature of Luis Bizarro's central 3D WebGL cassette tower.

### Core Principles
1. **Strict Single-Row Continuity:** Cards remain in a single uninterrupted horizontal track (`flex-wrap: nowrap !important;`); cards never wrap onto a second row regardless of display resolution (from 320px mobile to 4K desktop).
2. **Invisible Chrome, Tangible Motion:** Scrollbars are completely hidden across all rendering engines (WebKit, Gecko, Blink, Trident), while horizontal motion is supported across trackpad, mouse wheel, click-and-drag panning, mobile touch swipe, and navigation arrow buttons.
3. **Harmonized 3D & Audio Coupling:** Hovering over any card triggers interactive mechanical audio feedback via the Web Audio API and synchronizes the 3D WebGL tower reticle to the corresponding cassette.

---

## 2. Flexbox Track & Layout Architecture

```mermaid
flowchart LR
    subgraph Section["Card Section (.card-section)"]
        Header["Section Header (Title + Arrow Controls)"]
        subgraph Container["Carousel Container (.carousel-container)"]
            direction LR
            subgraph Track["Carousel Track (.carousel-track: flex-nowrap)"]
                direction LR
                Card1["Card 1 (340px)"]
                Card2["Card 2 (340px)"]
                Card3["Card 3 (340px)"]
                CardN["Card N (340px)"]
                Card1 --- Card2 --- Card3 --- CardN
            end
        end
        Header --> Container
    end
```

### CSS Layout Engine

```css
/* Container: Horizontal Overflow with Hidden Scrollbars */
.carousel-container {
  width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-behavior: smooth;
  -webkit-overflow-scrolling: touch;
  scroll-snap-type: x mandatory;
  padding: 12px 32px 36px;
  cursor: grab;
  touch-action: pan-x pan-y;

  /* Cross-browser scrollbar hiding */
  scrollbar-width: none;          /* Firefox */
  -ms-overflow-style: none;       /* IE / Edge */
}

.carousel-container::-webkit-scrollbar {
  display: none;                  /* Chrome, Safari, Opera */
}

.carousel-container.is-dragging {
  cursor: grabbing;
  user-select: none;
  scroll-behavior: auto;
  scroll-snap-type: none;
}

/* Track: Strictly One Single Horizontal Row */
.carousel-track {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap !important;
  align-items: stretch;
  gap: 24px;
  width: max-content;
}
```

---

## 3. Dimensional Tokens & Responsive Metric Scale

| Metric | Desktop (> 1024px) | Tablet (641px–1024px) | Mobile (≤ 640px) | Token / Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Card Width** | `340px` | `320px` | `290px` | `flex: 0 0 [width]; min-width: [width]; max-width: [width];` |
| **Card Height** | `410px` | `400px` | `380px` | Uniform height across all cards in the row |
| **Track Gap** | `24px` | `20px` | `16px` | Single-row column spacing |
| **Container Padding** | `12px 32px 36px` | `12px 24px 32px` | `8px 20px 24px` | Breathing space around active hover states |
| **Border Radius** | `8px` (`--radius-md`) | `8px` | `8px` | Rounded corners for card body and media header |
| **Media Header Height** | `150px` | `145px` | `135px` | Graphic cassette blueprint area |

---

## 4. Card Anatomy & Component Specifications

Each card is structured into three clear functional zones:

```
+-------------------------------------------------------+
|  .project-card__media (150px)                         |
|  [CLIENT BADGE]                           [YEAR]      |
|                                                       |
|  [=== CASSETTE REEL ARTWORK ===]   [CASSETTE #01]     |
+-------------------------------------------------------+
|  .project-card__content                               |
|  TITLE: WebGPU Toys (Space Grotesk, 20px, Bold)       |
|  DESC:  High-performance real-time compute shader...  |
|                                                       |
|  TAGS:  [WebGPU] [Compute Shaders] [Real-Time 3D]     |
|                                                       |
|  ---------------------------------------------------  |
|  [View Project ↗] (Min 44px Hit Target)              |
+-------------------------------------------------------+
```

### Visual Styling Tokens
- **Background:** `rgba(18, 18, 22, 0.85)` with `backdrop-filter: blur(16px)` and `-webkit-backdrop-filter: blur(16px)`.
- **Border:** `1px solid rgba(255, 255, 255, 0.12)`.
- **Hover State:**
  - Elevation: `transform: translateY(-6px);`
  - Border Highlight: `rgba(255, 255, 255, 0.35);`
  - Depth Shadow: `0 20px 40px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.18);`
  - Cassette Reel Animation: `transform: rotate(180deg); transition: transform 0.8s ease;`
- **Focus-Within State:**
  - Accent Ring: `border-color: var(--color-accent, #e84b2c); box-shadow: 0 0 0 2px var(--color-accent);`

---

## 5. Multi-Modal Interaction & Gesture Engine

```mermaid
flowchart TD
    Inp["Input Event"] --> Check{"Event Type"}
    
    Check -->|"Desktop Trackpad"| TP["Native Horizontal Panning (overflow-x: auto)"]
    
    Check -->|"Mouse Wheel (deltaY)"| MW["Wheel Listener: Translate deltaY into container.scrollLeft"]
    
    Check -->|"Mouse Drag (Pointerdown)"| MD["Track startX: Translate deltaX to scrollLeft (Cursor: grabbing)"]
    MD --> DragDist{"Drag Distance > 6px?"}
    DragDist -->|"Yes"| Suppress["Suppress Child Link Click Event"]
    DragDist -->|"No"| NormalClick["Allow Normal Link Activation"]
    
    Check -->|"Navigation Arrows"| NA["ScrollBy +/- 364px (Smooth Behavior)"]
    NA --> Bounds["Evaluate scrollLeft: Toggle Disabled on Boundary"]
    
    Check -->|"Mobile Touch Swipe"| MT["CSS Scroll Snap (x mandatory) + Momentum"]
    
    Check -->|"Keyboard (Left/Right)"| KB["Container Focus: Step ScrollBy +/- 364px"]
```

### 1. Trackpad Support
Native horizontal gestures are enabled through standard `overflow-x: auto` with zero blocking wrappers.

### 2. Desktop Mouse Wheel to Horizontal Scroll
Standard vertical mouse wheels (`e.deltaY`) are captured over `.carousel-container` and converted into horizontal translation:
```javascript
container.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    container.scrollLeft += e.deltaY * 1.05;
  }
}, { passive: false });
```

### 3. Click-and-Drag Panning
- On `pointerdown`, coordinates and current `scrollLeft` are recorded.
- On `pointermove`, when displacement exceeds `6px`, `.is-dragging` is added (setting `cursor: grabbing` and disabling text selection).
- On `click`, if drag displacement exceeded `6px`, `e.preventDefault()` and `e.stopPropagation()` suppress accidental link navigation.

### 4. Navigation Arrow Controls
- Circular Prev (`←`) and Next (`→`) buttons scroll the viewport by one card unit (`offsetWidth + 24px`):
  ```javascript
  container.scrollBy({ left: getScrollStep(), behavior: 'smooth' });
  ```
- A debounced `scroll` listener checks boundary conditions:
  - `scrollLeft <= 6` &rarr; `prevBtn.disabled = true;`
  - `scrollLeft >= scrollWidth - clientWidth - 6` &rarr; `nextBtn.disabled = true;`

### 5. Mobile Swipe Gestures
- Snapping: `scroll-snap-type: x mandatory;` on container; `scroll-snap-align: start;` on cards.
- Fluid Momentum: `-webkit-overflow-scrolling: touch;` and `touch-action: pan-x pan-y;`.

---

## 6. Accessibility & WCAG 2.2 Compliance

- **Contrast Ratio:** Text on dark surface (`#ffffff` and `#f2f2f2` on `#121216`) achieves **14.2:1**, far exceeding the 4.5:1 WCAG AA requirement.
- **Minimum Target Size:** Navigation arrow buttons (`44×44px`) and project card CTA buttons (`36px` height inside `44px` clickable container) meet WCAG 2.5.5 / 2.5.8 touch target standards.
- **Keyboard Traversal:** The container is focusable (`tabindex="0"` with `role="region"` and descriptive `aria-label`). All interactive link buttons have visible 2px offset focus rings.
- **Motion Reduction:** When `@media (prefers-reduced-motion: reduce)` is active, transitions are reduced to `10ms` and `scroll-behavior: auto;` prevents animated jumps.
- **Screen Reader Semantics:** Cards are marked with `role="listitem"` inside `role="list"` tracks. Banners, badges, and SVGs include `aria-hidden="true"` or explicit `aria-label` tags.

---

## 7. Quality Assurance Checklist

- [x] All card tracks maintain `flex-wrap: nowrap !important;` with zero wrapping.
- [x] Scrollbar is 100% hidden in Chrome, Safari, Firefox, and Edge.
- [x] Horizontal scroll responds to mouse wheel, trackpad, and drag on desktop.
- [x] Mobile swipe snaps cleanly to card start boundaries without horizontal page overflow.
- [x] Prev and Next arrow buttons smoothly navigate cards and disable at boundaries.
- [x] Hovering over cards triggers audio feedback and synchronizes with the 3D tower reticle.
- [x] All interactive controls feature visible focus outlines and exceed 44×44px hit bounds.
