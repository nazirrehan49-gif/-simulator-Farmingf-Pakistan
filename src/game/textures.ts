import * as THREE from 'three';

export interface TextureBundle {
  hoodSideMap: THREE.CanvasTexture;
  hoodNormalMap: THREE.DataTexture;
  hoodRoughMap: THREE.CanvasTexture;
  canopyTopMap: THREE.CanvasTexture;
  grilleMap: THREE.CanvasTexture;
  dashGaugeMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  tireNormalMap: THREE.DataTexture;
  tireRoughMap: THREE.CanvasTexture;
  tireSidewallMap: THREE.CanvasTexture;
  drillFrontDecal: THREE.CanvasTexture;
  drillNormalMap: THREE.DataTexture;
  drillRoughMap: THREE.CanvasTexture;
  soilDryMap: THREE.CanvasTexture;
  soilDryNormal: THREE.DataTexture;
  soilTilledMap: THREE.CanvasTexture;
  soilTilledNormal: THREE.DataTexture;
  rockHillMap: THREE.CanvasTexture;
  rockHillNormal: THREE.DataTexture;
  grassTerraceMap: THREE.CanvasTexture;
  grassTerraceNormal: THREE.DataTexture;
  houseTextures: Record<'brick' | 'mud' | 'whitewash' | 'terracotta' | 'concrete', THREE.CanvasTexture>;
  houseNormal: THREE.DataTexture;
  windowGlassMap: THREE.CanvasTexture;
  tinRoofNormal: THREE.DataTexture;
  strawMap: THREE.CanvasTexture;
  strawNormal: THREE.DataTexture;
  woodBarkMap: THREE.CanvasTexture;
  woodBarkNormal: THREE.DataTexture;
  leafClusterMap: THREE.CanvasTexture;
  grassBladeMap: THREE.CanvasTexture;
  cropStalkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleSoftMap: THREE.CanvasTexture;
  castIronNormal: THREE.DataTexture;
  tireSidewallNormal: THREE.DataTexture;
  canopyNormal: THREE.DataTexture;
  stackedStoneMap: THREE.CanvasTexture;
  stackedStoneNormal: THREE.DataTexture;
  hazardStripeMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/**
 * Generates a tileable tangent-space NormalMap DataTexture from a grayscale height canvas via Sobel filtering.
 */
function heightCanvasToNormalTex(
  canvas: HTMLCanvasElement,
  strength: number,
  maxAniso: number,
  repeat = 1,
): THREE.DataTexture {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;

      const idx = (y * w + x) * 4;
      out[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.floor(((dz / len) * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  if (repeat !== 1) tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function configureColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeat = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (repeat !== 1) tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function configureDataTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeat = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (repeat !== 1) tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): TextureBundle {
  const all: THREE.Texture[] = [];
  const reg = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // --- 1. RTX Heavy Metal Al-Ghazi New Holland 480 Hood Side (1024x512) + Normal + Roughness ---
  const [hoodC, hoodCtx] = makeCanvas(1024, 512);
  const [hoodH, hoodHCtx] = makeCanvas(512, 256);
  const [hoodR, hoodRCtx] = makeCanvas(512, 256);

  const hGrad = hoodCtx.createLinearGradient(0, 0, 0, 512);
  hGrad.addColorStop(0, '#dc5623');
  hGrad.addColorStop(0.42, '#c84218');
  hGrad.addColorStop(0.84, '#ab3310');
  hGrad.addColorStop(1, '#78260e');
  hoodCtx.fillStyle = hGrad;
  hoodCtx.fillRect(0, 0, 1024, 512);

  hoodHCtx.fillStyle = '#808080';
  hoodHCtx.fillRect(0, 0, 512, 256);
  hoodRCtx.fillStyle = '#404040'; // deep enameled clearcoat base
  hoodRCtx.fillRect(0, 0, 512, 256);

  const rndH = seededRand(101);
  // Subtle orange-peel automotive enamel grain + brushed sheen
  for (let i = 0; i < 2400; i++) {
    const x = rndH() * 1024;
    const y = rndH() * 512;
    hoodCtx.fillStyle = rndH() > 0.5 ? 'rgba(255,215,175,0.03)' : 'rgba(42,10,2,0.045)';
    hoodCtx.fillRect(x, y, 28 + rndH() * 38, 1.5);
  }
  for (let i = 0; i < 3600; i++) {
    const v = Math.floor(114 + rndH() * 26);
    hoodHCtx.fillStyle = `rgb(${v},${v},${v})`;
    hoodHCtx.fillRect(rndH() * 512, rndH() * 256, 2, 2);
  }
  // Micro-scratches, tiny paint chips along creases, subtle oily grime streaks
  for (let i = 0; i < 160; i++) {
    const sx = rndH() * 1024;
    const sy = rndH() * 512;
    hoodCtx.strokeStyle = rndH() > 0.25 ? 'rgba(245,192,160,0.16)' : 'rgba(54,48,46,0.34)';
    hoodCtx.lineWidth = rndH() > 0.8 ? 1.8 : 1.0;
    hoodCtx.beginPath();
    hoodCtx.moveTo(sx, sy);
    hoodCtx.lineTo(sx + (rndH() - 0.5) * 48, sy + (rndH() - 0.5) * 16);
    hoodCtx.stroke();
    hoodRCtx.fillStyle = 'rgba(210,210,210,0.22)';
    hoodRCtx.fillRect(sx * 0.5, sy * 0.5, 14, 6);
  }
  // Subtle diesel oil film streaks below louvers
  for (let i = 0; i < 18; i++) {
    const ox = 80 + rndH() * 200;
    const og = hoodCtx.createLinearGradient(ox, 330, ox, 512);
    og.addColorStop(0, 'rgba(28,18,10,0.34)');
    og.addColorStop(1, 'rgba(28,18,10,0.0)');
    hoodCtx.fillStyle = og;
    hoodCtx.fillRect(ox, 330, 6 + rndH() * 8, 175);
  }

  // Deep stamped panel seams & weld rivets with AO halo
  for (const sx of [290, 740]) {
    hoodCtx.fillStyle = 'rgba(22,6,2,0.72)';
    hoodCtx.fillRect(sx, 0, 5, 512);
    hoodCtx.fillStyle = 'rgba(255,180,145,0.32)';
    hoodCtx.fillRect(sx + 5, 0, 2, 512);
    hoodHCtx.fillStyle = '#141414';
    hoodHCtx.fillRect(sx * 0.5, 0, 3, 256);
    for (let ry = 24; ry < 500; ry += 50) {
      hoodCtx.fillStyle = '#5c1e0a';
      hoodCtx.beginPath();
      hoodCtx.arc(sx + 17, ry, 5.5, 0, Math.PI * 2);
      hoodCtx.fill();
      hoodCtx.fillStyle = 'rgba(255,200,165,0.52)';
      hoodCtx.beginPath();
      hoodCtx.arc(sx + 15.5, ry - 1.5, 2.2, 0, Math.PI * 2);
      hoodCtx.fill();
      hoodHCtx.fillStyle = '#f2f2f2';
      hoodHCtx.beginPath();
      hoodHCtx.arc((sx + 17) * 0.5, ry * 0.5, 3, 0, Math.PI * 2);
      hoodHCtx.fill();
    }
  }

  // Deep recessed black NH 850 engine cooling louver vents
  hoodCtx.fillStyle = 'rgba(18,12,10,0.45)';
  hoodCtx.fillRect(68, 86, 224, 326);
  for (let i = 0; i < 7; i++) {
    const lx = 80 + i * 30;
    hoodCtx.fillStyle = '#0c0b0e';
    hoodCtx.fillRect(lx, 98, 17, 300);
    hoodCtx.fillStyle = 'rgba(255,155,105,0.42)';
    hoodCtx.fillRect(lx + 17, 98, 5, 300);
    hoodHCtx.fillStyle = '#080808';
    hoodHCtx.fillRect(lx * 0.5, 49, 9, 150);
    hoodHCtx.fillStyle = '#f2f2f2';
    hoodHCtx.fillRect((lx + 17) * 0.5, 49, 3, 150);
  }

  // Twin stamped horizontal body ribs
  for (const ry of [182, 336]) {
    hoodCtx.fillStyle = 'rgba(255,190,150,0.45)';
    hoodCtx.fillRect(0, ry, 1024, 9);
    hoodCtx.fillStyle = 'rgba(42,10,2,0.62)';
    hoodCtx.fillRect(0, ry + 9, 1024, 11);
    hoodHCtx.fillStyle = '#f6f6f6';
    hoodHCtx.fillRect(0, ry * 0.5, 512, 5);
    hoodHCtx.fillStyle = '#181818';
    hoodHCtx.fillRect(0, (ry + 9) * 0.5, 512, 6);
  }

  // Authentic Pakistani New Holland NH 850 emblem stripe
  hoodCtx.fillStyle = '#141a3e';
  hoodCtx.fillRect(320, 220, 680, 104);
  hoodCtx.fillStyle = '#f4f6f9';
  hoodCtx.fillRect(320, 210, 680, 10);
  hoodCtx.fillRect(320, 324, 680, 10);
  hoodCtx.fillStyle = '#e5981d';
  hoodCtx.fillRect(772, 220, 228, 104);

  hoodCtx.beginPath();
  hoodCtx.arc(384, 272, 34, 0, Math.PI * 2);
  hoodCtx.fillStyle = '#ffffff';
  hoodCtx.fill();
  hoodCtx.strokeStyle = '#183878';
  hoodCtx.lineWidth = 6;
  hoodCtx.stroke();
  hoodCtx.fillStyle = '#183878';
  hoodCtx.font = '900 25px sans-serif';
  hoodCtx.textAlign = 'center';
  hoodCtx.fillText('NH', 384, 281);

  hoodCtx.fillStyle = '#f9fafb';
  hoodCtx.font = '900 48px sans-serif';
  hoodCtx.textAlign = 'left';
  hoodCtx.fillText('NEW HOLLAND', 432, 290);
  hoodCtx.fillStyle = '#14100d';
  hoodCtx.font = '900 66px sans-serif';
  hoodCtx.fillText('850', 804, 296);

  // Authentic lower chassis oil/field dust weathering
  const dustG = hoodCtx.createLinearGradient(0, 375, 0, 512);
  dustG.addColorStop(0, 'rgba(98,66,38,0)');
  dustG.addColorStop(1, 'rgba(84,56,32,0.58)');
  hoodCtx.fillStyle = dustG;
  hoodCtx.fillRect(0, 375, 1024, 137);
  const dustRG = hoodRCtx.createLinearGradient(0, 185, 0, 256);
  dustRG.addColorStop(0, 'rgba(220,220,220,0)');
  dustRG.addColorStop(1, 'rgba(245,245,245,0.85)');
  hoodRCtx.fillStyle = dustRG;
  hoodRCtx.fillRect(0, 185, 512, 71);

  const hoodSideMap = reg(configureColorTex(hoodC, maxAniso, 1, true));
  const hoodNormalMap = reg(heightCanvasToNormalTex(hoodH, 3.0, maxAniso));
  hoodNormalMap.wrapS = THREE.ClampToEdgeWrapping;
  hoodNormalMap.wrapT = THREE.ClampToEdgeWrapping;
  const hoodRoughMap = reg(configureDataTex(hoodR, maxAniso, 1, true));

  // --- 2. Cream Canopy Top ("AL.GHAZI TRACTORS LTD.") ---
  const [canC, canCtx] = makeCanvas(512, 512);
  const cGrad = canCtx.createRadialGradient(256, 256, 30, 256, 256, 370);
  cGrad.addColorStop(0, '#eee4cd');
  cGrad.addColorStop(0.7, '#d6c6a2');
  cGrad.addColorStop(1, '#ae9872');
  canCtx.fillStyle = cGrad;
  canCtx.fillRect(0, 0, 512, 512);
  const rndCan = seededRand(199);
  for (let i = 0; i < 2400; i++) {
    canCtx.fillStyle = rndCan() > 0.5 ? 'rgba(110,84,56,0.09)' : 'rgba(255,248,232,0.07)';
    canCtx.fillRect(rndCan() * 512, rndCan() * 512, 10, 4);
  }
  for (let x = 32; x < 512; x += 64) {
    canCtx.fillStyle = 'rgba(102,82,54,0.2)';
    canCtx.fillRect(x, 0, 7, 512);
  }
  canCtx.strokeStyle = '#125a30';
  canCtx.lineWidth = 10;
  canCtx.strokeRect(18, 18, 476, 476);
  canCtx.fillStyle = '#12542d';
  canCtx.font = 'bold 34px sans-serif';
  canCtx.textAlign = 'center';
  canCtx.fillText('AL.GHAZI TRACTORS LTD.', 256, 78);
  canCtx.save();
  canCtx.translate(256, 444);
  canCtx.rotate(Math.PI);
  canCtx.fillText('AL.GHAZI TRACTORS LTD.', 0, 0);
  canCtx.restore();
  canCtx.save();
  canCtx.translate(64, 256);
  canCtx.rotate(-Math.PI / 2);
  canCtx.font = 'bold 28px sans-serif';
  canCtx.fillText('NEW HOLLAND • PAKISTAN', 0, 0);
  canCtx.restore();
  canCtx.save();
  canCtx.translate(448, 256);
  canCtx.rotate(Math.PI / 2);
  canCtx.font = 'bold 28px sans-serif';
  canCtx.fillText('NEW HOLLAND • PAKISTAN', 0, 0);
  canCtx.restore();
  const canopyTopMap = reg(configureColorTex(canC, maxAniso, 1, true));

  // --- 3. NH 850 Dark Metallic Charcoal Nose Grille with Heavy Honeycomb Mesh ---
  const [grC, grCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#101215';
  grCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 12) {
    grCtx.fillStyle = y % 24 === 0 ? '#272a30' : '#0a0b0e';
    grCtx.fillRect(16, y, 480, 7);
  }
  for (let x = 44; x < 480; x += 44) {
    grCtx.fillStyle = '#2d3138';
    grCtx.fillRect(x, 12, 6, 488);
  }
  // Heavy gunmetal charcoal surround border matching real NH 850 front mask
  grCtx.strokeStyle = '#262930';
  grCtx.lineWidth = 28;
  grCtx.strokeRect(14, 14, 484, 484);
  grCtx.strokeStyle = '#434852';
  grCtx.lineWidth = 8;
  for (let i = -512; i < 1024; i += 44) {
    grCtx.beginPath();
    grCtx.moveTo(i, 0);
    grCtx.lineTo(i + 512, 512);
    grCtx.stroke();
    grCtx.beginPath();
    grCtx.moveTo(i + 512, 0);
    grCtx.lineTo(i, 512);
    grCtx.stroke();
  }
  grCtx.strokeStyle = '#a5aab4';
  grCtx.lineWidth = 5;
  grCtx.strokeRect(28, 28, 456, 456);
  const grilleMap = reg(configureColorTex(grC, maxAniso));

  // --- 4. Tractor Instrument Gauge Cluster Dial ---
  const [dgC, dgCtx] = makeCanvas(256, 128);
  dgCtx.fillStyle = '#1b1a18';
  dgCtx.fillRect(0, 0, 256, 128);
  const drawGauge = (cx: number, cy: number, r: number, label: string, needleAng: number) => {
    dgCtx.beginPath();
    dgCtx.arc(cx, cy, r, 0, Math.PI * 2);
    dgCtx.fillStyle = '#0f1012';
    dgCtx.fill();
    dgCtx.strokeStyle = '#d4d8de';
    dgCtx.lineWidth = 4;
    dgCtx.stroke();
    for (let i = -2.2; i <= 0.7; i += 0.35) {
      dgCtx.strokeStyle = i > 0.2 ? '#ef4444' : '#f3f4f6';
      dgCtx.lineWidth = 2;
      dgCtx.beginPath();
      dgCtx.moveTo(cx + Math.cos(i) * (r - 10), cy + Math.sin(i) * (r - 10));
      dgCtx.lineTo(cx + Math.cos(i) * (r - 3), cy + Math.sin(i) * (r - 3));
      dgCtx.stroke();
    }
    dgCtx.strokeStyle = '#f97316';
    dgCtx.lineWidth = 2.5;
    dgCtx.beginPath();
    dgCtx.moveTo(cx, cy);
    dgCtx.lineTo(cx + Math.cos(needleAng) * (r - 10), cy + Math.sin(needleAng) * (r - 10));
    dgCtx.stroke();
    dgCtx.fillStyle = '#d1d5db';
    dgCtx.font = 'bold 9px sans-serif';
    dgCtx.textAlign = 'center';
    dgCtx.fillText(label, cx, cy + 16);
  };
  drawGauge(72, 64, 42, 'RPM', -1.2);
  drawGauge(152, 64, 28, 'TEMP', -0.9);
  drawGauge(214, 64, 24, 'FUEL', -0.4);
  const dashGaugeMap = reg(configureColorTex(dgC, maxAniso, 1, true));

  // --- 5. Heavy Molded Rubber/Plastic Deep-Lug Tire Tread + Normal + Roughness + Sidewall ---
  const [ttC, ttCtx] = makeCanvas(512, 256);
  const [tbC, tbCtx] = makeCanvas(512, 256);
  const [trC, trCtx] = makeCanvas(512, 256);

  // Baked ochre soil inside tread valleys
  ttCtx.fillStyle = '#33261c';
  ttCtx.fillRect(0, 0, 512, 256);
  tbCtx.fillStyle = '#121212';
  tbCtx.fillRect(0, 0, 512, 256);
  trCtx.fillStyle = '#ececec';
  trCtx.fillRect(0, 0, 512, 256);

  const rndT = seededRand(303);
  for (let i = 0; i < 4200; i++) {
    ttCtx.fillStyle = rndT() > 0.42 ? 'rgba(138,100,66,0.34)' : 'rgba(20,18,16,0.42)';
    ttCtx.fillRect(rndT() * 512, rndT() * 256, 4 + rndT() * 5, 2 + rndT() * 3);
  }
  const lugCount = 12;
  const stepX = 512 / lugCount;
  for (let i = -1; i <= lugCount; i++) {
    const x = i * stepX;
    const drawLug = (lx: number, y1: number, y2: number) => {
      ttCtx.fillStyle = '#101013';
      ttCtx.beginPath();
      ttCtx.moveTo(lx, y1);
      ttCtx.lineTo(lx + stepX * 0.42, y1);
      ttCtx.lineTo(lx + stepX * 0.86, y2);
      ttCtx.lineTo(lx + stepX * 0.42, y2);
      ttCtx.closePath();
      ttCtx.fill();

      tbCtx.fillStyle = '#ffffff';
      tbCtx.beginPath();
      tbCtx.moveTo(lx, y1);
      tbCtx.lineTo(lx + stepX * 0.42, y1);
      tbCtx.lineTo(lx + stepX * 0.86, y2);
      tbCtx.lineTo(lx + stepX * 0.42, y2);
      tbCtx.closePath();
      tbCtx.fill();

      trCtx.fillStyle = '#585858';
      trCtx.beginPath();
      trCtx.moveTo(lx, y1);
      trCtx.lineTo(lx + stepX * 0.42, y1);
      trCtx.lineTo(lx + stepX * 0.86, y2);
      trCtx.lineTo(lx + stepX * 0.42, y2);
      trCtx.closePath();
      trCtx.fill();
    };
    drawLug(x, 8, 120);
    drawLug(x + stepX * 0.5, 248, 136);
  }
  const tireTreadMap = reg(configureColorTex(ttC, maxAniso));
  const tireNormalMap = reg(heightCanvasToNormalTex(tbC, 6.0, maxAniso));
  const tireRoughMap = reg(configureDataTex(trC, maxAniso));

  // Embossed Radial Tire Sidewall Texture
  const [swC, swCtx] = makeCanvas(512, 512);
  swCtx.fillStyle = '#101114';
  swCtx.fillRect(0, 0, 512, 512);
  swCtx.strokeStyle = '#25262b';
  swCtx.lineWidth = 4;
  swCtx.beginPath();
  swCtx.arc(256, 256, 178, 0, Math.PI * 2);
  swCtx.stroke();
  swCtx.beginPath();
  swCtx.arc(256, 256, 212, 0, Math.PI * 2);
  swCtx.stroke();
  const swDust = swCtx.createRadialGradient(256, 256, 200, 256, 256, 256);
  swDust.addColorStop(0, 'rgba(110,78,48,0)');
  swDust.addColorStop(1, 'rgba(110,78,48,0.20)');
  swCtx.fillStyle = swDust;
  swCtx.fillRect(0, 0, 512, 512);
  const textRing = '  GENERAL TYRE • 14.9-28 • HEAVY DUTY • PAKISTAN  ';
  swCtx.save();
  swCtx.translate(256, 256);
  swCtx.fillStyle = '#4c4e58';
  swCtx.font = 'bold 16px sans-serif';
  swCtx.textAlign = 'center';
  for (let i = 0; i < textRing.length; i++) {
    swCtx.save();
    swCtx.rotate((i / textRing.length) * Math.PI * 2);
    swCtx.fillText(textRing[i], 0, -189);
    swCtx.restore();
  }
  swCtx.restore();
  const tireSidewallMap = reg(configureColorTex(swC, maxAniso, 1, true));

  // --- 6. Al-Qasim Seed Drill Hopper (1024x512) + Normal + Roughness (Chipped steel, weld beads, dried mud!) ---
  const [drC, drCtx] = makeCanvas(1024, 512);
  const [drH, drHCtx] = makeCanvas(512, 256);
  const [drR, drRCtx] = makeCanvas(512, 256);

  const dGrad = drCtx.createLinearGradient(0, 0, 0, 512);
  dGrad.addColorStop(0, '#e6221a');
  dGrad.addColorStop(0.55, '#c91712');
  dGrad.addColorStop(1, '#8c0c08');
  drCtx.fillStyle = dGrad;
  drCtx.fillRect(0, 0, 1024, 512);

  drHCtx.fillStyle = '#808080';
  drHCtx.fillRect(0, 0, 512, 256);
  drRCtx.fillStyle = '#4c4c4c'; // painted industrial enamel steel
  drRCtx.fillRect(0, 0, 512, 256);

  const rndDR = seededRand(252);
  // Subtle welded sheet grain & scratches (confined to bare painted steel)
  for (let i = 0; i < 120; i++) {
    const sx = rndDR() * 1024;
    const sy = rndDR() * 512;
    drCtx.strokeStyle = rndDR() > 0.35 ? 'rgba(255,190,170,0.14)' : 'rgba(54,48,46,0.28)';
    drCtx.lineWidth = rndDR() > 0.8 ? 1.8 : 0.9;
    drCtx.beginPath();
    drCtx.moveTo(sx, sy);
    drCtx.lineTo(sx + (rndDR() - 0.5) * 44, sy + (rndDR() - 0.5) * 16);
    drCtx.stroke();
    drRCtx.fillStyle = 'rgba(180,180,180,0.16)';
    drRCtx.fillRect(sx * 0.5, sy * 0.5, 10, 6);
  }

  drCtx.strokeStyle = 'rgba(255,155,125,0.4)';
  drCtx.lineWidth = 8;
  drCtx.strokeRect(18, 24, 988, 464);
  drHCtx.strokeStyle = '#d0d0d0';
  drHCtx.lineWidth = 4;
  drHCtx.strokeRect(9, 12, 494, 232);

  // Weld bolts around border
  for (let bx = 42; bx < 1000; bx += 78) {
    drCtx.fillStyle = '#5c0a07';
    drCtx.beginPath();
    drCtx.arc(bx, 40, 6, 0, Math.PI * 2);
    drCtx.arc(bx, 470, 6, 0, Math.PI * 2);
    drCtx.fill();
    drHCtx.fillStyle = '#f0f0f0';
    drHCtx.beginPath();
    drHCtx.arc(bx * 0.5, 20, 3.5, 0, Math.PI * 2);
    drHCtx.arc(bx * 0.5, 235, 3.5, 0, Math.PI * 2);
    drHCtx.fill();
  }

  // Heavy lower dirt splatter & caked mud droplets (strictly along bottom skirt!)
  const drGrime = drCtx.createLinearGradient(0, 355, 0, 512);
  drGrime.addColorStop(0, 'rgba(84,52,28,0)');
  drGrime.addColorStop(1, 'rgba(66,38,18,0.82)');
  drCtx.fillStyle = drGrime;
  drCtx.fillRect(0, 355, 1024, 157);
  for (let i = 0; i < 420; i++) {
    const mx = rndDR() * 1024;
    const my = 385 + Math.pow(rndDR(), 0.72) * 125;
    const mr = 2 + rndDR() * 6.5;
    drCtx.fillStyle = rndDR() > 0.4 ? 'rgba(64,38,20,0.68)' : 'rgba(118,78,44,0.48)';
    drCtx.beginPath();
    drCtx.arc(mx, my, mr, 0, Math.PI * 2);
    drCtx.fill();
    drHCtx.fillStyle = '#c8c8c8';
    drHCtx.beginPath();
    drHCtx.arc(mx * 0.5, my * 0.5, mr * 0.5, 0, Math.PI * 2);
    drHCtx.fill();
    drRCtx.fillStyle = '#f2f2f2';
    drRCtx.beginPath();
    drRCtx.arc(mx * 0.5, my * 0.5, mr * 0.6, 0, Math.PI * 2);
    drRCtx.fill();
  }

  // Crisp Al-Qasim badges drawn cleanly over weathered steel plate
  drCtx.fillStyle = '#f5da2c';
  drCtx.fillRect(44, 84, 272, 112);
  drCtx.strokeStyle = '#1d7533';
  drCtx.lineWidth = 8;
  drCtx.strokeRect(44, 84, 272, 112);
  drCtx.fillStyle = '#1a5a28';
  drCtx.font = 'bold 26px sans-serif';
  drCtx.textAlign = 'center';
  drCtx.fillText('WHEAT • SEED DRILL', 180, 134);
  drCtx.fillStyle = '#c21810';
  drCtx.font = 'bold 22px sans-serif';
  drCtx.fillText('ZERO TILLAGE 11', 180, 172);

  drCtx.fillStyle = '#1c3ca8';
  drCtx.fillRect(368, 76, 288, 124);
  drCtx.strokeStyle = '#ffffff';
  drCtx.lineWidth = 8;
  drCtx.strokeRect(368, 76, 288, 124);
  drCtx.fillStyle = '#ffffff';
  drCtx.font = '900 32px sans-serif';
  drCtx.fillText('AL-QASIM', 512, 128);
  drCtx.font = 'bold 20px sans-serif';
  drCtx.fillStyle = '#ffe252';
  drCtx.fillText('ENGINEERING WORKS', 512, 166);

  drCtx.fillStyle = '#f7f7f7';
  drCtx.fillRect(708, 84, 272, 112);
  drCtx.strokeStyle = '#b91c1c';
  drCtx.lineWidth = 8;
  drCtx.strokeRect(708, 84, 272, 112);
  drCtx.fillStyle = '#1e3a8a';
  drCtx.font = '900 32px sans-serif';
  drCtx.fillText('AGRO PAK', 844, 136);
  drCtx.fillStyle = '#b91c1c';
  drCtx.font = 'bold 22px sans-serif';
  drCtx.fillText('PUNJAB • 2026', 844, 172);

  drCtx.fillStyle = '#facc15';
  drCtx.fillRect(408, 372, 208, 48);
  drCtx.fillStyle = '#1f2937';
  drCtx.font = 'bold 22px sans-serif';
  drCtx.fillText('11-BLADE PTO', 512, 405);

  const drillFrontDecal = reg(configureColorTex(drC, maxAniso, 1, true));
  const drillNormalMap = reg(heightCanvasToNormalTex(drH, 2.8, maxAniso));
  drillNormalMap.wrapS = THREE.ClampToEdgeWrapping;
  drillNormalMap.wrapT = THREE.ClampToEdgeWrapping;
  const drillRoughMap = reg(configureDataTex(drR, maxAniso, 1, true));

  // --- 7. RTX Dry Cloddy Reddish-Ochre Pakistani Farmland Soil (1024x1024) + Deep Normal Map ---
  const [sdC, sdCtx] = makeCanvas(1024, 1024);
  const [sdbC, sdbCtx] = makeCanvas(512, 512);
  sdCtx.fillStyle = '#9b6e48';
  sdCtx.fillRect(0, 0, 1024, 1024);
  sdbCtx.fillStyle = '#7c7c7c';
  sdbCtx.fillRect(0, 0, 512, 512);
  const rndS = seededRand(404);
  // Broad organic loam moisture patches
  for (let i = 0; i < 620; i++) {
    const x = rndS() * 1024;
    const y = rndS() * 1024;
    const r = 24 + rndS() * 88;
    const g = sdCtx.createRadialGradient(x, y, 4, x, y, r);
    const dark = rndS() > 0.48;
    g.addColorStop(0, dark ? 'rgba(72,46,24,0.32)' : 'rgba(192,146,100,0.28)');
    g.addColorStop(1, 'rgba(155,110,72,0)');
    sdCtx.fillStyle = g;
    sdCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Subtle dry sun-baked clay crack lines
  sdCtx.strokeStyle = 'rgba(56,34,18,0.42)';
  sdbCtx.strokeStyle = '#181818';
  for (let i = 0; i < 160; i++) {
    let cx = rndS() * 1024;
    let cy = rndS() * 1024;
    sdCtx.lineWidth = 1.5;
    sdbCtx.lineWidth = 1.2;
    sdCtx.beginPath();
    sdbCtx.beginPath();
    sdCtx.moveTo(cx, cy);
    sdbCtx.moveTo(cx * 0.5, cy * 0.5);
    for (let s = 0; s < 4; s++) {
      cx += (rndS() - 0.5) * 46;
      cy += (rndS() - 0.5) * 46;
      sdCtx.lineTo(cx, cy);
      sdbCtx.lineTo(cx * 0.5, cy * 0.5);
    }
    sdCtx.stroke();
    sdbCtx.stroke();
  }
  // High-density clods, gravel & reddish grit
  for (let i = 0; i < 42000; i++) {
    const x = rndS() * 1024;
    const y = rndS() * 1024;
    const sz = 1.2 + rndS() * 4.5;
    const tone = rndS();
    sdCtx.fillStyle =
      tone < 0.32
        ? 'rgba(58,36,20,0.58)'
        : tone < 0.68
          ? 'rgba(134,90,56,0.48)'
          : tone < 0.9
            ? 'rgba(196,152,108,0.40)'
            : 'rgba(164,148,132,0.52)'; // occasional limestone pebble
    sdCtx.fillRect(x, y, sz, sz * (0.65 + rndS() * 0.65));
    const bv = Math.floor(32 + tone * 210);
    sdbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    sdbCtx.fillRect(x * 0.5, y * 0.5, sz * 0.55, sz * 0.55);
  }
  // Dry golden wheat straw flecks scattered across field
  for (let i = 0; i < 3200; i++) {
    const x = rndS() * 1024;
    const y = rndS() * 1024;
    const ang = rndS() * Math.PI;
    const len = 5 + rndS() * 12;
    sdCtx.strokeStyle = rndS() > 0.3 ? 'rgba(218,184,114,0.55)' : 'rgba(124,108,88,0.52)';
    sdCtx.lineWidth = 1.6;
    sdCtx.beginPath();
    sdCtx.moveTo(x, y);
    sdCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    sdCtx.stroke();
  }
  const soilDryMap = reg(configureColorTex(sdC, maxAniso, 16));
  const soilDryNormal = reg(heightCanvasToNormalTex(sdbC, 3.8, maxAniso, 16));

  // --- 8. RTX Wet Freshly Tilled Deep Dark Furrowed Soil (1024x512) + Crisp Ridge Normal Map ---
  const [stC, stCtx] = makeCanvas(1024, 512);
  const [stbC, stbCtx] = makeCanvas(512, 256);
  stCtx.fillStyle = '#3e2310';
  stCtx.fillRect(0, 0, 1024, 512);
  stbCtx.fillStyle = '#303030';
  stbCtx.fillRect(0, 0, 512, 256);
  const furrows = 16;
  const fw = 1024 / furrows;
  for (let i = 0; i < furrows; i++) {
    const x = i * fw;
    const fGrad = stCtx.createLinearGradient(x, 0, x + fw, 0);
    fGrad.addColorStop(0.0, '#1e0f06');
    fGrad.addColorStop(0.24, '#3a200e');
    fGrad.addColorStop(0.52, '#784824');
    fGrad.addColorStop(0.76, '#482813');
    fGrad.addColorStop(1.0, '#1e0f06');
    stCtx.fillStyle = fGrad;
    stCtx.fillRect(x, 0, fw + 1, 512);

    const bGrad = stbCtx.createLinearGradient(x * 0.5, 0, (x + fw) * 0.5, 0);
    bGrad.addColorStop(0.0, '#040404');
    bGrad.addColorStop(0.5, '#ffffff');
    bGrad.addColorStop(1.0, '#040404');
    stbCtx.fillStyle = bGrad;
    stbCtx.fillRect(x * 0.5, 0, fw * 0.5 + 1, 256);
  }
  const rndST = seededRand(505);
  for (let i = 0; i < 16000; i++) {
    const x = rndST() * 1024;
    const y = rndST() * 512;
    const sz = 2 + rndST() * 6.5;
    stCtx.fillStyle = rndST() > 0.44 ? 'rgba(28,14,6,0.58)' : 'rgba(154,102,58,0.42)';
    stCtx.fillRect(x, y, sz, sz * 0.85);
    const bv = rndST() > 0.5 ? 215 : 40;
    stbCtx.fillStyle = `rgba(${bv},${bv},${bv},0.55)`;
    stbCtx.fillRect(x * 0.5, y * 0.5, sz * 0.5, sz * 0.5);
  }
  const soilTilledMap = reg(configureColorTex(stC, maxAniso, 16));
  const soilTilledNormal = reg(heightCanvasToNormalTex(stbC, 5.8, maxAniso, 16));

  // --- 9. RTX Stratified Potohar / Margalla Mountain Rock Strata (1024x1024) + Deep Fracture Normal ---
  const [rkC, rkCtx] = makeCanvas(1024, 1024);
  const [rkbC, rkbCtx] = makeCanvas(512, 512);
  rkCtx.fillStyle = '#7c6550';
  rkCtx.fillRect(0, 0, 1024, 1024);
  rkbCtx.fillStyle = '#787878';
  rkbCtx.fillRect(0, 0, 512, 512);
  const rndR = seededRand(606);
  // Tilted sedimentary rock strata layers
  for (let i = 0; i < 200; i++) {
    const y = rndR() * 1024;
    const h = 10 + rndR() * 28;
    const tone = rndR();
    rkCtx.fillStyle =
      tone < 0.3
        ? 'rgba(84,68,54,0.46)'
        : tone < 0.65
          ? 'rgba(146,122,94,0.38)'
          : tone < 0.85
            ? 'rgba(102,96,90,0.42)'
            : 'rgba(116,92,66,0.36)';
    rkCtx.fillRect(0, y, 1024, h);
    const rv = Math.floor(55 + tone * 165);
    rkbCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rkbCtx.fillRect(0, y * 0.5, 512, h * 0.5);
  }
  // Vertical geological cliff fractures & dark crevice AO
  for (let i = 0; i < 260; i++) {
    let rx = rndR() * 1024;
    let ry = rndR() * 1024;
    rkCtx.strokeStyle = 'rgba(34,26,20,0.62)';
    rkbCtx.strokeStyle = '#121212';
    rkCtx.lineWidth = 2 + rndR() * 3.5;
    rkbCtx.lineWidth = 1.5 + rndR() * 2;
    rkCtx.beginPath();
    rkbCtx.beginPath();
    rkCtx.moveTo(rx, ry);
    rkbCtx.moveTo(rx * 0.5, ry * 0.5);
    for (let s = 0; s < 5; s++) {
      rx += (rndR() - 0.5) * 42;
      ry += 24 + rndR() * 56;
      rkCtx.lineTo(rx, ry);
      rkbCtx.lineTo(rx * 0.5, ry * 0.5);
    }
    rkCtx.stroke();
    rkbCtx.stroke();
  }
  for (let i = 0; i < 16000; i++) {
    const x = rndR() * 1024;
    const y = rndR() * 1024;
    rkCtx.fillStyle = rndR() > 0.5 ? 'rgba(54,42,32,0.46)' : 'rgba(176,154,126,0.36)';
    rkCtx.fillRect(x, y, 3 + rndR() * 10, 2 + rndR() * 6);
  }
  const rockHillMap = reg(configureColorTex(rkC, maxAniso, 10));
  const rockHillNormal = reg(heightCanvasToNormalTex(rkbC, 5.2, maxAniso, 10));

  // --- 10. Rich Terrace Grass & Wild Herb Ground Map + Normal Map ---
  const [grsC, grsCtx] = makeCanvas(512, 512);
  const [grsHC, grsHCtx] = makeCanvas(256, 256);
  grsCtx.fillStyle = '#4e5d28';
  grsCtx.fillRect(0, 0, 512, 512);
  grsHCtx.fillStyle = '#606060';
  grsHCtx.fillRect(0, 0, 256, 256);
  const rndG = seededRand(707);
  for (let i = 0; i < 200; i++) {
    const x = rndG() * 512;
    const y = rndG() * 512;
    const r = 16 + rndG() * 42;
    const g = grsCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rndG() > 0.4 ? 'rgba(66,86,28,0.38)' : 'rgba(128,112,56,0.34)');
    g.addColorStop(1, 'rgba(78,93,40,0)');
    grsCtx.fillStyle = g;
    grsCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 18000; i++) {
    const x = rndG() * 512;
    const y = rndG() * 512;
    const pick = rndG();
    grsCtx.fillStyle =
      pick < 0.34
        ? 'rgba(58,82,26,0.56)'
        : pick < 0.68
          ? 'rgba(122,116,46,0.48)'
          : pick < 0.88
            ? 'rgba(38,56,16,0.54)'
            : 'rgba(154,132,74,0.44)';
    grsCtx.fillRect(x, y, 2 + rndG() * 3.5, 5 + rndG() * 12);
    const gv = Math.floor(40 + pick * 190);
    grsHCtx.fillStyle = `rgb(${gv},${gv},${gv})`;
    grsHCtx.fillRect(x * 0.5, y * 0.5, 2, 4);
  }
  const grassTerraceMap = reg(configureColorTex(grsC, maxAniso, 14));
  const grassTerraceNormal = reg(heightCanvasToNormalTex(grsHC, 2.8, maxAniso, 14));

  // --- 11. RTX Weathered Pakistani Village Masonry Walls (512x512) + Deep Mortar Normal ---
  const makeHouseWall = (
    style: 'brick' | 'mud' | 'whitewash' | 'terracotta' | 'concrete',
    seed: number,
  ): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(seed);
    if (style === 'brick') {
      ctx.fillStyle = '#7e6350';
      ctx.fillRect(0, 0, 512, 512);
      for (let r = 0; r < 24; r++) {
        const y = r * 22;
        const offset = (r % 2) * 24;
        for (let col = -1; col < 12; col++) {
          const v = rnd();
          ctx.fillStyle = v < 0.25 ? '#91462e' : v < 0.55 ? '#ad5b3d' : v < 0.82 ? '#783b27' : '#a06a48';
          ctx.fillRect(col * 48 + offset + 2, y + 2, 44, 18);
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.fillRect(col * 48 + offset + 2, y + 17, 44, 3);
        }
      }
      for (let i = 0; i < 3200; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(54,28,16,0.22)' : 'rgba(220,170,130,0.16)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 6, 4);
      }
    } else if (style === 'mud') {
      ctx.fillStyle = '#b09170';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = rnd() > 0.45 ? 'rgba(120,88,58,0.28)' : 'rgba(218,194,160,0.22)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 14 + rnd() * 12, 7);
      }
      // Subtle straw binder fibers inside mud plaster
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = 'rgba(205,176,118,0.42)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 9, 1.8);
      }
    } else if (style === 'whitewash') {
      ctx.fillStyle = '#d3d9de';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(154,162,172,0.34)' : 'rgba(246,248,250,0.35)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 22, 12);
      }
      // Exposed chipped plaster revealing brick beneath
      for (let i = 0; i < 14; i++) {
        const px = rnd() * 440;
        const py = 120 + rnd() * 340;
        ctx.fillStyle = '#8b5239';
        ctx.fillRect(px, py, 24 + rnd() * 28, 18 + rnd() * 20);
      }
    } else if (style === 'terracotta') {
      ctx.fillStyle = '#ba6542';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2800; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(136,56,30,0.30)' : 'rgba(226,146,110,0.24)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 20, 11);
      }
    } else {
      ctx.fillStyle = '#9e9a92';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 3200; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(98,94,86,0.30)' : 'rgba(202,198,190,0.24)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 18, 14);
      }
    }

    // Monsoon water streaks from roofline
    for (let i = 0; i < 18; i++) {
      const sx = rnd() * 512;
      const sg = ctx.createLinearGradient(sx, 0, sx, 90 + rnd() * 140);
      sg.addColorStop(0, 'rgba(34,26,18,0.48)');
      sg.addColorStop(1, 'rgba(34,26,18,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, 0, 8 + rnd() * 14, 220);
    }

    const botG = ctx.createLinearGradient(0, 355, 0, 512);
    botG.addColorStop(0, 'rgba(54,38,24,0)');
    botG.addColorStop(1, 'rgba(46,32,20,0.58)');
    ctx.fillStyle = botG;
    ctx.fillRect(0, 355, 512, 157);
    const topG = ctx.createLinearGradient(0, 0, 0, 58);
    topG.addColorStop(0, 'rgba(36,26,18,0.48)');
    topG.addColorStop(1, 'rgba(36,26,18,0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, 512, 58);

    return reg(configureColorTex(c, maxAniso));
  };

  const houseTextures = {
    brick: makeHouseWall('brick', 801),
    mud: makeHouseWall('mud', 802),
    whitewash: makeHouseWall('whitewash', 803),
    terracotta: makeHouseWall('terracotta', 804),
    concrete: makeHouseWall('concrete', 805),
  };

  const [hhC, hhCtx] = makeCanvas(512, 512);
  hhCtx.fillStyle = '#282828';
  hhCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 24; r++) {
    const y = r * 22;
    const offset = (r % 2) * 24;
    for (let col = -1; col < 12; col++) {
      hhCtx.fillStyle = '#e8e8e8';
      hhCtx.fillRect(col * 48 + offset + 2, y + 2, 44, 18);
    }
  }
  const houseNormal = reg(heightCanvasToNormalTex(hhC, 4.4, maxAniso));

  // Reflective Window Pane with Wooden Mullions & Iron Security Grille
  const [wgC, wgCtx] = makeCanvas(128, 128);
  const wGrad = wgCtx.createLinearGradient(0, 0, 128, 128);
  wGrad.addColorStop(0, '#5a7898');
  wGrad.addColorStop(0.45, '#1d2a38');
  wGrad.addColorStop(1, '#10141c');
  wgCtx.fillStyle = wGrad;
  wgCtx.fillRect(0, 0, 128, 128);
  wgCtx.strokeStyle = 'rgba(255,240,210,0.28)';
  wgCtx.lineWidth = 10;
  wgCtx.beginPath();
  wgCtx.moveTo(14, 110);
  wgCtx.lineTo(106, 18);
  wgCtx.stroke();
  // Iron security bars & dark wooden frame
  wgCtx.fillStyle = '#242220';
  for (let x = 26; x < 128; x += 24) wgCtx.fillRect(x, 0, 4, 128);
  wgCtx.fillStyle = '#4a311e';
  wgCtx.fillRect(0, 0, 128, 9);
  wgCtx.fillRect(0, 119, 128, 9);
  wgCtx.fillRect(0, 0, 9, 128);
  wgCtx.fillRect(119, 0, 9, 128);
  wgCtx.fillRect(60, 0, 8, 128);
  const windowGlassMap = reg(configureColorTex(wgC, maxAniso, 1, true));

  // Corrugated Tin Awning Normal Map
  const [tnC, tnCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x++) {
    const v = Math.floor(128 + Math.sin((x / 256) * Math.PI * 24) * 115);
    tnCtx.fillStyle = `rgb(${v},${v},${v})`;
    tnCtx.fillRect(x, 0, 1, 256);
  }
  const tinRoofNormal = reg(heightCanvasToNormalTex(tnC, 3.8, maxAniso, 2));

  // Golden Straw Bale Texture + Normal Map
  const [sbC, sbCtx] = makeCanvas(256, 256);
  const [sbhC, sbhCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#bfa04e';
  sbCtx.fillRect(0, 0, 256, 256);
  sbhCtx.fillStyle = '#606060';
  sbhCtx.fillRect(0, 0, 256, 256);
  const rndSB = seededRand(920);
  for (let i = 0; i < 3600; i++) {
    const x = rndSB() * 256;
    const y = rndSB() * 256;
    const len = 12 + rndSB() * 28;
    const shade = rndSB();
    sbCtx.strokeStyle =
      shade < 0.35 ? 'rgba(138,104,42,0.68)' : shade < 0.72 ? 'rgba(218,184,96,0.72)' : 'rgba(242,216,138,0.62)';
    sbCtx.lineWidth = 2;
    sbCtx.beginPath();
    sbCtx.moveTo(x, y);
    sbCtx.lineTo(x + len, y + (rndSB() - 0.5) * 6);
    sbCtx.stroke();
    const sv = Math.floor(50 + shade * 185);
    sbhCtx.strokeStyle = `rgb(${sv},${sv},${sv})`;
    sbhCtx.beginPath();
    sbhCtx.moveTo(x, y);
    sbhCtx.lineTo(x + len, y);
    sbhCtx.stroke();
  }
  // Twine bale ties
  sbCtx.fillStyle = '#4e3824';
  sbCtx.fillRect(62, 0, 6, 256);
  sbCtx.fillRect(188, 0, 6, 256);
  const strawMap = reg(configureColorTex(sbC, maxAniso));
  const strawNormal = reg(heightCanvasToNormalTex(sbhC, 3.6, maxAniso));

  // --- 12. RTX Deeply Fissured Neem/Acacia Wood Bark (512x512) + Normal Map ---
  const [bkC, bkCtx] = makeCanvas(512, 512);
  const [bkhC, bkhCtx] = makeCanvas(512, 512);
  bkCtx.fillStyle = '#453224';
  bkCtx.fillRect(0, 0, 512, 512);
  bkhCtx.fillStyle = '#5a5a5a';
  bkhCtx.fillRect(0, 0, 512, 512);
  const rndBK = seededRand(901);
  for (let i = 0; i < 420; i++) {
    const x = rndBK() * 512;
    const w = 3 + rndBK() * 11;
    const dark = rndBK() > 0.42;
    bkCtx.fillStyle = dark ? 'rgba(26,16,10,0.72)' : 'rgba(118,92,68,0.48)';
    bkCtx.fillRect(x, 0, w, 512);
    bkhCtx.fillStyle = dark ? '#141414' : '#e6e6e6';
    bkhCtx.fillRect(x, 0, w, 512);
  }
  // Organic knots & faint olive moss/lichen flecks
  for (let i = 0; i < 85; i++) {
    bkCtx.fillStyle = rndBK() > 0.5 ? 'rgba(92,102,64,0.34)' : 'rgba(28,18,12,0.58)';
    bkCtx.beginPath();
    bkCtx.ellipse(rndBK() * 512, rndBK() * 512, 6 + rndBK() * 12, 4 + rndBK() * 8, 0, 0, Math.PI * 2);
    bkCtx.fill();
  }
  const woodBarkMap = reg(configureColorTex(bkC, maxAniso));
  const woodBarkNormal = reg(heightCanvasToNormalTex(bkhC, 5.2, maxAniso));

  // --- 13. RTX Botanical Multi-Layer Neem / Acacia Leaf Spray Cluster (512x512) ---
  const [lfC, lfCtx] = makeCanvas(512, 512);
  lfCtx.clearRect(0, 0, 512, 512);
  const rndLF = seededRand(1010);
  // Forked woody inner twigs
  lfCtx.strokeStyle = '#332316';
  lfCtx.lineWidth = 7;
  for (let t = 0; t < 5; t++) {
    const ang = -Math.PI * 0.5 + (t - 2) * 0.44;
    lfCtx.beginPath();
    lfCtx.moveTo(256, 448);
    lfCtx.quadraticCurveTo(
      256 + Math.cos(ang) * 90,
      300,
      256 + Math.cos(ang) * 195,
      252 + Math.sin(ang) * 185,
    );
    lfCtx.stroke();
  }
  // 165 layered serrated/pointed leaflets with interior occlusion -> sunlit outer rim!
  for (let i = 0; i < 165; i++) {
    const ang = rndLF() * Math.PI * 2;
    const distNorm = Math.sqrt(rndLF());
    const rad = distNorm * 204;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 248 + Math.sin(ang) * rad * 0.9;
    const lw = 22 + rndLF() * 26;
    const lh = 8.5 + rndLF() * 7;
    // Darker ambient-occluded leaves deep inside spray, warm sunlit olive tips on exterior!
    const shade = distNorm * 0.65 + rndLF() * 0.35;
    lfCtx.save();
    lfCtx.translate(lx, ly);
    lfCtx.rotate(ang + (rndLF() - 0.5) * 1.15);
    lfCtx.fillStyle =
      shade < 0.32
        ? '#18300e'
        : shade < 0.56
          ? '#2a4f17'
          : shade < 0.76
            ? '#427021'
            : shade < 0.9
              ? '#5d8b2e'
              : '#7ea63e';
    lfCtx.beginPath();
    lfCtx.moveTo(-lw, 0);
    lfCtx.quadraticCurveTo(0, -lh * 1.35, lw, 0);
    lfCtx.quadraticCurveTo(0, lh * 1.35, -lw, 0);
    lfCtx.closePath();
    lfCtx.fill();
    // Crisp bright center midrib vein
    lfCtx.strokeStyle = 'rgba(182,216,120,0.28)';
    lfCtx.lineWidth = 1.6;
    lfCtx.beginPath();
    lfCtx.moveTo(-lw * 0.85, 0);
    lfCtx.lineTo(lw * 0.85, 0);
    lfCtx.stroke();
    lfCtx.restore();
  }
  const leafClusterMap = reg(new THREE.CanvasTexture(lfC));
  leafClusterMap.colorSpace = THREE.SRGBColorSpace;
  leafClusterMap.anisotropy = Math.min(8, maxAniso);
  leafClusterMap.needsUpdate = true;

  // --- 14. RTX Wild Field Grass Tuft (512x512) with Golden Seed Tips & Root AO ---
  const [gbC, gbCtx] = makeCanvas(512, 512);
  gbCtx.clearRect(0, 0, 512, 512);
  const rndGB = seededRand(1111);
  for (let i = 0; i < 42; i++) {
    const bx = 48 + rndGB() * 416;
    const h = 210 + rndGB() * 270;
    const bend = (rndGB() - 0.5) * 180;
    const gCol = gbCtx.createLinearGradient(bx, 512, bx + bend, 512 - h);
    gCol.addColorStop(0, '#233610');
    gCol.addColorStop(0.5, '#527022');
    gCol.addColorStop(0.85, rndGB() > 0.38 ? '#8fa83b' : '#c6a84c');
    gCol.addColorStop(1, '#e0cc74');
    gbCtx.strokeStyle = gCol;
    gbCtx.lineWidth = 8 + rndGB() * 7;
    gbCtx.lineCap = 'round';
    gbCtx.beginPath();
    gbCtx.moveTo(bx, 512);
    gbCtx.quadraticCurveTo(bx + bend * 0.38, 512 - h * 0.55, bx + bend, 512 - h);
    gbCtx.stroke();
  }
  const grassBladeMap = reg(new THREE.CanvasTexture(gbC));
  grassBladeMap.colorSpace = THREE.SRGBColorSpace;
  grassBladeMap.anisotropy = Math.min(8, maxAniso);
  grassBladeMap.needsUpdate = true;

  // --- 15. RTX Tall Sugarcane / Wheat Stalk Border (512x512) ---
  const [csStalkC, csStalkCtx] = makeCanvas(512, 512);
  csStalkCtx.clearRect(0, 0, 512, 512);
  const rndCS = seededRand(1212);
  for (let i = 0; i < 12; i++) {
    const sx = 54 + (i / 11) * 404 + (rndCS() - 0.5) * 24;
    const tilt = (rndCS() - 0.5) * 52;
    csStalkCtx.strokeStyle = i % 2 === 0 ? '#425e1e' : '#587826';
    csStalkCtx.lineWidth = 14;
    csStalkCtx.beginPath();
    csStalkCtx.moveTo(sx, 512);
    csStalkCtx.lineTo(sx + tilt, 44);
    csStalkCtx.stroke();
    // Bamboo/cane nodal rings
    for (let n = 80; n < 480; n += 66) {
      csStalkCtx.strokeStyle = '#92a854';
      csStalkCtx.lineWidth = 3;
      const nx = sx + tilt * (1 - n / 512);
      csStalkCtx.beginPath();
      csStalkCtx.moveTo(nx - 8, n);
      csStalkCtx.lineTo(nx + 8, n);
      csStalkCtx.stroke();
    }
    for (let l = 0; l < 6; l++) {
      const ly = 420 - l * 68;
      const side = (l + i) % 2 === 0 ? 1 : -1;
      csStalkCtx.strokeStyle = l > 4 ? '#88a83c' : '#365818';
      csStalkCtx.lineWidth = 9;
      csStalkCtx.beginPath();
      csStalkCtx.moveTo(sx + tilt * (1 - ly / 512), ly);
      csStalkCtx.quadraticCurveTo(sx + side * 56, ly - 32, sx + side * 102, ly + 42);
      csStalkCtx.stroke();
    }
  }
  const cropStalkMap = reg(new THREE.CanvasTexture(csStalkC));
  cropStalkMap.colorSpace = THREE.SRGBColorSpace;
  cropStalkMap.anisotropy = Math.min(8, maxAniso);
  cropStalkMap.needsUpdate = true;

  // --- 16. Soft Contact Shadow Radial Disc ---
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(15,10,5,0.72)');
  csGrad.addColorStop(0.55, 'rgba(15,10,5,0.38)');
  csGrad.addColorStop(1, 'rgba(15,10,5,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = reg(new THREE.CanvasTexture(csC));

  // --- 17. Soft Dust / Smoke Particle Sprite ---
  const [psC, psCtx] = makeCanvas(64, 64);
  const psGrad = psCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  psGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
  psGrad.addColorStop(0.45, 'rgba(255,255,255,0.48)');
  psGrad.addColorStop(1, 'rgba(255,255,255,0)');
  psCtx.fillStyle = psGrad;
  psCtx.fillRect(0, 0, 64, 64);
  const particleSoftMap = reg(new THREE.CanvasTexture(psC));

  // --- 18. Cast-Iron Grain & Bolt Normal Map (512x512) ---
  const [ciH, ciHCtx] = makeCanvas(512, 512);
  ciHCtx.fillStyle = '#7e7e7e';
  ciHCtx.fillRect(0, 0, 512, 512);
  const rndCI = seededRand(4104);
  for (let i = 0; i < 16000; i++) {
    const v = 90 + Math.floor(rndCI() * 82);
    ciHCtx.fillStyle = `rgb(${v},${v},${v})`;
    const sz = 1 + rndCI() * 3.2;
    ciHCtx.fillRect(rndCI() * 512, rndCI() * 512, sz, sz);
  }
  // Subtle sand-cast mold seam ridges & machining bolt heads
  ciHCtx.fillStyle = 'rgba(205,205,205,0.45)';
  ciHCtx.fillRect(0, 124, 512, 6);
  ciHCtx.fillRect(0, 382, 512, 6);
  ciHCtx.fillStyle = 'rgba(42,42,42,0.5)';
  ciHCtx.fillRect(0, 130, 512, 4);
  ciHCtx.fillRect(0, 388, 512, 4);
  for (let bx = 32; bx < 512; bx += 64) {
    for (const by of [64, 196, 320, 452]) {
      ciHCtx.fillStyle = '#404040';
      ciHCtx.beginPath();
      ciHCtx.arc(bx, by, 10, 0, Math.PI * 2);
      ciHCtx.fill();
      ciHCtx.fillStyle = '#dadada';
      ciHCtx.beginPath();
      ciHCtx.arc(bx, by, 7, 0, Math.PI * 2);
      ciHCtx.fill();
    }
  }
  const castIronNormal = reg(heightCanvasToNormalTex(ciH, 3.0, maxAniso));

  // --- 19. Embossed Tire Sidewall Normal Map (matches tireSidewallMap rings & lettering!) ---
  const [swH, swHCtx] = makeCanvas(512, 512);
  swHCtx.fillStyle = '#747474';
  swHCtx.fillRect(0, 0, 512, 512);
  // Radial nylon carcass ribs around shoulder
  swHCtx.save();
  swHCtx.translate(256, 256);
  for (let i = 0; i < 48; i++) {
    swHCtx.save();
    swHCtx.rotate((i / 48) * Math.PI * 2);
    swHCtx.fillStyle = 'rgba(180,180,180,0.42)';
    swHCtx.fillRect(-3, -242, 6, 24);
    swHCtx.restore();
  }
  swHCtx.restore();
  // Twin molded raised sidewall bead rings
  swHCtx.strokeStyle = '#ececec';
  swHCtx.lineWidth = 6;
  swHCtx.beginPath();
  swHCtx.arc(256, 256, 178, 0, Math.PI * 2);
  swHCtx.stroke();
  swHCtx.beginPath();
  swHCtx.arc(256, 256, 212, 0, Math.PI * 2);
  swHCtx.stroke();
  swHCtx.strokeStyle = '#404040';
  swHCtx.lineWidth = 3;
  swHCtx.beginPath();
  swHCtx.arc(256, 256, 173, 0, Math.PI * 2);
  swHCtx.stroke();
  swHCtx.beginPath();
  swHCtx.arc(256, 256, 217, 0, Math.PI * 2);
  swHCtx.stroke();
  // Raised embossed lettering
  swHCtx.save();
  swHCtx.translate(256, 256);
  swHCtx.fillStyle = '#ffffff';
  swHCtx.font = 'bold 17px sans-serif';
  swHCtx.textAlign = 'center';
  for (let i = 0; i < textRing.length; i++) {
    swHCtx.save();
    swHCtx.rotate((i / textRing.length) * Math.PI * 2);
    swHCtx.fillText(textRing[i], 0, -189);
    swHCtx.restore();
  }
  swHCtx.restore();
  const tireSidewallNormal = reg(heightCanvasToNormalTex(swH, 5.2, maxAniso, 1));
  tireSidewallNormal.wrapS = THREE.ClampToEdgeWrapping;
  tireSidewallNormal.wrapT = THREE.ClampToEdgeWrapping;

  // --- 20. Canopy Ribbed Fiberglass / Canvas Normal Map (256x256) ---
  const [cnH, cnHCtx] = makeCanvas(256, 256);
  cnHCtx.fillStyle = '#808080';
  cnHCtx.fillRect(0, 0, 256, 256);
  const rndCN = seededRand(5205);
  for (let i = 0; i < 4000; i++) {
    const v = 112 + Math.floor(rndCN() * 34);
    cnHCtx.fillStyle = `rgb(${v},${v},${v})`;
    cnHCtx.fillRect(rndCN() * 256, rndCN() * 256, 3, 2);
  }
  for (let x = 16; x < 256; x += 32) {
    cnHCtx.fillStyle = '#d8d8d8';
    cnHCtx.fillRect(x, 0, 6, 256);
    cnHCtx.fillStyle = '#484848';
    cnHCtx.fillRect(x + 6, 0, 3, 256);
  }
  const canopyNormal = reg(heightCanvasToNormalTex(cnH, 2.8, maxAniso));

  // --- 21. Hand-Laid Potohar Dry-Stone Retaining Wall Masonry (512x256) ---
  const [msC, msCtx] = makeCanvas(512, 256);
  const [msH, msHCtx] = makeCanvas(512, 256);
  // Deep dark recessed mortar shadow gaps
  msCtx.fillStyle = '#33281d';
  msCtx.fillRect(0, 0, 512, 256);
  msHCtx.fillStyle = '#181818';
  msHCtx.fillRect(0, 0, 512, 256);
  const rndSt = seededRand(6306);
  const stonePalette = ['#9c866d', '#8a735b', '#a89379', '#7d6954', '#b0997e', '#6f5f4e'];
  const rowHeights = [42, 36, 46, 40, 44, 48];
  let sy = 0;
  for (let r = 0; r < rowHeights.length; r++) {
    const rh = rowHeights[r];
    let sx = -(rndSt() * 34);
    while (sx < 512) {
      const sw = 44 + rndSt() * 58;
      const gap = 3 + rndSt() * 3;
      const baseCol = stonePalette[Math.floor(rndSt() * stonePalette.length)];
      const bx = sx + gap;
      const by = sy + gap;
      const bw = Math.max(18, sw - gap * 2);
      const bh = Math.max(16, rh - gap * 2);
      const rad = 5 + rndSt() * 5;

      const drawStonePoly = (ctx2d: CanvasRenderingContext2D, fill: string) => {
        ctx2d.fillStyle = fill;
        ctx2d.beginPath();
        ctx2d.moveTo(bx + rad, by);
        ctx2d.lineTo(bx + bw - rad, by + (rndSt() - 0.5) * 3);
        ctx2d.quadraticCurveTo(bx + bw, by, bx + bw, by + rad);
        ctx2d.lineTo(bx + bw, by + bh - rad);
        ctx2d.quadraticCurveTo(bx + bw, by + bh, bx + bw - rad, by + bh);
        ctx2d.lineTo(bx + rad, by + bh + (rndSt() - 0.5) * 3);
        ctx2d.quadraticCurveTo(bx, by + bh, bx, by + bh - rad);
        ctx2d.lineTo(bx, by + rad);
        ctx2d.quadraticCurveTo(bx, by, bx + rad, by);
        ctx2d.closePath();
        ctx2d.fill();
      };

      // Draw wrapped across horizontal seam for seamless tiling
      for (const ox of [0, 512, -512]) {
        msCtx.save();
        msCtx.translate(ox, 0);
        drawStonePoly(msCtx, baseCol);
        // Top highlight edge & lower shadow edge for chunky relief
        msCtx.fillStyle = 'rgba(255,244,220,0.16)';
        msCtx.fillRect(bx + 4, by + 2, bw - 8, 5);
        msCtx.fillStyle = 'rgba(24,16,10,0.22)';
        msCtx.fillRect(bx + 4, by + bh - 6, bw - 8, 5);
        msCtx.restore();

        msHCtx.save();
        msHCtx.translate(ox, 0);
        const hShade = 165 + Math.floor(rndSt() * 75);
        drawStonePoly(msHCtx, `rgb(${hShade},${hShade},${hShade})`);
        msHCtx.restore();
      }
      sx += sw;
    }
    sy += rh;
  }
  // Fine dust speckles & moss pockets along crevices
  for (let i = 0; i < 6500; i++) {
    msCtx.fillStyle = rndSt() > 0.45 ? 'rgba(60,46,32,0.16)' : 'rgba(220,202,175,0.12)';
    msCtx.fillRect(rndSt() * 512, rndSt() * 256, 3, 2);
  }
  const stackedStoneMap = reg(configureColorTex(msC, maxAniso));
  const stackedStoneNormal = reg(heightCanvasToNormalTex(msH, 5.5, maxAniso));

  // --- 22. Reflective Red/White Chevron Hazard Strip (256x64) ---
  const [hzC, hzCtx] = makeCanvas(256, 64);
  hzCtx.fillStyle = '#f2f4f6';
  hzCtx.fillRect(0, 0, 256, 64);
  hzCtx.fillStyle = '#d41b16';
  for (let x = -64; x < 320; x += 48) {
    hzCtx.beginPath();
    hzCtx.moveTo(x, 0);
    hzCtx.lineTo(x + 24, 0);
    hzCtx.lineTo(x + 56, 64);
    hzCtx.lineTo(x + 32, 64);
    hzCtx.closePath();
    hzCtx.fill();
  }
  hzCtx.strokeStyle = '#221d1a';
  hzCtx.lineWidth = 4;
  hzCtx.strokeRect(2, 2, 252, 60);
  const hazardStripeMap = reg(configureColorTex(hzC, maxAniso));

  return {
    hoodSideMap,
    hoodNormalMap,
    hoodRoughMap,
    canopyTopMap,
    grilleMap,
    dashGaugeMap,
    tireTreadMap,
    tireNormalMap,
    tireRoughMap,
    tireSidewallMap,
    drillFrontDecal,
    drillNormalMap,
    drillRoughMap,
    soilDryMap,
    soilDryNormal,
    soilTilledMap,
    soilTilledNormal,
    rockHillMap,
    rockHillNormal,
    grassTerraceMap,
    grassTerraceNormal,
    houseTextures,
    houseNormal,
    windowGlassMap,
    tinRoofNormal,
    strawMap,
    strawNormal,
    woodBarkMap,
    woodBarkNormal,
    leafClusterMap,
    grassBladeMap,
    cropStalkMap,
    contactShadowMap,
    particleSoftMap,
    castIronNormal,
    tireSidewallNormal,
    canopyNormal,
    stackedStoneMap,
    stackedStoneNormal,
    hazardStripeMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
