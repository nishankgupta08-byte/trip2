// Procedural 3D Audio Cassette Generator for Nishank Gupta's Portfolio

export function createTapeSpoolTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#161616';
  ctx.fillRect(0, 0, 512, 512);

  // Concentric magnetic tape windings with subtle randomized grayscale shading
  for (let r = 250; r > 24; r -= 1.6) {
    const val = Math.floor(22 + Math.random() * 40);
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${val}, ${val}, ${val})`;
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createLabelTexture(project, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.scale(0.5, 0.5);

  // Alternating between clean off-white Sony HF style and smoky slate
  const isDarkCard = index % 4 === 1;
  ctx.fillStyle = isDarkCard ? '#121214' : '#f5f5f7';
  ctx.fillRect(0, 0, 1024, 512);

  // Outer precision technical borders
  ctx.strokeStyle = isDarkCard ? '#27272a' : '#d4d4d8';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 1024 - 40, 512 - 40);

  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, 1024 - 56, 512 - 56);

  // Vintage Cassette Brand Header
  ctx.fillStyle = isDarkCard ? '#ffffff' : '#09090b';
  ctx.font = '900 24px Inter, sans-serif';
  ctx.letterSpacing = '1px';
  ctx.fillText('NISHANK', 55, 62);

  ctx.font = 'bold 20px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#ef4444'; // Red accent mark common on vintage tapes
  ctx.fillText('HF-90', 185, 62);

  ctx.font = '500 16px "Space Grotesk", monospace';
  ctx.fillStyle = isDarkCard ? '#71717a' : '#71717a';
  ctx.fillText('NORMAL BIAS 120µs EQ  ·  TYPE I', 640, 62);

  // Center cassette cutout window with tape gauge markings
  ctx.fillStyle = isDarkCard ? '#050505' : '#e4e4e7';
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(190, 145, 644, 222, 12);
  } else {
    ctx.rect(190, 145, 644, 222);
  }
  ctx.fill();
  ctx.stroke();

  // Tape window center ruler ticks
  ctx.strokeStyle = isDarkCard ? '#3f3f46' : '#a1a1aa';
  ctx.lineWidth = 2;
  for (let x = 460; x <= 564; x += 13) {
    ctx.beginPath();
    ctx.moveTo(x, 240);
    ctx.lineTo(x, 260);
    ctx.stroke();
  }

  // Project Title (Bold, authentic typography clamped within tape bounds)
  ctx.fillStyle = isDarkCard ? '#ffffff' : '#09090b';
  ctx.font = 'bold 40px Inter, sans-serif';
  const title = (project.name || 'Untitled').toUpperCase();
  ctx.fillText(title, 55, 112, 914);

  // Footer metadata: Category, Year, Index
  ctx.font = '600 20px "Space Grotesk", sans-serif';
  ctx.fillStyle = isDarkCard ? '#a1a1aa' : '#52525b';
  const category = project.category || 'Nishank Gupta';
  const year = project.date ? project.date.split('-')[0] : '2026';
  ctx.fillText(`${category.toUpperCase()}  ·  ${year}`, 55, 435);

  ctx.font = 'bold 26px "Space Grotesk", monospace';
  ctx.fillStyle = isDarkCard ? '#71717a' : '#71717a';
  ctx.fillText(String(index + 1).padStart(2, '0'), 930, 435);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

let sharedAssets = null;

function getSharedAssets(sharedTapeTexture) {
  if (sharedAssets && sharedAssets.tapeTexture === sharedTapeTexture) {
    return sharedAssets;
  }

  const width = 10.0;
  const height = 6.4;
  const thickness = 1.15;

  const leftSpoolGeos = [];
  const rightSpoolGeos = [];
  for (let i = 0; i < 5; i++) {
    const leftPackRatio = 0.4 + i * 0.12;
    const rightPackRatio = 1.0 - (leftPackRatio - 0.4);
    const lg = new THREE.CylinderGeometry(1.05 * leftPackRatio + 0.5, 1.05 * leftPackRatio + 0.5, thickness * 0.72, 24);
    lg.rotateX(Math.PI / 2);
    leftSpoolGeos.push(lg);

    const rg = new THREE.CylinderGeometry(1.05 * rightPackRatio + 0.5, 1.05 * rightPackRatio + 0.5, thickness * 0.72, 24);
    rg.rotateX(Math.PI / 2);
    rightSpoolGeos.push(rg);
  }

  const cogGeo = new THREE.CylinderGeometry(0.68, 0.68, thickness * 0.8, 12);
  cogGeo.rotateX(Math.PI / 2);

  const screwGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10);
  screwGeo.rotateX(Math.PI / 2);

  sharedAssets = {
    tapeTexture: sharedTapeTexture,
    width,
    height,
    thickness,
    shellGeo: new THREE.BoxGeometry(width, height, thickness),
    shellMat: new THREE.MeshPhysicalMaterial({
      color: 0x16161c,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.52,
      reflectivity: 0.95,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      depthWrite: false,
    }),
    rimGeo: new THREE.BoxGeometry(width * 0.98, height * 0.98, thickness * 1.04),
    rimMat: new THREE.MeshPhysicalMaterial({
      color: 0x1b1b22,
      roughness: 0.2,
      metalness: 0.12,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    labelGeo: new THREE.PlaneGeometry(width * 0.93, height * 0.84),
    leftSpoolGeos,
    rightSpoolGeos,
    tapeSpoolMat: new THREE.MeshStandardMaterial({
      map: sharedTapeTexture,
      roughness: 0.75,
      metalness: 0.15,
    }),
    cogGeo,
    cogMat: new THREE.MeshStandardMaterial({
      color: 0xf5f5f5,
      roughness: 0.25,
      metalness: 0.05,
    }),
    shieldGeo: new THREE.BoxGeometry(3.6, 1.3, thickness * 0.82),
    shieldMat: new THREE.MeshStandardMaterial({
      color: 0x968266,
      roughness: 0.3,
      metalness: 0.85,
    }),
    feltGeo: new THREE.BoxGeometry(0.75, 0.28, 0.35),
    feltMat: new THREE.MeshStandardMaterial({
      color: 0xb9381c,
      roughness: 0.95,
    }),
    screwGeo,
    screwMat: new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.2,
      metalness: 0.92,
    }),
  };

  return sharedAssets;
}

export function createCassetteMesh(project, index, sharedTapeTexture) {
  const assets = getSharedAssets(sharedTapeTexture);
  const { width, height, thickness } = assets;

  const group = new THREE.Group();
  group.name = `cassette-${index}`;

  // 1. Smoky Clear Plastic Shell & Bevel Rim
  const shell = new THREE.Mesh(assets.shellGeo, assets.shellMat);
  group.add(shell);

  const rim = new THREE.Mesh(assets.rimGeo, assets.rimMat);
  group.add(rim);

  // 2. Sticker Label (Front & Back)
  const labelTexture = createLabelTexture(project, index);
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTexture,
    roughness: 0.35,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const labelFront = new THREE.Mesh(assets.labelGeo, labelMat);
  labelFront.position.z = thickness / 2 + 0.01;
  group.add(labelFront);

  const labelBack = new THREE.Mesh(assets.labelGeo, labelMat);
  labelBack.position.z = -thickness / 2 - 0.01;
  labelBack.rotation.y = Math.PI;
  group.add(labelBack);

  // 3. Spool Hubs & Wound Tape Cylinders (exposed as rotating reels)
  const hubSpacing = 4.25;
  const spoolY = 0.15;
  const packIdx = index % 5;

  const leftSpool = new THREE.Mesh(assets.leftSpoolGeos[packIdx], assets.tapeSpoolMat);
  leftSpool.position.set(-hubSpacing / 2, spoolY, 0);
  group.add(leftSpool);

  const rightSpool = new THREE.Mesh(assets.rightSpoolGeos[packIdx], assets.tapeSpoolMat);
  rightSpool.position.set(hubSpacing / 2, spoolY, 0);
  group.add(rightSpool);

  const leftCog = new THREE.Mesh(assets.cogGeo, assets.cogMat);
  leftCog.position.set(-hubSpacing / 2, spoolY, 0);
  group.add(leftCog);

  const rightCog = new THREE.Mesh(assets.cogGeo, assets.cogMat);
  rightCog.position.set(hubSpacing / 2, spoolY, 0);
  group.add(rightCog);

  // 4. Central Window Metallic Head Shield
  const shield = new THREE.Mesh(assets.shieldGeo, assets.shieldMat);
  shield.position.set(0, -height / 2 + 0.85, 0);
  group.add(shield);

  // 5. Pressure Felt Pad
  const felt = new THREE.Mesh(assets.feltGeo, assets.feltMat);
  felt.position.set(0, -height / 2 + 0.48, 0);
  group.add(felt);

  // 6. Corner Phillips Screws
  const screwCoords = [
    [-width / 2 + 0.45, height / 2 - 0.45],
    [width / 2 - 0.45, height / 2 - 0.45],
    [-width / 2 + 0.45, -height / 2 + 0.45],
    [width / 2 - 0.45, -height / 2 + 0.45],
  ];
  screwCoords.forEach(([sx, sy]) => {
    const screwFront = new THREE.Mesh(assets.screwGeo, assets.screwMat);
    screwFront.position.set(sx, sy, thickness / 2 + 0.015);
    group.add(screwFront);

    const screwBack = new THREE.Mesh(assets.screwGeo, assets.screwMat);
    screwBack.position.set(sx, sy, -thickness / 2 - 0.015);
    group.add(screwBack);
  });

  group.userData = {
    project,
    index,
    reels: [leftSpool, rightSpool, leftCog, rightCog],
  };

  return group;
}
