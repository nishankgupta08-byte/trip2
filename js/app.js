// Main Application Controller for Nishank Gupta Portfolio
import { AudioEngine } from './audio.js';
import { createCassetteMesh, createTapeSpoolTexture } from './cassette.js';
import { Tracker } from './tracker.js';

export class App {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.trackerCanvas = document.getElementById('tracker-canvas');
    this.projects = [];
    this.cassettes = [];
    this.towerGroup = new THREE.Group();

    // Physics & Interaction States
    this.spin = 0;
    this.spinVelocity = 0;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.pointerStart = { x: 0, y: 0 };
    this.isPointerInside = false;

    this.cameraY = 0;
    this.targetCameraY = 0;
    this.towerHeight = 0;
    this.stepY = 6.2; // Vertical spacing ensuring zero 3D collision during full rotation

    this.focusedCassette = null;
    this.targetSpin = null;
    this.hoveredCassette = null;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-999, -999);
    this.time = 0;

    // Respect user prefers-reduced-motion preference for ambient 3D rotations
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reducedMotion = !!motionQuery?.matches;
    motionQuery?.addEventListener?.('change', (e) => {
      this.reducedMotion = e.matches;
    });

    // Audio Engine
    this.audio = new AudioEngine({
      onStateChange: (isEnabled) => {
        const soundBtn = document.querySelector('[data-sound]');
        if (soundBtn) {
          soundBtn.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
          soundBtn.setAttribute('aria-label', isEnabled ? 'Turn sound off' : 'Turn sound on');
        }
      },
    });

    this.init();
  }

  async init() {
    // 1. Load 60 Authentic Projects
    try {
      const resp = await fetch('./js/projects.json');
      this.projects = await resp.json();
    } catch (e) {
      console.warn('Failed to load external projects.json, using fallback dataset', e);
      this.projects = this.getFallbackProjects();
    }

    // 2. Populate DOM Project List & Horizontal Card Carousels first (resilient even without WebGL)
    this.populateProjectList();
    this.populateCardCarousels();
    this.initCarouselInteractions();

    // 3. Setup Three.js Scene, Camera, Renderer with graceful fallback
    try {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x000000);
      this.scene.fog = new THREE.FogExp2(0x000000, 0.0085);

      this.camera = new THREE.PerspectiveCamera(
        42,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
      );
      this.camera.position.set(0, 0, this.getCameraZ());

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;
      if ('outputEncoding' in this.renderer && THREE.sRGBEncoding) {
        this.renderer.outputEncoding = THREE.sRGBEncoding;
      }
      this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.renderer.domElement.style.opacity = '0';
      });
      this.renderer.domElement.addEventListener('webglcontextrestored', () => {
        this.renderer.domElement.style.opacity = '';
      });
      this.container.appendChild(this.renderer.domElement);

      // Studio Lighting & Procedural Cassette Tower
      this.setupLighting();
      this.buildTower();
    } catch (webglErr) {
      console.warn('WebGL 3D tower unavailable, continuing with DOM showcase:', webglErr);
      this.renderer = null;
    }

    // 4. Setup HUD Tracker Overlay (safe even if 3D tower disabled)
    if (this.camera && this.trackerCanvas) {
      this.tracker = new Tracker({
        canvas: this.trackerCanvas,
        camera: this.camera,
        onLock: () => this.audio.playClick(),
        onTick: () => this.audio.playClick(),
      });
    }

    // 5. Bind Event Handlers
    this.bindEvents();

    // Fade in experience
    requestAnimationFrame(() => {
      document.documentElement.classList.add('is-ready');
    });

    // Start Render Loop if WebGL initialized
    if (this.renderer) {
      this.lastTime = performance.now();
      this.animate();
    }
  }

  setupLighting() {
    // Subtle ambient
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x111114, 0.65);
    this.scene.add(hemiLight);

    // Main Key Light
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(16, 22, 28);
    this.scene.add(keyLight);

    // Cool Back Rim Light (glints and edge bevel reflections)
    const rimLight1 = new THREE.DirectionalLight(0x7ea0d0, 2.8);
    rimLight1.position.set(-28, 12, -18);
    this.scene.add(rimLight1);

    // Warm Fill Rim Light
    const rimLight2 = new THREE.DirectionalLight(0xffeedd, 1.8);
    rimLight2.position.set(24, -16, -16);
    this.scene.add(rimLight2);
  }

  // Seeded Pseudo-Random Number Generator (PRNG) for deterministic stacking
  pseudoRandom(seed) {
    let s = seed;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  buildTower() {
    this.scene.add(this.towerGroup);
    const rnd = this.pseudoRandom(9017);
    const sharedTapeTexture = createTapeSpoolTexture();

    const count = this.projects.length;
    // Uniform coprime / golden spiral step ensuring zero wrap-seam or full-spin collision
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    let m = Math.max(1, Math.round(count * 0.382));
    while (count > 2 && gcd(m, count) !== 1) m++;
    const stepAngle = count >= 20 ? Math.PI * (3 - Math.sqrt(5)) : (Math.PI * 2 * m) / Math.max(1, count);
    const baseRadius = 8.8;

    this.towerHeight = count * this.stepY;
    const startY = -this.towerHeight / 2;

    this.projects.forEach((project, idx) => {
      const cassette = createCassetteMesh(project, idx, sharedTapeTexture);

      const angle = idx * stepAngle + (rnd() - 0.5) * 0.16;
      const radius = baseRadius + (rnd() - 0.5) * 0.7;
      const y = startY + idx * this.stepY;

      // Position in cylinder
      cassette.position.x = Math.sin(angle) * radius;
      cassette.position.z = Math.cos(angle) * radius;
      cassette.position.y = y;

      // Orientation: tangent to cylinder + slight physical tilt
      cassette.rotation.y = angle + Math.PI / 2 + (rnd() - 0.5) * 0.16;
      cassette.rotation.x = (rnd() - 0.5) * 0.14;
      cassette.rotation.z = (rnd() - 0.5) * 0.14;

      // Store home properties for wrapping, picking, and continuous 3D rotation
      cassette.userData.baseY = y;
      cassette.userData.angle = angle;
      cassette.userData.radius = radius;
      cassette.userData.baseRotX = cassette.rotation.x;
      cassette.userData.baseRotY = cassette.rotation.y;
      cassette.userData.baseRotZ = cassette.rotation.z;
      cassette.userData.rotSpeedY = (0.35 + (idx % 5) * 0.08) * (idx % 2 === 0 ? 1 : -1);
      cassette.userData.rotPhase = idx * 0.55;
      cassette.userData.selfAngleY = 0;
      cassette.userData.reelSpeed = (1.2 + (idx % 4) * 0.3) * (idx % 2 === 0 ? 1 : -1);

      this.towerGroup.add(cassette);
      this.cassettes.push(cassette);
    });
  }

  populateProjectList() {
    const list = document.getElementById('project-ul');
    if (!list) return;
    list.innerHTML = '';

    this.projects.forEach((proj, idx) => {
      const li = document.createElement('li');
      li.dataset.index = idx;

      const a = document.createElement('a');
      a.dataset.index = idx;
      a.href = proj.url || '#';
      if (proj.url?.startsWith('http')) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }

      const nameSpan = document.createElement('span');
      nameSpan.className = 'projects__name';
      nameSpan.textContent = proj.name;

      const detailsSpan = document.createElement('span');
      detailsSpan.className = 'projects__details';
      const year = proj.date ? proj.date.split('-')[0] : '2026';
      detailsSpan.textContent = `, ${proj.category || 'Nishank Gupta'}, ${year}`;

      a.appendChild(nameSpan);
      a.appendChild(detailsSpan);
      li.appendChild(a);

      // Hover / Focus handler
      li.addEventListener('mouseenter', () => {
        this.focusProjectByIndex(idx);
      });
      a.addEventListener('focus', () => {
        this.focusProjectByIndex(idx);
      });

      list.appendChild(li);
    });
  }

  // ==========================================================================
  // Card Carousel Population & Component Generation
  // ==========================================================================
  populateCardCarousels() {
    const showcaseTrack = document.getElementById('track-showcase');
    const featuredTrack = document.getElementById('track-featured');

    const showcaseCards = [];
    const featuredProjects = [];

    this.projects.forEach((proj, idx) => {
      const pWithIdx = { ...proj, originalIndex: idx };
      if (proj.group === 'featured') {
        featuredProjects.push(pWithIdx);
      } else {
        showcaseCards.push(pWithIdx);
      }
    });

    const renderTrack = (track, list) => {
      if (!track) return;
      track.innerHTML = '';
      list.forEach((proj) => {
        track.appendChild(this.createCardElement(proj, proj.originalIndex));
      });
    };

    renderTrack(showcaseTrack, showcaseCards);
    renderTrack(featuredTrack, featuredProjects);
  }

  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  createCardElement(proj, idx) {
    const card = document.createElement('article');
    card.className = 'project-card';
    card.setAttribute('role', 'listitem');
    card.dataset.index = idx;

    const year = proj.date ? proj.date.split('-')[0] : '2026';
    const category = proj.category || 'SELECTED WORKS';
    const tags = Array.isArray(proj.tags) ? proj.tags : [];
    const desc = proj.description || '';
    const ctaLabel = proj.ctaLabel || 'View Project';
    const rawUrl = proj.url || '#';
    const isExternal = rawUrl.startsWith('http');

    const cassetteNum = String(idx + 1).padStart(2, '0');
    const safeName = this.escapeHtml(proj.name || 'Untitled');
    const safeCategory = this.escapeHtml(category);
    const safeYear = this.escapeHtml(year);
    const safeDesc = this.escapeHtml(desc);
    const safeUrl = this.escapeHtml(rawUrl);
    const safeCta = this.escapeHtml(ctaLabel);
    const linkAttrs = isExternal ? 'target="_blank" rel="noopener noreferrer"' : '';
    const ctaIcon = isExternal
      ? '<path d="M7 17L17 7M17 7H7M17 7V17"/>'
      : '<path d="M12 5v14M19 12l-7 7-7-7"/>';

    card.innerHTML = `
      <div class="project-card__media">
        <div class="project-card__viewfinder" aria-hidden="true">
          <span class="project-card__index-watermark">${cassetteNum}</span>
        </div>
        <div class="project-card__badges">
          <span class="project-card__client-badge">${safeCategory}</span>
          <span class="project-card__year">${safeYear}</span>
        </div>
        <div class="project-card__cassette-art">
          <div class="cassette-graphic" aria-hidden="true">
            <span class="cassette-spool"></span>
            <span class="cassette-spool"></span>
          </div>
          <span class="project-card__tape-window">TRACK #${cassetteNum}</span>
        </div>
      </div>
      <div class="project-card__content">
        <div>
          <h3 class="project-card__title">${safeName}</h3>
          <p class="project-card__desc">${safeDesc}</p>
        </div>
        <div class="project-card__meta">
          <div class="project-card__tags">${tags.map(t => `<span class="project-tag">${this.escapeHtml(t)}</span>`).join('')}</div>
          <div class="project-card__footer">
            <a
              class="project-card__cta"
              href="${safeUrl}"
              ${linkAttrs}
              aria-label="${safeCta}: ${safeName}"
            >
              <span>${safeCta}</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                ${ctaIcon}
              </svg>
            </a>
          </div>
        </div>
      </div>
    `;

    // Interactive audio feedback & 3D tower synchronization on hover or keyboard focus
    const syncCassette = (playSound) => {
      if (playSound) {
        this.audio.playClick();
      }
      const cassette = this.cassettes[idx];
      if (cassette && this.tracker) {
        this.hoveredCassette = cassette;
        this.tracker.select(cassette);
      }
    };

    card.addEventListener('mouseenter', () => syncCassette(true));
    card.addEventListener('focusin', () => syncCassette(false));

    return card;
  }

  // ==========================================================================
  // Horizontal Cinematic Track Controls (Drag / Wheel / Arrows / Touch)
  // ==========================================================================
  initCarouselInteractions() {
    const containers = document.querySelectorAll('.carousel-container');

    containers.forEach((container) => {
      const carouselId = container.id;
      const track = container.querySelector('.carousel-track');
      const cards = container.querySelectorAll('.project-card');
      const prevBtn = document.querySelector(`.carousel-arrow--prev[data-target="${carouselId}"]`);
      const nextBtn = document.querySelector(`.carousel-arrow--next[data-target="${carouselId}"]`);
      const counterEl = document.querySelector(`.carousel-counter[data-counter-for="${carouselId}"]`);
      const progressEl = document.querySelector(`.carousel-progress__bar[data-progress-for="${carouselId}"]`);

      // Determine step distance dynamically from rendered card width + computed CSS gap
      const getScrollStep = () => {
        const firstCard = cards[0];
        if (!firstCard) return 544;
        const styles = track ? getComputedStyle(track) : null;
        const gap = styles ? parseFloat(styles.columnGap || styles.gap || '28') || 28 : 28;
        return firstCard.offsetWidth + gap;
      };

      // Update arrow boundaries, edge masks, counter readout, and progress bar
      const updateTrackState = () => {
        const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
        const canScrollLeft = container.scrollLeft > 6;
        const canScrollRight = container.scrollLeft < maxScroll - 6;

        if (prevBtn) prevBtn.disabled = !canScrollLeft;
        if (nextBtn) nextBtn.disabled = !canScrollRight;

        container.classList.toggle('can-scroll-left', canScrollLeft);
        container.classList.toggle('can-scroll-right', canScrollRight);

        const total = cards.length || 1;
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, container.scrollLeft / maxScroll)) : 1;
        const step = getScrollStep();
        const activeIndex = maxScroll > 0 && container.scrollLeft >= maxScroll - 6
          ? total
          : Math.min(total, Math.max(1, Math.round(container.scrollLeft / step) + 1));

        if (counterEl) {
          counterEl.textContent = `${String(activeIndex).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
        }
        if (progressEl) {
          // Minimum visible fill corresponds to viewport proportion so bar is grounded at start
          const minRatio = total > 0 ? Math.min(1, container.clientWidth / Math.max(1, container.scrollWidth)) : 1;
          const fillPct = (minRatio + (1 - minRatio) * progress) * 100;
          progressEl.style.width = `${fillPct.toFixed(1)}%`;
        }
      };

      // 1. Navigation Arrow Buttons (Scroll Left & Right with clean boundary snapping)
      if (prevBtn) {
        prevBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.audio.playClick();
          const step = getScrollStep();
          const targetLeft = container.scrollLeft - step <= 24 ? 0 : container.scrollLeft - step;
          container.scrollTo({ left: targetLeft, behavior: 'smooth' });
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.audio.playClick();
          const step = getScrollStep();
          const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
          const targetLeft = container.scrollLeft + step >= maxScroll - 24 ? maxScroll : container.scrollLeft + step;
          container.scrollTo({ left: targetLeft, behavior: 'smooth' });
        });
      }

      container.addEventListener('scroll', updateTrackState, { passive: true });
      window.addEventListener('resize', updateTrackState, { passive: true });
      requestAnimationFrame(() => updateTrackState());
      setTimeout(updateTrackState, 200);

      // 2. Desktop Mouse Click-and-Drag (keep touch native for smooth swipe momentum)
      let isDown = false;
      let startX = 0;
      let scrollStart = 0;
      let dragDistance = 0;
      let suppressNextClick = false;

      container.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.pointerType === 'touch') return;
        isDown = true;
        startX = e.clientX;
        scrollStart = container.scrollLeft;
        dragDistance = 0;
        suppressNextClick = false;
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDown) return;
        const dx = e.clientX - startX;
        dragDistance = Math.abs(dx);
        if (dragDistance > 6) {
          suppressNextClick = true;
          container.classList.add('is-dragging');
        }
        container.scrollLeft = scrollStart - dx;
      });

      const endDrag = () => {
        if (!isDown) return;
        isDown = false;
        container.classList.remove('is-dragging');
        if (suppressNextClick) {
          setTimeout(() => { suppressNextClick = false; }, 0);
        }
      };

      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      // Prevent link activation only for the immediate click following a mouse drag
      container.addEventListener('click', (e) => {
        if (suppressNextClick && e.detail > 0) {
          e.preventDefault();
          e.stopPropagation();
        }
        suppressNextClick = false;
      }, true);

      // 3. Shift + Mouse Wheel → Horizontal Scroll (uses instant behavior to bypass CSS smooth lag)
      container.addEventListener('wheel', (e) => {
        if (!e.shiftKey) return;
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (!delta) return;
        const maxScroll = container.scrollWidth - container.clientWidth;
        if (maxScroll <= 0) return;
        if (delta < 0 && container.scrollLeft <= 0) return;
        if (delta > 0 && container.scrollLeft >= maxScroll) return;
        e.preventDefault();
        container.scrollBy({ left: delta, behavior: 'instant' });
      }, { passive: false });

      // 4. Keyboard Arrow Navigation (ArrowLeft / ArrowRight when track is focused)
      container.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          container.scrollBy({ left: -getScrollStep(), behavior: 'smooth' });
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          container.scrollBy({ left: getScrollStep(), behavior: 'smooth' });
        }
      });

      // 5. Horizontal Depth Transition Observer
      if ('IntersectionObserver' in window && cards.length > 0) {
        container.classList.add('has-observer');
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              entry.target.classList.toggle('is-in-view', entry.intersectionRatio >= 0.35);
            });
          },
          { root: container, threshold: [0, 0.35, 0.7] }
        );
        cards.forEach((card) => observer.observe(card));
      }
    });
  }

  focusProjectByIndex(idx) {
    const cassette = this.cassettes[idx];
    if (!cassette) return;

    this.focusedCassette = cassette;
    this.targetCameraY = cassette.userData.baseY;

    // Calculate shortest angular offset to rotate this cassette to face camera
    const cassetteAngle = cassette.userData.angle;
    let targetSpin = -cassetteAngle;
    const diff = ((targetSpin - this.spin) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    this.targetSpin = this.spin + diff;

    this.tracker?.select(cassette);
    this.updateActiveMenuItem(idx);
  }

  updateActiveMenuItem(idx) {
    const items = document.querySelectorAll('#project-ul li');
    items.forEach((item, i) => {
      const dist = Math.abs(i - idx);
      item.style.setProperty('--distance', Math.min(dist, 6));
      if (i === idx) {
        item.classList.add('is-active');
      } else {
        item.classList.remove('is-active');
      }
    });

    const ul = document.getElementById('project-ul');
    if (ul) {
      ul.style.setProperty('--active', idx);
    }
  }

  bindEvents() {
    window.addEventListener('resize', this.onResize.bind(this));

    // Pointer events on window & canvas (ignoring card show cases)
    window.addEventListener('pointerdown', this.onPointerDown.bind(this));
    window.addEventListener('pointermove', this.onPointerMove.bind(this));
    window.addEventListener('pointerup', this.onPointerUp.bind(this));
    window.addEventListener('pointercancel', this.onPointerUp.bind(this));
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave.bind(this));

    // Mouse wheel scrolling
    window.addEventListener('wheel', this.onWheel.bind(this), { passive: false });

    // Keyboard controls
    window.addEventListener('keydown', this.onKeyDown.bind(this));

    // Audio toggle button
    const soundBtn = document.querySelector('[data-sound]');
    if (soundBtn) {
      soundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.toggle();
      });
    }
  }

  getCameraZ() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    return aspect < 1 ? Math.min(72, 48 / Math.max(0.66, aspect)) : 48;
  }

  onResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.position.z = this.getCameraZ();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }

  onPointerDown(e) {
    if (e.target.closest('a, button, .projects, .card-showcase, .carousel-container')) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerStart = { x: e.clientX, y: e.clientY };
    this.targetSpin = null;
  }

  onPointerMove(e) {
    this.isPointerInside = true;
    this.tracker?.setPointer(e.clientX, e.clientY);

    this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (this.isDragging) {
      const deltaX = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      const spinDelta = (deltaX / window.innerWidth) * 3.8;
      this.spin += spinDelta;
      this.spinVelocity = spinDelta * 0.7;
    }
  }

  onPointerLeave() {
    this.isPointerInside = false;
    this.tracker?.setPointer(null, null);
  }

  onPointerUp(e) {
    if (!this.isDragging) return;
    this.isDragging = false;

    const dist = Math.hypot(e.clientX - this.pointerStart.x, e.clientY - this.pointerStart.y);
    if (dist < 8) {
      this.checkRaycastClick();
    }
  }

  onWheel(e) {
    if (e.target.closest('.projects, .card-showcase, .carousel-container, .card-section')) return;
    if (window.scrollY > 40) return; // Allow natural page scroll when scrolled past hero
    e.preventDefault();
    this.targetCameraY += e.deltaY * 0.036;
    this.targetSpin = null;
  }

  onKeyDown(e) {
    if (e.key === 'm' || e.key === 'M') {
      this.audio.toggle();
    } else if (e.key === 'ArrowLeft') {
      this.spinVelocity -= 0.05;
      this.targetSpin = null;
    } else if (e.key === 'ArrowRight') {
      this.spinVelocity += 0.05;
      this.targetSpin = null;
    } else if (e.key === 'ArrowUp') {
      this.targetCameraY -= 3.2;
    } else if (e.key === 'ArrowDown') {
      this.targetCameraY += 3.2;
    } else if (e.key === 'Escape') {
      this.focusedCassette = null;
      this.tracker?.select(null);
    }
  }

  checkRaycastClick() {
    if (!this.camera || !this.cassettes.length) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(this.cassettes, true);
    if (intersects.length > 0) {
      let obj = intersects[0].object;
      while (obj && !obj.userData?.project && obj.parent) {
        obj = obj.parent;
      }
      if (obj?.userData?.project) {
        this.focusProjectByIndex(obj.userData.index);

        const targetUrl = obj.userData.project.url;
        if (targetUrl?.startsWith('http')) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        } else if (targetUrl?.startsWith('#')) {
          document.querySelector(targetUrl)?.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
  }

  animate() {
    requestAnimationFrame(this.animate.bind(this));

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.time += dt;

    // 1. Angular Momentum, Spin interpolation & Ambient Tower Orbit
    if (this.targetSpin !== null) {
      this.spin += (this.targetSpin - this.spin) * 0.08;
      if (Math.abs(this.targetSpin - this.spin) < 0.001) {
        this.spin = this.targetSpin;
        this.targetSpin = null;
      }
    } else if (!this.isDragging) {
      const ambientOrbit = (!this.reducedMotion && !this.hoveredCassette && !this.focusedCassette) ? 0.22 * dt : 0;
      this.spin += this.spinVelocity + ambientOrbit;
      this.spinVelocity *= 0.94; // Momentum decay
    }
    this.towerGroup.rotation.y = this.spin;

    // 2. Camera Vertical Scroll Interpolation
    this.cameraY += (this.targetCameraY - this.cameraY) * 0.08;
    this.camera.position.y = this.cameraY;

    // 3. Infinite Seamless Stacking Loop & Continuous Individual 3D Object Rotations
    const halfH = this.towerHeight / 2;
    const fullTurn = Math.PI * 2;
    this.cassettes.forEach((c) => {
      let relativeY = c.userData.baseY - this.cameraY;
      while (relativeY > halfH) relativeY -= this.towerHeight;
      while (relativeY < -halfH) relativeY += this.towerHeight;
      c.position.y = this.cameraY + relativeY;
      c.visible = Math.abs(relativeY) < 38;

      if (!this.reducedMotion) {
        const isInspected = c === this.focusedCassette || c === this.hoveredCassette;
        if (isInspected) {
          // Settle gently to the nearest aligned turn while focused/hovered so the label stays readable
          const nearestTurn = Math.round(c.userData.selfAngleY / fullTurn) * fullTurn;
          c.userData.selfAngleY += (nearestTurn - c.userData.selfAngleY) * Math.min(1, dt * 6);
        } else {
          c.userData.selfAngleY += c.userData.rotSpeedY * dt;
        }

        const phase = c.userData.rotPhase;
        const swayAmp = isInspected ? 0.03 : 1;
        c.rotation.y = c.userData.baseRotY + c.userData.selfAngleY;
        c.rotation.x = c.userData.baseRotX + Math.sin(this.time * 0.9 + phase) * 0.22 * swayAmp;
        c.rotation.z = c.userData.baseRotZ + Math.cos(this.time * 0.75 + phase) * 0.16 * swayAmp;

        // Rotate internal tape spools and white cog hubs around their axle
        if (c.userData.reels) {
          const reelStep = c.userData.reelSpeed * dt;
          for (let r = 0; r < c.userData.reels.length; r++) {
            c.userData.reels[r].rotation.z += reelStep;
          }
        }
      }
    });

    // 4. Raycasting Hover Detection (paused while user hovers card showcase below)
    const isOverShowcase = this.pointer.x >= -1 && this.pointer.x <= 1 && window.scrollY > window.innerHeight * 0.65;
    if (!isOverShowcase) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const intersects = this.raycaster.intersectObjects(this.cassettes, true);
      let hitCassette = null;

      if (intersects.length > 0 && this.isPointerInside) {
        let obj = intersects[0].object;
        while (obj && !obj.userData?.project && obj.parent) {
          obj = obj.parent;
        }
        if (obj?.userData?.project) {
          hitCassette = obj;
        }
      }

      if (hitCassette !== this.hoveredCassette) {
        this.hoveredCassette = hitCassette;
        if (this.hoveredCassette) {
          this.tracker.select(this.hoveredCassette);
          this.updateActiveMenuItem(this.hoveredCassette.userData.index);
        } else if (!this.focusedCassette) {
          this.tracker.select(null);
        }
      }
    }

    // 5. Update HUD Tracker
    this.tracker.update({
      delta: dt,
      isDragging: this.isDragging,
      isFocused: !!this.focusedCassette,
    });

    // 6. Render Scene
    this.renderer.render(this.scene, this.camera);
  }

  getFallbackProjects() {
    return [
      {
        group: 'showcase',
        category: 'SELECTED WORKS',
        name: 'Projects & Experiments',
        description: 'A collection of digital projects, applications, ideas, and experiments built through curiosity.',
        tags: [],
        url: '#featured-projects',
        ctaLabel: 'Explore Featured',
        date: '2026',
      },
      {
        group: 'showcase',
        category: 'WEB DEVELOPMENT',
        name: 'Interactive Websites',
        description: 'Modern frontend applications, immersive interfaces, motion-driven experiences, and web experiments.',
        tags: ['React', 'TypeScript', 'Vite', 'Tailwind', 'GSAP'],
        url: '#featured-projects',
        ctaLabel: 'Explore Featured',
        date: '2026',
      },
      {
        group: 'showcase',
        category: 'AI & AGENTS',
        name: 'Artificial Intelligence',
        description: 'AI applications, intelligent agents, automation, LLM experiments, and AI-powered workflows.',
        tags: ['Gemini API', 'AI APIs', 'Agent systems', 'automation'],
        url: '#featured-projects',
        ctaLabel: 'Explore Featured',
        date: '2026',
      },
      {
        group: 'showcase',
        category: 'CREATIVE TECHNOLOGY',
        name: 'Interactive 3D',
        description: 'Real-time graphics, immersive browser experiences, visual experiments, interactive environments, and creative coding.',
        tags: ['Three.js', 'WebGL', 'React Three Fiber', 'GSAP'],
        url: '#featured-projects',
        ctaLabel: 'Explore Featured',
        date: '2026',
      },
      {
        group: 'showcase',
        category: 'SOFTWARE & SYSTEMS',
        name: 'Developer Playground',
        description: 'Linux, software tooling, open-source experiments, systems programming, and exploring technology.',
        tags: ['Rust', 'Java', 'C', 'Python', 'Linux'],
        url: 'https://github.com/nishankgupta08-byte',
        ctaLabel: 'GitHub Profile',
        date: '2026',
      },
      {
        group: 'featured',
        category: 'FEATURED PROJECT',
        name: 'Nishank — 3D Portfolio',
        description: 'Personal portfolio and interactive web experience.',
        tags: ['HTML', 'CSS', 'JavaScript', 'Three.js', 'WebGL', 'GSAP'],
        url: 'https://nishankgupta08-byte.github.io/nishank/',
        ctaLabel: 'View Project',
        date: '2026',
      },
      {
        group: 'featured',
        category: 'FEATURED PROJECT',
        name: 'Kirti Electronic',
        description: 'E-commerce website and digital storefront.',
        tags: ['React', 'TypeScript', 'Vite', 'Tailwind', 'Supabase', 'Three.js'],
        url: 'https://kirti-electronic2345.vercel.app/',
        ctaLabel: 'View Project',
        date: '2026',
      },
      {
        group: 'featured',
        category: 'FEATURED PROJECT',
        name: 'RANT',
        description: 'Web development agency website and custom web storefront built for small businesses.',
        tags: ['React', 'Vite', 'Tailwind', 'Framer Motion', 'Express'],
        url: 'https://rant-theta.vercel.app/',
        ctaLabel: 'View Project',
        date: '2026',
      },
      {
        group: 'featured',
        category: 'FEATURED PROJECT',
        name: 'Youthinity',
        description: 'Youth-led community platform.',
        tags: ['React', 'TypeScript', 'Vite', 'Supabase', 'GSAP', 'Three.js', 'Framer Motion'],
        url: 'https://youtinity-website.vercel.app',
        ctaLabel: 'View Project',
        date: '2026',
      },
      {
        group: 'featured',
        category: 'FEATURED PROJECT',
        name: 'AI Android App',
        description: 'Android application integrating generative AI.',
        tags: ['Kotlin', 'Android', 'Gemini API'],
        url: 'https://github.com/nishankgupta08-byte/App',
        ctaLabel: 'View Repository',
        date: '2026',
      },
    ];
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new App();
});
