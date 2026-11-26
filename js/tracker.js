// 2D Canvas HUD Tracker Overlay for 3D Cassette Stage
export class Tracker {
  constructor({ canvas, camera, onLock, onTick }) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.camera = camera;
    this.onLock = onLock;
    this.onTick = onTick;

    this.pointer = null;
    this.pointerSpeed = 0;
    this.lastPointer = null;

    this.time = 0;
    this.travel = 0;
    this.opacity = 0;
    this.dim = 0;
    this.reticleState = 0; // 0 = idle, 1 = hover, -1 = dragging

    this.target = null;
    this.targetStartTime = 0;

    this.rings = this.createRings();

    this.onResize();
    window.addEventListener('resize', this.onResize.bind(this));
  }

  createRings() {
    return [
      { angle: 0.2, tiltX: 0.15, tiltZ: -0.2, dash: [4, 8], dashSpeed: 0.6, width: 1, opacity: 0.45, radius: 6.2 },
      { angle: -0.4, tiltX: -0.2, tiltZ: 0.3, dash: [2, 6], dashSpeed: -0.8, width: 1, opacity: 0.35, radius: 7.0 },
    ];
  }

  onResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setPointer(x, y) {
    if (x === null) {
      this.pointer = null;
      return;
    }
    this.lastPointer = this.pointer ? { ...this.pointer } : { x, y };
    this.pointer = { x, y };
  }

  select(cassette) {
    if (!cassette) {
      this.target = null;
      return;
    }
    if (this.target?.cassette === cassette) return;

    this.target = {
      cassette,
      project: cassette.userData.project,
    };
    this.targetStartTime = this.time;
    this.opacity = 1;

    if (this.onLock) {
      this.onLock();
    }
  }

  projectPoint(worldVec) {
    const v = worldVec.clone().project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  measureCassette(cassette) {
    const width = 10.0;
    const height = 6.4;
    const thickness = 1.2;

    const corners = [
      new THREE.Vector3(-width / 2, -height / 2, -thickness / 2),
      new THREE.Vector3(width / 2, -height / 2, -thickness / 2),
      new THREE.Vector3(width / 2, height / 2, -thickness / 2),
      new THREE.Vector3(-width / 2, height / 2, -thickness / 2),
      new THREE.Vector3(-width / 2, -height / 2, thickness / 2),
      new THREE.Vector3(width / 2, -height / 2, thickness / 2),
      new THREE.Vector3(width / 2, height / 2, thickness / 2),
      new THREE.Vector3(-width / 2, height / 2, thickness / 2),
    ];

    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    for (const localCorner of corners) {
      const worldCorner = localCorner.clone().applyMatrix4(cassette.matrixWorld);
      const proj = this.projectPoint(worldCorner);
      if (!proj) return null;

      minX = Math.min(minX, proj.x);
      minY = Math.min(minY, proj.y);
      maxX = Math.max(maxX, proj.x);
      maxY = Math.max(maxY, proj.y);
    }

    return {
      left: minX,
      top: minY,
      width: maxX - minX,
      height: maxY - minY,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
    };
  }

  update({ delta, isDragging, isFocused }) {
    this.time += delta;
    this.travel += delta * 1.5;

    const ctx = this.context;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // Fade target opacity
    if (!this.target) {
      this.opacity = Math.max(0, this.opacity - delta * 3.5);
    } else {
      this.opacity = Math.min(1, this.opacity + delta * 4.0);
    }

    // Spotlight Dimming
    const targetDim = isFocused ? 0.72 : 0;
    this.dim += (targetDim - this.dim) * Math.min(delta * 6, 1);

    // Reticle state
    const targetReticle = this.target ? 1 : isDragging ? -1 : 0;
    this.reticleState += (targetReticle - this.reticleState) * Math.min(delta * 10, 1);

    if (this.target && this.opacity > 0.01) {
      const rect = this.measureCassette(this.target.cassette);
      if (rect) {
        if (this.dim > 0.01) {
          this.drawSpotlight(rect);
        }

        ctx.save();
        ctx.globalAlpha = this.opacity;

        // Draw HUD Elements
        this.drawCornerBrackets(rect);
        this.drawOrbitalRings(this.target.cassette);
        this.drawTitle(this.target.project, rect);

        ctx.restore();
      }
    }

    // Draw Crosshair Reticle Cursor
    this.drawReticle();
  }

  drawSpotlight(rect) {
    const ctx = this.context;
    const radius = Math.max(rect.width, rect.height) * 1.35;
    const gradient = ctx.createRadialGradient(
      rect.centerX,
      rect.centerY,
      radius * 0.4,
      rect.centerX,
      rect.centerY,
      radius * 2.2
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, `rgba(0, 0, 0, ${this.dim})`);

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  }

  drawCornerBrackets(rect) {
    const ctx = this.context;
    const bracketSize = Math.min(18, rect.width * 0.15, rect.height * 0.2);
    const pad = 6;
    const left = rect.left - pad;
    const top = rect.top - pad;
    const right = rect.left + rect.width + pad;
    const bottom = rect.top + rect.height + pad;

    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'square';

    // Top-Left
    ctx.beginPath();
    ctx.moveTo(left, top + bracketSize);
    ctx.lineTo(left, top);
    ctx.lineTo(left + bracketSize, top);
    ctx.stroke();

    // Top-Right
    ctx.beginPath();
    ctx.moveTo(right - bracketSize, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, top + bracketSize);
    ctx.stroke();

    // Bottom-Left
    ctx.beginPath();
    ctx.moveTo(left, bottom - bracketSize);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left + bracketSize, bottom);
    ctx.stroke();

    // Bottom-Right
    ctx.beginPath();
    ctx.moveTo(right - bracketSize, bottom);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right, bottom - bracketSize);
    ctx.stroke();

    // Subtle technical center crosshair
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(rect.centerX - 10, rect.centerY);
    ctx.lineTo(rect.centerX + 10, rect.centerY);
    ctx.moveTo(rect.centerX, rect.centerY - 10);
    ctx.lineTo(rect.centerX, rect.centerY + 10);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  drawOrbitalRings(cassette) {
    const ctx = this.context;
    const worldPos = new THREE.Vector3();
    cassette.getWorldPosition(worldPos);

    ctx.save();
    this.rings.forEach((ring, idx) => {
      const segments = 36;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.setLineDash(ring.dash);
      ctx.lineDashOffset = this.travel * ring.dashSpeed * 8;

      ctx.beginPath();
      let started = false;

      for (let i = 0; i <= segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        const local = new THREE.Vector3(
          Math.cos(theta) * ring.radius,
          Math.sin(theta) * (ring.radius * 0.4),
          Math.sin(theta) * (ring.radius * 0.7)
        );
        local.applyAxisAngle(new THREE.Vector3(1, 0, 0), ring.tiltX);
        local.applyAxisAngle(new THREE.Vector3(0, 0, 1), ring.tiltZ);

        const worldP = local.applyMatrix4(cassette.matrixWorld);
        const proj = this.projectPoint(worldP);
        if (!proj) continue;

        if (!started) {
          ctx.moveTo(proj.x, proj.y);
          started = true;
        } else {
          ctx.lineTo(proj.x, proj.y);
        }
      }
      ctx.stroke();

      // Traveling Spark Particle
      const sparkTheta = ((this.travel * ring.dashSpeed * 0.3) % 1) * Math.PI * 2;
      const sparkLocal = new THREE.Vector3(
        Math.cos(sparkTheta) * ring.radius,
        Math.sin(sparkTheta) * (ring.radius * 0.4),
        Math.sin(sparkTheta) * (ring.radius * 0.7)
      );
      sparkLocal.applyAxisAngle(new THREE.Vector3(1, 0, 0), ring.tiltX);
      sparkLocal.applyAxisAngle(new THREE.Vector3(0, 0, 1), ring.tiltZ);
      const sparkProj = this.projectPoint(sparkLocal.applyMatrix4(cassette.matrixWorld));

      if (sparkProj) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sparkProj.x, sparkProj.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  drawTitle(project, rect) {
    if (!project) return;
    const ctx = this.context;
    const elapsed = this.time - this.targetStartTime;

    // Typewriter letter animation
    const title = (project.name || '').toUpperCase();
    const charsToShow = Math.min(title.length, Math.floor(elapsed * 45));
    const currentTitle = title.slice(0, charsToShow);

    const year = project.date ? project.date.split('-')[0] : '2026';
    const category = project.category || 'Nishank Gupta';
    const actionLabel = project.url?.startsWith('http') ? 'OPEN ↗' : 'EXPLORE ↓';
    const meta = `${category}  ·  ${year}  ·  ${actionLabel}`;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'bottom';

    // Shadow for legibility over 3D cassettes
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 6;

    // Title
    ctx.font = 'bold 15px Inter, -apple-system, sans-serif';
    ctx.letterSpacing = '-0.2px';
    ctx.fillText(currentTitle, Math.round(rect.left), Math.round(rect.top) - 24);

    // Subtitle Metadata
    if (elapsed > 0.15) {
      ctx.font = '500 12px "Space Grotesk", monospace';
      ctx.fillStyle = 'rgba(242, 242, 242, 0.7)';
      ctx.fillText(meta, Math.round(rect.left), Math.round(rect.top) - 8);
    }

    ctx.restore();
  }

  drawReticle() {
    if (!this.pointer) return;
    const ctx = this.context;
    const { x, y } = this.pointer;

    const baseRadius = 8 + this.reticleState * 4;
    const wobble = Math.sin(this.time * 6) * (1 + Math.max(this.reticleState, 0));
    const r = Math.max(5, baseRadius + wobble);

    const tickGap = 2 + Math.max(this.reticleState, 0) * 2;
    const tickLen = 5 - Math.min(this.reticleState, 0) * 2;
    const rot = this.time * (0.8 + Math.max(this.reticleState, 0) * 2.5);

    ctx.save();
    ctx.globalAlpha = 0.95;

    // Outer Circle
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // 4 Rotating Ticks
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = rot + (i * Math.PI) / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      ctx.moveTo(x + cos * (r + tickGap), y + sin * (r + tickGap));
      ctx.lineTo(x + cos * (r + tickGap + tickLen), y + sin * (r + tickGap + tickLen));
    }
    ctx.stroke();

    // Center 2x2 white dot
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);

    ctx.restore();
  }
}
