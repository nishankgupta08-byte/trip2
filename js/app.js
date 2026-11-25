// Main Application Controller for bizar.ro recreation
import { AudioEngine } from './audio.js';
import { createCassetteMesh, createTapeSpoolTexture } from './cassette.js';
import { Tracker } from './tracker.js';

class App {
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
    this.stepY = 2.45; // Vertical spacing between cassettes in tower

    this.focusedCassette = null;
    this.targetSpin = null;
    this.hoveredCassette = null;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-999, -999);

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

    // 2. Setup Three.js Scene, Camera, Renderer
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.012);

    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 0, 31);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // 3. Studio Lighting (Key + Dual Rim lights for glossy plastic edges)
    this.setupLighting();

    // 4. Build Procedural Cassette Tower
    this.buildTower();

    // 5. Setup HUD Tracker Overlay
    this.tracker = new Tracker({
      canvas: this.trackerCanvas,
      camera: this.camera,
      onLock: () => this.audio.playClick(),
      onTick: () => this.audio.playClick(),
    });

    // 6. Populate DOM Project List & Horizontal Card Carousels
    this.populateProjectList();
    this.populateCardCarousels();
    this.initCarouselInteractions();

    // 7. Bind Event Handlers
    this.bindEvents();

    // Fade in experience
    requestAnimationFrame(() => {
      document.documentElement.classList.add('is-ready');
    });

    // Start Render Loop
    this.lastTime = performance.now();
    this.animate();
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
    // Golden spiral phyllotaxis angle
    const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~2.3999 rad
    const baseRadius = 2.4;

    this.towerHeight = count * this.stepY;
    const startY = -this.towerHeight / 2;

    this.projects.forEach((project, idx) => {
      const cassette = createCassetteMesh(project, idx, sharedTapeTexture);

      const angle = idx * goldenAngle + (rnd() - 0.5) * 0.45;
      const radius = baseRadius + (rnd() - 0.5) * 0.8;
      const y = startY + idx * this.stepY;

      // Position in cylinder
      cassette.position.x = Math.sin(angle) * radius;
      cassette.position.z = Math.cos(angle) * radius;
      cassette.position.y = y;

      // Orientation: tangent to cylinder + slight physical tilt
      cassette.rotation.y = angle + Math.PI / 2 + (rnd() - 0.5) * 0.16;
      cassette.rotation.x = (rnd() - 0.5) * 0.14;
      cassette.rotation.z = (rnd() - 0.5) * 0.14;

      // Store home properties for wrapping and picking
      cassette.userData.baseY = y;
      cassette.userData.angle = angle;
      cassette.userData.radius = radius;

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
      a.target = '_blank';
      a.rel = 'noopener noreferrer';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'projects__name';
      nameSpan.textContent = proj.name;

      const detailsSpan = document.createElement('span');
      detailsSpan.className = 'projects__details';
      const year = proj.date ? proj.date.split('-')[0] : '2026';
      detailsSpan.textContent = `, ${proj.client || 'Bizarro'}, ${year}`;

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
    const featuredTrack = document.getElementById('track-featured');
    const appleTrack = document.getElementById('track-apple');
    const activeTheoryTrack = document.getElementById('track-active-theory');
    const unit9Track = document.getElementById('track-unit9');
    const experimentsTrack = document.getElementById('track-experiments');

    const featuredKeywords = [
      'WebGPU Toys', 'Apple Vision Pro', 'Xbox Museum', 'Age of Learning',
      'Gudu Records', 'NASA Force', 'Norm Law', 'Norm Ai', 'Tarot',
      'Adventure Time', 'Trolli', 'Hogwarts'
    ];

    const featuredProjects = [];
    const appleProjects = [];
    const activeTheoryProjects = [];
    const unit9Projects = [];
    const experimentProjects = [];

    this.projects.forEach((proj, idx) => {
      const pWithIdx = { ...proj, originalIndex: idx };
      const name = (proj.name || '').toLowerCase();
      const client = (proj.client || '').toLowerCase();

      // Curated highlights
      if (featuredKeywords.some(kw => (proj.name || '').includes(kw)) && featuredProjects.length < 12) {
        featuredProjects.push(pWithIdx);
      }

      // Grouped by studio / domain
      if (client.includes('apple')) {
        appleProjects.push(pWithIdx);
      } else if (client.includes('active theory')) {
        activeTheoryProjects.push(pWithIdx);
      } else if (client.includes('unit9')) {
        unit9Projects.push(pWithIdx);
      } else {
        experimentProjects.push(pWithIdx);
      }
    });

    const renderTrack = (track, list) => {
      if (!track) return;
      track.innerHTML = '';
      list.forEach((proj) => {
        track.appendChild(this.createCardElement(proj, proj.originalIndex));
      });
    };

    renderTrack(featuredTrack, featuredProjects);
    renderTrack(appleTrack, appleProjects);
    renderTrack(activeTheoryTrack, activeTheoryProjects);
    renderTrack(unit9Track, unit9Projects);
    renderTrack(experimentsTrack, experimentProjects);
  }

  createCardElement(proj, idx) {
    const card = document.createElement('article');
    card.className = 'project-card';
    card.setAttribute('role', 'listitem');
    card.dataset.index = idx;

    const year = proj.date ? proj.date.split('-')[0] : '2026';
    const client = proj.client || 'Bizarro';
    const tags = this.inferProjectTags(proj);
    const desc = this.inferProjectDescription(proj);

    card.innerHTML = `
      <div class="project-card__media">
        <div class="project-card__badges">
          <span class="project-card__client-badge">${client}</span>
          <span class="project-card__year">${year}</span>
        </div>
        <div class="project-card__cassette-art">
          <div class="cassette-graphic" aria-hidden="true">
            <span class="cassette-spool"></span>
            <span class="cassette-spool"></span>
          </div>
          <span class="project-card__tape-window">CASSETTE #${String(idx + 1).padStart(2, '0')}</span>
        </div>
      </div>
      <div class="project-card__content">
        <div>
          <h3 class="project-card__title">${proj.name}</h3>
          <p class="project-card__desc">${desc}</p>
        </div>
        <div>
          <div class="project-card__tags">
            ${tags.map(t => `<span class="project-tag">${t}</span>`).join('')}
          </div>
          <div class="project-card__footer">
            <a
              class="project-card__cta"
              href="${proj.url || '#'}"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View ${proj.name} project"
            >
              <span>View Project</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M7 17L17 7M17 7H7M17 7V17"/>
              </svg>
            </a>
          </div>
        </div>
      </div>
    `;

    // Interactive audio feedback & 3D tower synchronization
    card.addEventListener('mouseenter', () => {
      this.audio.playClick();
      const cassette = this.cassettes[idx];
      if (cassette) {
        this.hoveredCassette = cassette;
        this.tracker.select(cassette);
      }
    });

    return card;
  }

  inferProjectTags(proj) {
    const name = (proj.name || '').toLowerCase();
    const client = (proj.client || '').toLowerCase();

    if (name.includes('webgpu') || name.includes('toy')) {
      return ['WebGPU', 'Compute Shaders', 'Real-Time 3D'];
    } else if (client.includes('apple') || name.includes('apple')) {
      return ['Vision Pro', 'Spatial WebGL', 'Three.js'];
    } else if (client.includes('active theory') || name.includes('xbox')) {
      return ['WebGL', 'GLSL', 'Interactive Timeline'];
    } else if (client.includes('airbnb')) {
      return ['Canvas 2D', 'Micro-Interactions', 'Animation'];
    } else if (client.includes('unit9')) {
      return ['3D Experience', 'WebGL', 'Sound Reactive'];
    } else if (name.includes('audio') || name.includes('record') || name.includes('gudu')) {
      return ['Web Audio API', 'Interactive Synth', 'WebGL'];
    } else {
      return ['Creative Tech', 'Three.js', 'Real-Time'];
    }
  }

  inferProjectDescription(proj) {
    const name = proj.name || 'Creative Experiment';
    const client = proj.client || 'Bizarro';

    if (name.includes('WebGPU')) {
      return 'Cutting-edge compute shader experiments and interactive GPU particle systems for the modern web.';
    } else if (client === 'Apple') {
      return 'High-fidelity spatial WebGL interactive experience engineered for Apple flagship hardware releases.';
    } else if (client === 'Active Theory') {
      return 'Award-winning interactive 3D digital experience with custom shaders and fluid camera choreographies.';
    } else if (client === 'UNIT9') {
      return 'Immersive commercial brand campaign combining interactive 3D graphics and responsive sound design.';
    } else if (client === 'Airbnb') {
      return 'Sophisticated UI interactions and motion-driven design system engineering for global product releases.';
    } else if (client === 'National Design Studio') {
      return 'Editorial digital platform with precision typography and responsive 3D visualization systems.';
    } else {
      return `Art-directed interactive creative engineering project created in collaboration with ${client}.`;
    }
  }

  // ==========================================================================
  // Vertical Track Controls (Desktop Drag/Wheel/Arrows + Touch Scrolling)
  // ==========================================================================
  initCarouselInteractions() {
    const containers = document.querySelectorAll('.carousel-container');

    containers.forEach((container) => {
      const carouselId = container.id;
      const prevBtn = document.querySelector(`.carousel-arrow--prev[data-target="${carouselId}"]`);
      const nextBtn = document.querySelector(`.carousel-arrow--next[data-target="${carouselId}"]`);

      // Determine step distance from current card height + gap
      const getScrollStep = () => {
        const firstCard = container.querySelector('.project-card');
        return firstCard ? firstCard.offsetHeight + 20 : 230;
      };

      // Boundary state updater for vertical navigation arrows
      const updateArrows = () => {
        const maxScroll = container.scrollHeight - container.clientHeight;
        if (prevBtn) {
          prevBtn.disabled = container.scrollTop <= 6;
        }
        if (nextBtn) {
          nextBtn.disabled = container.scrollTop >= maxScroll - 6;
        }
      };

      // 1. Navigation Arrow Buttons (Scroll Up & Down)
      if (prevBtn) {
        prevBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.audio.playClick();
          container.scrollBy({ top: -getScrollStep(), behavior: 'smooth' });
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.audio.playClick();
          container.scrollBy({ top: getScrollStep(), behavior: 'smooth' });
        });
      }

      container.addEventListener('scroll', updateArrows, { passive: true });
      setTimeout(updateArrows, 150);

      // 2. Desktop Click-and-Drag to Scroll Vertically
      let isDown = false;
      let startY = 0;
      let scrollStart = 0;
      let dragDistance = 0;

      container.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return; // Only primary mouse button
        isDown = true;
        startY = e.clientY;
        scrollStart = container.scrollTop;
        dragDistance = 0;
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDown) return;
        const dy = e.clientY - startY;
        dragDistance = Math.abs(dy);
        if (dragDistance > 6) {
          container.classList.add('is-dragging');
        }
        container.scrollTop = scrollStart - dy;
      });

      const endDrag = () => {
        if (!isDown) return;
        isDown = false;
        container.classList.remove('is-dragging');
      };

      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      // Prevent link activation when drag was intentional
      container.addEventListener('click', (e) => {
        if (dragDistance > 6) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      // 3. Keyboard Arrow Navigation (ArrowUp / ArrowDown)
      container.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          container.scrollBy({ top: -getScrollStep(), behavior: 'smooth' });
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          container.scrollBy({ top: getScrollStep(), behavior: 'smooth' });
        }
      });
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

    this.tracker.select(cassette);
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

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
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
    this.tracker.setPointer(e.clientX, e.clientY);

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
    this.tracker.setPointer(null, null);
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
    this.targetCameraY += e.deltaY * 0.022;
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
      this.targetCameraY -= 1.8;
    } else if (e.key === 'ArrowDown') {
      this.targetCameraY += 1.8;
    } else if (e.key === 'Escape') {
      this.focusedCassette = null;
      this.tracker.select(null);
    }
  }

  checkRaycastClick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(this.cassettes, true);
    if (intersects.length > 0) {
      let obj = intersects[0].object;
      while (obj && !obj.userData?.project && obj.parent) {
        obj = obj.parent;
      }
      if (obj?.userData?.project) {
        this.focusProjectByIndex(obj.userData.index);

        if (obj.userData.project.url) {
          window.open(obj.userData.project.url, '_blank');
        }
      }
    }
  }

  animate() {
    requestAnimationFrame(this.animate.bind(this));

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    // 1. Angular Momentum & Spin interpolation
    if (this.targetSpin !== null) {
      this.spin += (this.targetSpin - this.spin) * 0.08;
      if (Math.abs(this.targetSpin - this.spin) < 0.001) {
        this.spin = this.targetSpin;
        this.targetSpin = null;
      }
    } else if (!this.isDragging) {
      this.spin += this.spinVelocity;
      this.spinVelocity *= 0.94; // Momentum decay
    }
    this.towerGroup.rotation.y = this.spin;

    // 2. Camera Vertical Scroll Interpolation
    this.cameraY += (this.targetCameraY - this.cameraY) * 0.08;
    this.camera.position.y = this.cameraY;

    // 3. Infinite Seamless Stacking Loop: Wrap cassettes when they move far away
    const halfH = this.towerHeight / 2;
    this.cassettes.forEach((c) => {
      let relativeY = c.userData.baseY - this.cameraY;
      while (relativeY > halfH) relativeY -= this.towerHeight;
      while (relativeY < -halfH) relativeY += this.towerHeight;
      c.position.y = this.cameraY + relativeY;
    });

    // 4. Raycasting Hover Detection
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
      { name: 'WebGPU Toys', client: 'Bizarro', date: '2026-11-09', url: 'https://webgpu.toys/' },
      { name: 'Age of Learning', client: 'Bizarro', date: '2026-08-01', url: 'https://age-of-learning.bizarro.dev/' },
      { name: 'Gudu Records', client: 'Bizarro', date: '2026-06-01', url: 'https://www.gudurecords.co/' },
      { name: 'NASA Force', client: 'National Design Studio', date: '2026-04-01', url: 'https://nasaforce.gov/' },
      { name: 'Apple Vision Pro', client: 'Apple', date: '2023-09-01', url: 'https://apple.com/' },
      { name: 'Xbox Museum', client: 'Active Theory', date: '2021-11-01', url: 'https://museum.xbox.com/' },
    ];
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new App();
});
