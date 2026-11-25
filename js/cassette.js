// Procedural 3D Audio Cassette Generator matching bizar.ro's authentic vintage aesthetic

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
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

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
  ctx.fillText('BIZARRO', 55, 62);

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

  // Project Title (Bold, authentic typography)
  ctx.fillStyle = isDarkCard ? '#ffffff' : '#09090b';
  ctx.font = 'bold 42px Inter, sans-serif';
  const title = (project.name || 'Untitled').toUpperCase();
  ctx.fillText(title, 55, 112);

  // Footer metadata: Client, Year, Index
  ctx.font = '600 20px "Space Grotesk", sans-serif';
  ctx.fillStyle = isDarkCard ? '#a1a1aa' : '#52525b';
  const client = project.client || 'Bizarro';
  const year = project.date ? project.date.split('-')[0] : '2026';
  ctx.fillText(`${client.toUpperCase()}  ·  ${year}`, 55, 435);

  ctx.font = 'bold 26px "Space Grotesk", monospace';
  ctx.fillStyle = isDarkCard ? '#71717a' : '#71717a';
  ctx.fillText(String(index + 1).padStart(2, '0'), 930, 435);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function createCassetteMesh(project, index, sharedTapeTexture) {
  const group = new THREE.Group();
  group.name = `cassette-${index}`;
  group.userData = { project, index };

  const width = 10.0;
  const height = 6.4;
  const thickness = 1.15;

  // 1. Smoky Clear Plastic Shell
  const shellGeo = new THREE.BoxGeometry(width, height, thickness);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0x111114,
    roughness: 0.12,
    metalness: 0.08,
    transmission: 0.68,
    transparent: true,
    opacity: 0.9,
    ior: 1.54,
    reflectivity: 0.95,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    depthWrite: true,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  group.add(shell);

  // Raised edge bevel / ridge rim
  const rimGeo = new THREE.BoxGeometry(width * 0.98, height * 0.98, thickness * 1.04);
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: 0x141418,
    roughness: 0.18,
    metalness: 0.1,
    transmission: 0.5,
    transparent: true,
    opacity: 0.6,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  group.add(rim);

  // 2. Sticker Label (Front & Back)
  const labelGeo = new THREE.PlaneGeometry(width * 0.93, height * 0.84);
  const labelTexture = createLabelTexture(project, index);
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTexture,
    roughness: 0.35,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const labelFront = new THREE.Mesh(labelGeo, labelMat);
  labelFront.position.z = thickness / 2 + 0.01;
  group.add(labelFront);

  const labelBack = new THREE.Mesh(labelGeo, labelMat);
  labelBack.position.z = -thickness / 2 - 0.01;
  labelBack.rotation.y = Math.PI;
  group.add(labelBack);

  // 3. Spool Hubs & Wound Tape Cylinders
  const hubSpacing = 4.25;
  const spoolY = 0.15;

  // Unique tape pack sizes per cassette (as in original packs.left / packs.right)
  const leftPackRatio = 0.4 + (index % 5) * 0.12;
  const rightPackRatio = 1.0 - (leftPackRatio - 0.4);

  const leftSpoolGeo = new THREE.CylinderGeometry(1.05 * leftPackRatio + 0.5, 1.05 * leftPackRatio + 0.5, thickness * 0.72, 32);
  leftSpoolGeo.rotateX(Math.PI / 2);

  const rightSpoolGeo = new THREE.CylinderGeometry(1.05 * rightPackRatio + 0.5, 1.05 * rightPackRatio + 0.5, thickness * 0.72, 32);
  rightSpoolGeo.rotateX(Math.PI / 2);

  const tapeSpoolMat = new THREE.MeshStandardMaterial({
    map: sharedTapeTexture,
    roughness: 0.75,
    metalness: 0.15,
  });

  const leftSpool = new THREE.Mesh(leftSpoolGeo, tapeSpoolMat);
  leftSpool.position.set(-hubSpacing / 2, spoolY, 0);
  group.add(leftSpool);

  const rightSpool = new THREE.Mesh(rightSpoolGeo, tapeSpoolMat);
  rightSpool.position.set(hubSpacing / 2, spoolY, 0);
  group.add(rightSpool);

  // White plastic cog hubs with 6 teeth
  const cogMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f5,
    roughness: 0.25,
    metalness: 0.05,
  });
  const cogGeo = new THREE.CylinderGeometry(0.68, 0.68, thickness * 0.8, 18);
  cogGeo.rotateX(Math.PI / 2);

  const leftCog = new THREE.Mesh(cogGeo, cogMat);
  leftCog.position.set(-hubSpacing / 2, spoolY, 0);
  group.add(leftCog);

  const rightCog = new THREE.Mesh(cogGeo, cogMat);
  rightCog.position.set(hubSpacing / 2, spoolY, 0);
  group.add(rightCog);

  // 4. Central Window Metallic Head Shield
  const shieldGeo = new THREE.BoxGeometry(3.6, 1.3, thickness * 0.82);
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x968266, // Vintage bronze brass
    roughness: 0.3,
    metalness: 0.85,
  });
  const shield = new THREE.Mesh(shieldGeo, shieldMat);
  shield.position.set(0, -height / 2 + 0.85, 0);
  group.add(shield);

  // 5. Pressure Felt Pad
  const feltGeo = new THREE.BoxGeometry(0.75, 0.28, 0.35);
  const feltMat = new THREE.MeshStandardMaterial({
    color: 0xb9381c, // Vintage reddish felt
    roughness: 0.95,
  });
  const felt = new THREE.Mesh(feltGeo, feltMat);
  felt.position.set(0, -height / 2 + 0.48, 0);
  group.add(felt);

  // 6. Corner Phillips Screws
  const screwGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12);
  screwGeo.rotateX(Math.PI / 2);
  const screwMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.2,
    metalness: 0.92,
  });
  const screwCoords = [
    [-width / 2 + 0.45, height / 2 - 0.45],
    [width / 2 - 0.45, height / 2 - 0.45],
    [-width / 2 + 0.45, -height / 2 + 0.45],
    [width / 2 - 0.45, -height / 2 + 0.45],
  ];
  screwCoords.forEach(([sx, sy]) => {
    const screwFront = new THREE.Mesh(screwGeo, screwMat);
    screwFront.position.set(sx, sy, thickness / 2 + 0.015);
    group.add(screwFront);

    const screwBack = new THREE.Mesh(screwGeo, screwMat);
    screwBack.position.set(sx, sy, -thickness / 2 - 0.015);
    group.add(screwBack);
  });

  return group;
}
