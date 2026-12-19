import * as THREE from 'three';

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createTravertineTexture(anisotropy: number, baseHex = '#d9cfc0'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal sedimentary veining
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.09) * 8 + Math.cos(y * 0.03) * 5;
    const alpha = 0.03 + Math.abs(Math.sin(y * 0.21)) * 0.07;
    ctx.fillStyle = wave > 0 ? `rgba(110, 95, 76, ${alpha})` : `rgba(255, 250, 240, ${alpha})`;
    ctx.fillRect(0, y, 512, 2);
  }
  // Fine stone pores
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    const w = 4 + (i % 14);
    ctx.fillStyle = 'rgba(85, 72, 56, 0.08)';
    ctx.fillRect(x, y, w, 1.5);
  }
  // Architectural ashlar joints
  ctx.strokeStyle = 'rgba(72, 62, 50, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 0 ? 0 : 128;
    for (let x = offset; x <= 512; x += 256) {
      ctx.beginPath();
      ctx.moveTo(x, row * 128);
      ctx.lineTo(x, (row + 1) * 128);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createConcreteTexture(anisotropy: number, baseHex = '#9e9c96'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Board-formed horizontal shuttering planks
  const plankH = 32;
  for (let row = 0; row < 512 / plankH; row++) {
    const shade = (Math.sin(row * 1.9) * 10);
    ctx.fillStyle = shade > 0 ? `rgba(255,255,255,0.04)` : `rgba(30,30,30,0.05)`;
    ctx.fillRect(0, row * plankH, 512, plankH - 1);
    ctx.fillStyle = 'rgba(40,40,38,0.16)';
    ctx.fillRect(0, row * plankH + plankH - 1, 512, 1);
  }
  // Fine grain speckle
  for (let i = 0; i < 1600; i++) {
    const x = (i * 131) % 512;
    const y = (i * 257) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Formwork tie holes
  ctx.fillStyle = 'rgba(40,40,38,0.38)';
  for (let x = 64; x < 512; x += 128) {
    for (let y = 64; y < 512; y += 128) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createWalnutTexture(anisotropy: number, baseHex = '#6e4930'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 2) {
    const g = Math.sin(x * 0.17) * 0.5 + Math.cos(x * 0.04) * 0.5;
    ctx.fillStyle = g > 0 ? 'rgba(40,22,10,0.16)' : 'rgba(210,165,120,0.1)';
    ctx.fillRect(x, 0, 2, 512);
  }
  // Plank seams
  ctx.fillStyle = 'rgba(28,15,6,0.32)';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 1.5, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createGroundGridTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = '#e8e5dd';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(20, 21, 23, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}
