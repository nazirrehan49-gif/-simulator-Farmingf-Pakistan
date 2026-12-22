import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  FIELD_ZONES,
  TILL_MAP_HALF_SPAN,
  WORLD_HALF_SIZE,
  groundHeightAt,
  isOnDirtRoad,
  worldToTillUv,
} from './terrain';
import type { TextureBundle } from './textures';
import type { GraphicsQuality, TimeOfDay, VillagerHouseSpec } from './types';

export interface EnvironmentRig {
  group: THREE.Group;
  sky: Sky;
  sunDirection: THREE.Vector3;
  tillCanvas: HTMLCanvasElement;
  tillCtx: CanvasRenderingContext2D;
  tillTexture: THREE.CanvasTexture;
  paintTillFurrow: (wx: number, wz: number, heading: number, width: number) => void;
  paintTireTrack: (wx: number, wz: number, heading: number, wheelWidth: number) => void;
  deformTerrainAt: (wx: number, wz: number, heading: number, width: number, depth: number) => void;
  flushTerrainNormals: () => void;
  clearTillMap: () => void;
  setTimeOfDay: (tod: TimeOfDay) => void;
  setVegetationQuality: (quality: GraphicsQuality) => void;
  updateShaders: (elapsed: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Next-Gen Pakistani hillside village, terraced farmland with live 3D vertex ground deformation,
 * real-time tire ruts & tilled furrow PBR shader, alpha-cutout botanical leaf-card trees & grass,
 * animated tubewell water trough, and rich authentic rural props.
 */
export function buildPakistanEnvironment(
  textures: TextureBundle,
  isSoftwareGl: boolean,
): EnvironmentRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // --- 1. Physical Atmospheric Sky Shader (Golden Late Afternoon Rural Pakistan) ---
  const sky = new Sky();
  sky.scale.setScalar(390);
  const skyUniforms = sky.material.uniforms;
  skyUniforms['rayleigh'].value = 2.05;
  skyUniforms['mieCoefficient'].value = 0.014;
  skyUniforms['mieDirectionalG'].value = 0.82;

  const sunDirection = new THREE.Vector3();
  const phi = THREE.MathUtils.degToRad(90 - 25);
  const theta = THREE.MathUtils.degToRad(136);
  sunDirection.setFromSphericalCoords(1, phi, theta);
  skyUniforms['sunPosition'].value.copy(sunDirection);
  group.add(sky);

  // Drifting golden-edged wispy cumulus cloud dome shader over rural Pakistan sky
  const cloudUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirection },
  };
  const cloudGeo = new THREE.SphereGeometry(310, 32, 18);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        if (vDir.y < 0.04) discard;
        vec2 uv = vDir.xz / (vDir.y + 0.16);
        vec2 drift = vec2(uTime * 0.0085, uTime * 0.003);
        float n = fbm(uv * 1.15 + drift);
        float n2 = fbm(uv * 2.45 - drift * 0.6 + vec2(3.1, 1.7));
        float cloud = smoothstep(0.46, 0.78, n * 0.72 + n2 * 0.36);
        float horizonFade = smoothstep(0.04, 0.24, vDir.y);
        float sunGlow = pow(max(dot(vDir, normalize(uSunDir)), 0.0), 6.0);
        vec3 baseCol = mix(vec3(0.84, 0.82, 0.80), vec3(0.99, 0.96, 0.90), smoothstep(0.45, 0.82, n));
        vec3 litCol = mix(baseCol, vec3(1.0, 0.86, 0.62), sunGlow * 0.72 + smoothstep(0.55, 0.85, n2) * 0.18);
        gl_FragColor = vec4(litCol, cloud * horizonFade * 0.54);
      }
    `,
  });
  const cloudDome = new THREE.Mesh(cloudGeo, cloudMat);
  cloudDome.renderOrder = -1;
  group.add(cloudDome);
  disposables.push(cloudGeo, cloudMat);

  // --- 2. High-Resolution Live Soil Deformation & Tire Rut Canvas (1024x1024) ---
  // R = tilled dark moist furrow mask, G = tire rut depression mask, B = furrow ridge relief
  const tillSize = isSoftwareGl ? 512 : 1024;
  const tillCanvas = document.createElement('canvas');
  tillCanvas.width = tillSize;
  tillCanvas.height = tillSize;
  const tillCtx = tillCanvas.getContext('2d')!;
  tillCtx.fillStyle = '#000000';
  tillCtx.fillRect(0, 0, tillSize, tillSize);

  const tillTexture = new THREE.CanvasTexture(tillCanvas);
  tillTexture.flipY = false;
  tillTexture.wrapS = THREE.ClampToEdgeWrapping;
  tillTexture.wrapT = THREE.ClampToEdgeWrapping;
  tillTexture.minFilter = THREE.LinearFilter;
  tillTexture.magFilter = THREE.LinearFilter;
  tillTexture.needsUpdate = true;
  disposables.push(tillTexture);

  // --- 3. Subdivided Terrain Mesh with Real-Time 3D Vertex Deformation ---
  const segs = isSoftwareGl ? 100 : 144;
  const terrainSize = WORLD_HALF_SIZE * 2;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const baseHeights = new Float32Array(posAttr.count);
  const colorArr = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);
    baseHeights[i] = y;

    const onRoad = isOnDirtRoad(x, z);
    const inField =
      (x >= -26 && x <= 24 && z >= -12 && z <= 28) ||
      (x >= -28 && x <= 22 && z >= -38 && z <= -16);
    const grassWeight = inField ? 0.0 : z < -40 ? 0.25 : 0.72;
    colorArr[i * 3] = inField ? 1.0 : 0.0;
    colorArr[i * 3 + 1] = onRoad;
    colorArr[i * 3 + 2] = grassWeight;
  }
  terrainGeo.setAttribute('aBiome', new THREE.BufferAttribute(colorArr, 3));
  terrainGeo.computeVertexNormals();
  disposables.push(terrainGeo);

  const deformTerrainAt = (
    wx: number,
    wz: number,
    heading: number,
    width: number,
    depth: number,
  ) => {
    const half = WORLD_HALF_SIZE;
    const cellSize = terrainSize / segs;
    const radius = width * 0.65;
    const minCol = Math.max(1, Math.floor((wx - radius + half) / cellSize));
    const maxCol = Math.min(segs - 1, Math.ceil((wx + radius + half) / cellSize));
    const minRow = Math.max(1, Math.floor((wz - radius + half) / cellSize));
    const maxRow = Math.min(segs - 1, Math.ceil((wz + radius + half) / cellSize));
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    const stride = segs + 1;
    let changed = false;

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const idx = r * stride + c;
        const vx = posAttr.getX(idx);
        const vz = posAttr.getZ(idx);
        const dx = vx - wx;
        const dz = vz - wz;
        const dist = Math.hypot(dx, dz);
        if (dist > radius) continue;

        const across = Math.abs(dx * rightX + dz * rightZ);
        const maxDep = depth;
        // Slight raised soil berm along outer edges of furrow!
        const profile =
          across < width * 0.42
            ? -maxDep * (1 - (across / (width * 0.42)) * 0.35)
            : maxDep * 0.25 * Math.max(0, 1 - (across - width * 0.42) / (width * 0.28));

        const targetY = baseHeights[idx] + profile;
        const curY = posAttr.getY(idx);
        const nextY = curY + (targetY - curY) * 0.42;
        if (Math.abs(nextY - curY) > 0.002) {
          posAttr.setY(idx, nextY);
          changed = true;
        }
      }
    }
    if (changed) {
      posAttr.needsUpdate = true;
    }
  };

  const clearTillMap = () => {
    tillCtx.fillStyle = '#000000';
    tillCtx.fillRect(0, 0, tillSize, tillSize);
    // Reset terrain vertex heights to pristine base field heights
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setY(i, baseHeights[i]);
    }
    // Pre-seed rich dark freshly plowed starter rows with organically tapered ends & genuine 3D depression
    tillCtx.save();
    const rndSeed = seededRand(888);
    for (let s = 0; s < 4; s++) {
      const wx = -9.2 + s * 2.95;
      const zStart = 5.6 + rndSeed() * 1.4;
      const zEnd = 23.8 + rndSeed() * 1.6;
      const p1 = worldToTillUv(wx, zStart);
      const p2 = worldToTillUv(wx, zEnd);
      const lw = (2.88 / (TILL_MAP_HALF_SPAN * 2)) * tillSize;
      // Soft outer soil blend halo
      tillCtx.strokeStyle = 'rgba(180, 0, 20, 0.55)';
      tillCtx.lineWidth = lw * 1.12;
      tillCtx.lineCap = 'round';
      tillCtx.beginPath();
      tillCtx.moveTo(p1.u * tillSize, p1.v * tillSize);
      tillCtx.lineTo(p2.u * tillSize, p2.v * tillSize);
      tillCtx.stroke();

      tillCtx.strokeStyle = 'rgb(255, 0, 35)';
      tillCtx.lineWidth = lw;
      tillCtx.lineCap = 'round';
      tillCtx.beginPath();
      tillCtx.moveTo(p1.u * tillSize, p1.v * tillSize);
      tillCtx.lineTo(p2.u * tillSize, p2.v * tillSize);
      tillCtx.stroke();

      tillCtx.strokeStyle = 'rgb(255, 0, 232)';
      tillCtx.lineWidth = tillSize >= 1024 ? 3.2 : 1.6;
      for (let r = 0; r < 6; r++) {
        const rx = wx - 1.18 + (r / 5) * 2.36;
        const rp1 = worldToTillUv(rx, zStart + 0.35);
        const rp2 = worldToTillUv(rx, zEnd - 0.35);
        tillCtx.beginPath();
        tillCtx.moveTo(rp1.u * tillSize, rp1.v * tillSize);
        tillCtx.lineTo(rp2.u * tillSize, rp2.v * tillSize);
        tillCtx.stroke();
      }
      for (let wz = zStart; wz <= zEnd; wz += 1.45) {
        deformTerrainAt(wx, wz, Math.PI, 2.8, 0.145);
      }
    }
    tillCtx.restore();
    posAttr.needsUpdate = true;
    terrainGeo.computeVertexNormals();
    tillTexture.needsUpdate = true;
  };
  clearTillMap();

  const paintTillFurrow = (wx: number, wz: number, heading: number, width: number) => {
    const uv = worldToTillUv(wx, wz);
    if (uv.u < 0 || uv.u > 1 || uv.v < 0 || uv.v > 1) return;
    const cx = uv.u * tillSize;
    const cy = uv.v * tillSize;
    const pxWidth = (width / (TILL_MAP_HALF_SPAN * 2)) * tillSize;
    const pxLen = Math.max(5, (1.15 / (TILL_MAP_HALF_SPAN * 2)) * tillSize);

    tillCtx.save();
    tillCtx.translate(cx, cy);
    tillCtx.rotate(-heading);
    tillCtx.fillStyle = 'rgb(255, 0, 35)';
    tillCtx.fillRect(-pxWidth * 0.5, -pxLen * 0.5, pxWidth, pxLen);

    tillCtx.fillStyle = 'rgb(245, 0, 220)';
    const rows = 7;
    for (let i = 0; i < rows; i++) {
      const rx = -pxWidth * 0.46 + (i / (rows - 1)) * pxWidth * 0.92;
      tillCtx.fillRect(rx - 1.2, -pxLen * 0.5, 2.4, pxLen);
    }
    tillCtx.restore();
    tillTexture.needsUpdate = true;
  };

  const paintTireTrack = (wx: number, wz: number, heading: number, wheelWidth: number) => {
    const uv = worldToTillUv(wx, wz);
    if (uv.u < 0 || uv.u > 1 || uv.v < 0 || uv.v > 1) return;
    const cx = uv.u * tillSize;
    const cy = uv.v * tillSize;
    const pw = Math.max(3, (wheelWidth / (TILL_MAP_HALF_SPAN * 2)) * tillSize);
    const pl = Math.max(2, (0.38 / (TILL_MAP_HALF_SPAN * 2)) * tillSize);

    tillCtx.save();
    tillCtx.translate(cx, cy);
    tillCtx.rotate(-heading);
    // Green channel stores deep rear chevron tire rut imprint!
    tillCtx.fillStyle = 'rgba(0, 220, 0, 0.55)';
    tillCtx.beginPath();
    tillCtx.moveTo(-pw * 0.5, -pl * 0.4);
    tillCtx.lineTo(0, pl * 0.5);
    tillCtx.lineTo(pw * 0.5, -pl * 0.4);
    tillCtx.lineTo(pw * 0.5, pl * 0.15);
    tillCtx.lineTo(0, pl * 0.95);
    tillCtx.lineTo(-pw * 0.5, pl * 0.15);
    tillCtx.closePath();
    tillCtx.fill();
    tillCtx.restore();
    tillTexture.needsUpdate = true;
  };

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.soilDryMap,
    normalMap: textures.soilDryNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.94,
    metalness: 0.04,
    vertexColors: false,
  });

  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTillMask = { value: tillTexture };
    shader.uniforms.uTilledMap = { value: textures.soilTilledMap };
    shader.uniforms.uRockMap = { value: textures.rockHillMap };
    shader.uniforms.uGrassMap = { value: textures.grassTerraceMap };
    shader.uniforms.uHalfSpan = { value: TILL_MAP_HALF_SPAN };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aBiome;
         varying vec3 vBiome;
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 wpCustom = modelMatrix * vec4(transformed, 1.0);
         vWorldPos = wpCustom.xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
         vBiome = aBiome;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uTillMask;
         uniform sampler2D uTilledMap;
         uniform sampler2D uRockMap;
         uniform sampler2D uGrassMap;
         uniform float uHalfSpan;
         varying vec3 vBiome;
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;`,
      )
      .replace(
        '#include <map_fragment>',
        `// RTX Anti-Tiling Dual-Scale Biome + Stratified Rock + Wet Fresh-Tilled Furrow Shader
         vec2 uvMicro = vWorldPos.xz * 0.145;
         vec2 uvMacro = mat2(0.8, -0.6, 0.6, 0.8) * (vWorldPos.xz * 0.036);
         vec3 dryMicro = texture2D(map, uvMicro).rgb;
         vec3 dryMacro = texture2D(map, uvMacro).rgb;
         vec3 drySoilCol = mix(dryMicro, dryMacro * vec3(1.04, 0.98, 0.92), 0.36);

         vec3 grassMicro = texture2D(uGrassMap, uvMicro * 1.05).rgb;
         vec3 grassMacro = texture2D(uGrassMap, uvMacro * 1.15).rgb;
         vec3 grassCol = mix(grassMicro, grassMacro, 0.38);

         // Tri-planar-like sandstone cliff strata blend
         vec3 rockSide = texture2D(uRockMap, vec2(vWorldPos.x * 0.068 + vWorldPos.z * 0.045, vWorldPos.y * 0.18)).rgb;
         vec3 rockTop = texture2D(uRockMap, uvMicro * 0.55).rgb;
         float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
         float rockBlend = smoothstep(0.06, 0.24, slope);
         vec3 rockCol = mix(rockTop, rockSide * vec3(0.95, 0.88, 0.78), smoothstep(0.10, 0.32, slope));

         // Macro earth tone variation breaks visual uniformity across valley
         float macroWave = sin(vWorldPos.x * 0.08) * cos(vWorldPos.z * 0.07);
         vec3 biome = vBiome;
         vec3 baseGrass = grassCol * mix(vec3(0.80, 0.88, 0.66), vec3(0.96, 0.90, 0.68), macroWave * 0.5 + 0.5);
         vec3 baseCol = mix(baseGrass, drySoilCol * vec3(1.02, 0.92, 0.82), clamp(biome.r * 0.98 + biome.g * 0.90, 0.0, 1.0));
         // Dusty compacted farm lane
         vec3 laneCol = drySoilCol * vec3(1.16, 1.06, 0.92);
         baseCol = mix(baseCol, laneCol, biome.g * 0.72);
         // Steep sandstone & slate rock outcrops rising onto hillside
         float elevDark = smoothstep(10.0, 26.0, vWorldPos.y);
         vec3 rockTint = mix(vec3(0.98, 0.90, 0.78), vec3(0.76, 0.72, 0.68), elevDark * 0.45);
         baseCol = mix(baseCol, rockCol * rockTint, rockBlend * 0.92);
         // Crevice & elevation ambient shading
         baseCol *= mix(vec3(1.0), vec3(0.86, 0.82, 0.76), clamp(slope * 0.9, 0.0, 0.4));

         vec2 tillUv = (vWorldPos.xz + uHalfSpan) / (uHalfSpan * 2.0);
         float inTillBounds = step(0.0, tillUv.x) * step(tillUv.x, 1.0) * step(0.0, tillUv.y) * step(tillUv.y, 1.0);
         vec3 maskSample = texture2D(uTillMask, tillUv).rgb;

         // Dual deep rear chevron tire ruts (mask.g) darken & compact soil
         float rutAmt = clamp(maskSample.g * 1.25, 0.0, 1.0) * inTillBounds * (1.0 - rockBlend);
         baseCol = mix(baseCol, baseCol * vec3(0.56, 0.50, 0.42), rutAmt * 0.82);

         // Real-time deep dark moist tilled soil furrows (mask.r + ridge shading mask.b)
         vec3 tillSample = texture2D(uTilledMap, vWorldPos.xz * 0.30).rgb;
         float tillNoise = fract(sin(dot(floor(vWorldPos.xz * 3.0), vec2(12.9898, 78.233))) * 43758.5453);
         float edgeFeather = smoothstep(0.12, 0.78, maskSample.r + (tillNoise - 0.5) * 0.22);
         float tilledAmt = clamp(edgeFeather, 0.0, 1.0) * inTillBounds * biome.r;
         float furrowShade = mix(0.46, 1.28, maskSample.b);
         vec3 richFurrowCol = tillSample * vec3(0.78, 0.60, 0.44) * furrowShade;

         diffuseColor.rgb = mix(baseCol, richFurrowCol, tilledAmt);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         vec2 rTillUv = (vWorldPos.xz + uHalfSpan) / (uHalfSpan * 2.0);
         float rInBounds = step(0.0, rTillUv.x) * step(rTillUv.x, 1.0) * step(0.0, rTillUv.y) * step(rTillUv.y, 1.0);
         float rTilled = clamp(texture2D(uTillMask, rTillUv).r * 1.2, 0.0, 1.0) * rInBounds * vBiome.r;
         float rRut = clamp(texture2D(uTillMask, rTillUv).g * 1.2, 0.0, 1.0) * rInBounds;
         // Freshly churned moist dark soil catches realistic golden-hour specular glints!
         roughnessFactor = mix(0.95, 0.48, rTilled);
         roughnessFactor = mix(roughnessFactor, 0.68, rRut * 0.65);`,
      );
  };
  disposables.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // --- 4. Terraced Mud & Stone Retaining Bunds ("Watts") ---
  const bundMat = new THREE.MeshStandardMaterial({
    map: textures.soilDryMap,
    normalMap: textures.soilDryNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0xb28f6c,
    roughness: 0.96,
    metalness: 0.02,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: textures.stackedStoneMap,
    normalMap: textures.stackedStoneNormal,
    normalScale: new THREE.Vector2(2.2, 2.2),
    color: 0xe6dac8,
    roughness: 0.92,
    metalness: 0.04,
  });
  stoneWallMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSWPos;\nvarying vec3 vSWNorm;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vSWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vSWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSWPos;\nvarying vec3 vSWNorm;`)
      .replace(
        '#include <map_fragment>',
        `// World-space dry-stone UV projection prevents stretching across long terrace walls
         vec2 swUv = abs(vSWNorm.y) > 0.6
           ? vSWPos.xz * 0.28
           : vec2((vSWPos.x + vSWPos.z) * 0.34, vSWPos.y * 0.55);
         vec4 sampledStone = texture2D(map, swUv);
         diffuseColor *= sampledStone;`,
      );
  };
  disposables.push(bundMat, stoneWallMat);

  const buildBund = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    height: number,
    thickness: number,
    mat: THREE.Material,
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const geo = new THREE.BoxGeometry(len, height, thickness);
    const mesh = new THREE.Mesh(geo, mat);
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = groundHeightAt(mx, mz);
    mesh.position.set(mx, my + height * 0.35, mz);
    mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  };

  const f0 = FIELD_ZONES[0];
  buildBund(f0.minX - 1, f0.maxZ + 0.8, f0.maxX + 1, f0.maxZ + 0.8, 0.55, 1.15, bundMat);
  buildBund(f0.minX - 0.8, f0.minZ - 0.6, f0.minX - 0.8, f0.maxZ + 0.8, 0.6, 1.15, bundMat);
  buildBund(f0.minX - 1.5, -13.6, 15.0, -13.6, 1.5, 1.55, stoneWallMat);

  const f1 = FIELD_ZONES[1];
  buildBund(f1.minX - 1, f1.minZ - 0.8, f1.maxX + 1, f1.minZ - 0.8, 0.72, 1.25, bundMat);
  buildBund(f1.minX - 0.8, f1.minZ - 0.8, f1.minX - 0.8, f1.maxZ + 0.8, 0.68, 1.2, bundMat);
  buildBund(f1.maxX + 0.8, f1.minZ - 0.8, f1.maxX + 0.8, f1.maxZ - 2.0, 0.6, 1.15, bundMat);

  // Wooden boundary stakes
  const stakeGeo = new THREE.CylinderGeometry(0.06, 0.085, 1.15, 7);
  const stakeMat = new THREE.MeshStandardMaterial({
    map: textures.woodBarkMap,
    normalMap: textures.woodBarkNormal,
    roughness: 0.94,
  });
  disposables.push(stakeGeo, stakeMat);
  for (const field of FIELD_ZONES) {
    const corners = [
      [field.minX, field.minZ],
      [field.maxX, field.minZ],
      [field.minX, field.maxZ],
      [field.maxX, field.maxZ],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(stakeGeo, stakeMat);
      post.position.set(cx, groundHeightAt(cx, cz) + 0.45, cz);
      post.castShadow = true;
      group.add(post);
    }
  }

  // --- 5. Authentic Multi-Tiered Pakistani Hillside Village (Normal-Mapped Masonry!) ---
  const doorColorMap: Record<VillagerHouseSpec['doorColor'], number> = {
    blue: 0x1d68c4,
    red: 0xb92b27,
    green: 0x1c7840,
    wood: 0x5c3a21,
  };
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x1d7ed4,
    roughness: 0.3,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x948472,
    roughness: 0.92,
  });
  const windowDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1f1a16,
    roughness: 0.65,
  });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    map: textures.windowGlassMap,
    color: 0xffffff,
    metalness: 0.25,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.rockHillMap,
    normalMap: textures.rockHillNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: 0x8e8070,
    roughness: 0.94,
  });
  const lintelWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodBarkMap,
    normalMap: textures.woodBarkNormal,
    color: 0x5c3e26,
    roughness: 0.88,
  });
  const dishMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    metalness: 0.65,
    roughness: 0.32,
  });
  disposables.push(tankMat, roofMat, windowDarkMat, windowGlassMat, plinthMat, lintelWoodMat, dishMat);

  const wallMats: Record<VillagerHouseSpec['style'], THREE.MeshStandardMaterial> = {
    brick: new THREE.MeshStandardMaterial({
      map: textures.houseTextures.brick,
      normalMap: textures.houseNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.88,
    }),
    mud: new THREE.MeshStandardMaterial({
      map: textures.houseTextures.mud,
      normalMap: textures.houseNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.94,
    }),
    whitewash: new THREE.MeshStandardMaterial({
      map: textures.houseTextures.whitewash,
      normalMap: textures.houseNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.84,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      map: textures.houseTextures.terracotta,
      normalMap: textures.houseNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.86,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: textures.houseTextures.concrete,
      normalMap: textures.houseNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.9,
    }),
  };
  Object.values(wallMats).forEach((m) => disposables.push(m));

  const rndV = seededRand(2026);
  const styles: VillagerHouseSpec['style'][] = [
    'mud',
    'brick',
    'whitewash',
    'terracotta',
    'concrete',
    'brick',
    'whitewash',
  ];
  const doors: VillagerHouseSpec['doorColor'][] = ['blue', 'red', 'green', 'wood'];
  const houses: VillagerHouseSpec[] = [];

  for (let i = 0; i < 8; i++) {
    houses.push({
      x: -34 + i * 10.2 + (rndV() - 0.5) * 2.2,
      z: -48 + (rndV() - 0.5) * 4.0,
      w: 5.8 + rndV() * 3.8,
      d: 5.0 + rndV() * 2.6,
      h: 3.4 + rndV() * 1.4,
      rotY: (rndV() - 0.5) * 0.22,
      style: styles[Math.floor(rndV() * styles.length)],
      doorColor: doors[Math.floor(rndV() * doors.length)],
      hasTank: rndV() > 0.3,
      hasSecondFloor: rndV() > 0.7,
      hasParapet: rndV() > 0.18,
    });
  }
  for (let i = 0; i < 9; i++) {
    houses.push({
      x: -38 + i * 9.8 + (rndV() - 0.5) * 2.5,
      z: -62 + (rndV() - 0.5) * 5.0,
      w: 6.2 + rndV() * 4.0,
      d: 5.4 + rndV() * 2.8,
      h: 3.8 + rndV() * 1.6,
      rotY: (rndV() - 0.5) * 0.26,
      style: styles[Math.floor(rndV() * styles.length)],
      doorColor: doors[Math.floor(rndV() * doors.length)],
      hasTank: rndV() > 0.25,
      hasSecondFloor: rndV() > 0.52,
      hasParapet: true,
    });
  }
  for (let i = 0; i < 8; i++) {
    houses.push({
      x: -32 + i * 9.4 + (rndV() - 0.5) * 3.0,
      z: -77 + (rndV() - 0.5) * 4.5,
      w: 5.5 + rndV() * 4.2,
      d: 4.8 + rndV() * 2.5,
      h: 3.5 + rndV() * 1.5,
      rotY: (rndV() - 0.5) * 0.28,
      style: styles[Math.floor(rndV() * styles.length)],
      doorColor: doors[Math.floor(rndV() * doors.length)],
      hasTank: rndV() > 0.35,
      hasSecondFloor: rndV() > 0.62,
      hasParapet: true,
    });
  }

  for (const spec of houses) {
    const hg = new THREE.Group();
    const gy = groundHeightAt(spec.x, spec.z);
    hg.position.set(spec.x, gy - 1.25, spec.z);
    hg.rotation.y = spec.rotY;

    const totalH = spec.h + 1.45;
    // Heavy rough stone foundation plinth anchoring house cleanly into hillside slope
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w + 0.32, 1.35, spec.d + 0.32),
      plinthMat,
    );
    plinth.position.y = 0.65;
    plinth.receiveShadow = true;
    hg.add(plinth);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w, totalH, spec.d),
      wallMats[spec.style],
    );
    body.position.y = totalH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    hg.add(body);

    // Projecting rooftop parapet coping rim & wooden rain drainage spouts ("parnala")
    if (spec.hasParapet) {
      const roofLip = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.28, 0.52, spec.d + 0.28),
        roofMat,
      );
      roofLip.position.y = totalH + 0.20;
      hg.add(roofLip);

      const coping = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.42, 0.14, spec.d + 0.42),
        plinthMat,
      );
      coping.position.y = totalH + 0.48;
      hg.add(coping);

      for (const spX of [-spec.w * 0.32, spec.w * 0.32]) {
        const spout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.65), lintelWoodMat);
        spout.position.set(spX, totalH + 0.08, spec.d * 0.5 + 0.26);
        hg.add(spout);
      }
    }

    const doorMat = new THREE.MeshStandardMaterial({
      color: doorColorMap[spec.doorColor],
      roughness: 0.56,
      metalness: 0.08,
    });
    disposables.push(doorMat);

    // Raised wooden door frame, recessed panel door, lintel beam & concrete threshold step
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.28, 0.20), lintelWoodMat);
    doorFrame.position.set(-spec.w * 0.22, 2.28, spec.d * 0.5 + 0.02);
    hg.add(doorFrame);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.08, 0.16), doorMat);
    doorMesh.position.set(-spec.w * 0.22, 2.24, spec.d * 0.5 + 0.08);
    hg.add(doorMesh);
    const doorstep = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 0.56), plinthMat);
    doorstep.position.set(-spec.w * 0.22, 1.18, spec.d * 0.5 + 0.22);
    hg.add(doorstep);

    // Reflective glass windows with iron grille, wooden lintels & projecting concrete sun-shades ("chajja")
    for (const wx of [spec.w * 0.12, spec.w * 0.34]) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 0.18), lintelWoodMat);
      winFrame.position.set(wx, 2.98, spec.d * 0.5 + 0.02);
      hg.add(winFrame);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.14), windowGlassMat);
      win.position.set(wx, 2.98, spec.d * 0.5 + 0.08);
      hg.add(win);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.28), plinthMat);
      sill.position.set(wx, 2.40, spec.d * 0.5 + 0.10);
      hg.add(sill);
      const chajja = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.42), roofMat);
      chajja.position.set(wx, 3.60, spec.d * 0.5 + 0.16);
      hg.add(chajja);
    }

    if (spec.hasSecondFloor) {
      const topRoomW = spec.w * 0.48;
      const topRoomD = spec.d * 0.52;
      const topRoom = new THREE.Mesh(
        new THREE.BoxGeometry(topRoomW, 2.65, topRoomD),
        wallMats[spec.style],
      );
      topRoom.position.set(spec.w * 0.15, totalH + 1.38, -spec.d * 0.1);
      topRoom.castShadow = true;
      hg.add(topRoom);

      const topLip = new THREE.Mesh(
        new THREE.BoxGeometry(topRoomW + 0.24, 0.22, topRoomD + 0.24),
        plinthMat,
      );
      topLip.position.set(spec.w * 0.15, totalH + 2.75, -spec.d * 0.1);
      hg.add(topLip);

      const topWin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.12), windowGlassMat);
      topWin.position.set(spec.w * 0.15, totalH + 1.54, -spec.d * 0.1 + topRoomD * 0.5 + 0.06);
      hg.add(topWin);
    }

    if (spec.hasTank) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.08, 12), tankMat);
      tank.position.set(
        -spec.w * 0.28,
        totalH + (spec.hasSecondFloor ? 0.88 : 0.94),
        spec.d * 0.12,
      );
      tank.castShadow = true;
      hg.add(tank);
      const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.12, 12), tankMat);
      tankLid.position.set(
        -spec.w * 0.28,
        totalH + (spec.hasSecondFloor ? 1.44 : 1.50),
        spec.d * 0.12,
      );
      hg.add(tankLid);
    }

    // Occasional rooftop satellite dish & hanging colorful rural laundry line
    if (rndV() > 0.52) {
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.12, 0.14, 14), dishMat);
      dish.position.set(spec.w * 0.3, totalH + 0.98, spec.d * 0.2);
      dish.rotation.set(0.65, -0.4, 0.1);
      hg.add(dish);
    }
    if (rndV() > 0.62) {
      const clothCols = [0xdc2626, 0x2563eb, 0xfacc15, 0xe5e7eb, 0x16a34a];
      for (let c = 0; c < 3; c++) {
        const clothMat = new THREE.MeshStandardMaterial({
          color: clothCols[Math.floor(rndV() * clothCols.length)],
          roughness: 0.9,
          side: THREE.DoubleSide,
        });
        disposables.push(clothMat);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.72), clothMat);
        cloth.position.set(-spec.w * 0.2 + c * 0.85, totalH + 0.92, spec.d * 0.42);
        cloth.rotation.y = (rndV() - 0.5) * 0.25;
        hg.add(cloth);
      }
    }

    group.add(hg);
  }

  // --- 5b. Multi-Layered Broad Potohar / Margalla Rocky Mountain Range (Grounded seamlessly!) ---
  const mountainMat = new THREE.MeshStandardMaterial({
    map: textures.rockHillMap,
    normalMap: textures.rockHillNormal,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughness: 0.94,
    metalness: 0.03,
    color: 0xd8c8b6,
  });
  mountainMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMWorldPos;\nvarying vec3 vMNorm;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vMWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vMNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMWorldPos;\nvarying vec3 vMNorm;`)
      .replace(
        '#include <map_fragment>',
        `vec3 mSide = texture2D(map, vec2(vMWorldPos.x * 0.018 + vMWorldPos.z * 0.012, vMWorldPos.y * 0.036)).rgb;
         float mSlope = 1.0 - clamp(vMNorm.y, 0.0, 1.0);
         float hRatio = clamp((vMWorldPos.y - 8.0) / 48.0, 0.0, 1.0);
         vec3 foothillOlive = mSide * vec3(0.76, 0.80, 0.56);
         vec3 cliffSand = mSide * vec3(1.02, 0.90, 0.74);
         vec3 peakSlate = mSide * vec3(0.78, 0.78, 0.84);
         vec3 mCol = mix(foothillOlive, cliffSand, smoothstep(0.08, 0.44, mSlope + hRatio * 0.28));
         mCol = mix(mCol, peakSlate, smoothstep(0.55, 0.98, hRatio));
         // Soft golden-blue aerial perspective haze integrating peaks into Pakistani horizon
         float distHaze = smoothstep(82.0, 175.0, length(vMWorldPos.xz));
         mCol = mix(mCol, vec3(0.78, 0.72, 0.64), distHaze * 0.56);
         diffuseColor.rgb = mCol;`,
      );
  };
  disposables.push(mountainMat);

  const buildCragRange = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    peakH: number,
    rotY: number,
    seed: number,
  ) => {
    const segX = isSoftwareGl ? 34 : 54;
    const segZ = isSoftwareGl ? 16 : 24;
    const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const rndM = seededRand(seed);
    const ph1 = rndM() * 6;
    const ph2 = rndM() * 6;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      const nx = lx / (w * 0.5);
      const nz = lz / (d * 0.5);
      const env = Math.max(0, 1 - nx * nx * 0.85) * Math.max(0, 1 - nz * nz * 0.85);
      const ridge =
        Math.sin(nx * 2.2 + ph1) * 0.35 +
        Math.cos(nx * 4.5 + nz * 1.8 + ph2) * 0.24 +
        Math.abs(Math.sin(nx * 7.8 + nz * 3.5)) * 0.16;
      const broad = Math.pow(Math.max(0, env * (0.62 + ridge)), 0.92);
      // Extend outer skirt deeply below ground (y = -12) so ZERO sky gap can ever peek under!
      p.setY(i, broad * peakH - 12.0);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mountainMat);
    mesh.position.set(cx, 6.0, cz);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  };
  buildCragRange(-46, -110, 165, 76, 48, 0.08, 7101);
  buildCragRange(48, -116, 175, 78, 52, -0.06, 7102);
  buildCragRange(0, -142, 260, 88, 66, 0.02, 7103);
  buildCragRange(-112, -46, 128, 72, 38, 0.82, 7104);
  buildCragRange(114, -48, 132, 74, 42, -0.78, 7105);

  // --- 6. Roadside Brick Dera Shed, Tin Awning, Tubewell Water Trough (Animated Water Shader!) & Props ---
  const shedGroup = new THREE.Group();
  const shedX = 33.5;
  const shedZ = 8.0;
  shedGroup.position.set(shedX, groundHeightAt(shedX, shedZ) - 0.15, shedZ);
  shedGroup.rotation.y = -Math.PI * 0.48;

  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.3, 4.8), wallMats.brick);
  shedBody.position.y = 1.65;
  shedBody.castShadow = true;
  shedBody.receiveShadow = true;
  shedGroup.add(shedBody);

  const tinMat = new THREE.MeshStandardMaterial({
    color: 0x62676e,
    normalMap: textures.tinRoofNormal,
    normalScale: new THREE.Vector2(1.8, 1.8),
    metalness: 0.78,
    roughness: 0.38,
  });
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 6.2), tinMat);
  shedRoof.position.y = 3.38;
  shedRoof.rotation.x = 0.08;
  shedRoof.castShadow = true;
  shedGroup.add(shedRoof);

  const shedDoor = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.4, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x1e60b2, roughness: 0.62 }),
  );
  shedDoor.position.set(-1.4, 1.25, 2.42);
  shedGroup.add(shedDoor);

  // Leaning wooden bullock-cart wheel & oil drums
  const wheelMat = new THREE.MeshStandardMaterial({
    map: textures.woodBarkMap,
    normalMap: textures.woodBarkNormal,
    roughness: 0.9,
  });
  const cartWheel = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 18), wheelMat);
  cartWheel.position.set(2.4, 0.76, 2.65);
  cartWheel.rotation.x = -0.18;
  cartWheel.castShadow = true;
  shedGroup.add(cartWheel);
  const drumMat = new THREE.MeshStandardMaterial({
    color: 0x1c598c,
    metalness: 0.55,
    roughness: 0.42,
  });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 14), drumMat);
  drum.position.set(1.1, 0.48, 2.85);
  drum.castShadow = true;
  shedGroup.add(drum);

  // Stacked timber logs & wooden farm cart bed frame beside Dera shed
  const logGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.4, 9);
  logGeo.rotateZ(Math.PI / 2);
  for (let li = 0; li < 5; li++) {
    const row = li < 3 ? 0 : 1;
    const colIdx = li < 3 ? li : li - 3;
    const log = new THREE.Mesh(logGeo, wheelMat);
    log.position.set(-2.2, 0.14 + row * 0.24, 3.25 + colIdx * 0.31 + row * 0.15);
    log.castShadow = true;
    log.receiveShadow = true;
    shedGroup.add(log);
  }
  disposables.push(logGeo);

  // Wooden cart bed frame resting behind oil drum
  const cartBed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 1.15), wheelMat);
  cartBed.position.set(2.4, 0.44, 3.55);
  cartBed.rotation.y = 0.22;
  cartBed.castShadow = true;
  shedGroup.add(cartBed);
  for (const fx of [-0.72, 0.72]) {
    for (const fz of [-0.46, 0.46]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), wheelMat);
      leg.position.set(2.4 + fx * 0.95, 0.21, 3.55 + fz * 0.95);
      shedGroup.add(leg);
    }
  }
  group.add(shedGroup);

  // Concrete tubewell water trough with shimmering animated water ripple shader!
  const waterUniforms = { uTime: { value: 0 } };
  const troughX = 27.6;
  const troughZ = 2.5;
  const troughY = groundHeightAt(troughX, troughZ);
  const troughRim = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.85, 2.4),
    wallMats.concrete,
  );
  troughRim.position.set(troughX, troughY + 0.38, troughZ);
  troughRim.castShadow = true;
  troughRim.receiveShadow = true;
  group.add(troughRim);

  const waterGeo = new THREE.PlaneGeometry(3.8, 2.0, 20, 12);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x267580,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.92,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.x * 5.0 + uTime * 2.8) * 0.025 + cos(position.z * 6.0 + uTime * 2.2) * 0.02;`,
      );
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(troughX, troughY + 0.83, troughZ);
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat, tinMat, wheelMat, drumMat);

  // Stacked golden straw bales (normal-mapped!) & burlap grain sacks
  const strawMat = new THREE.MeshStandardMaterial({
    map: textures.strawMap,
    normalMap: textures.strawNormal,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughness: 0.94,
  });
  const sackMat = new THREE.MeshStandardMaterial({
    map: textures.strawMap,
    color: 0xa48864,
    roughness: 0.96,
  });
  disposables.push(strawMat, sackMat);
  for (let i = 0; i < 6; i++) {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.76), strawMat);
    const bx = 30.8 + (i % 3) * 1.2;
    const bz = 14.5 + Math.floor(i / 3) * 0.82;
    bale.position.set(bx, groundHeightAt(bx, bz) + 0.34, bz);
    bale.rotation.y = (i % 2) * 0.1;
    bale.castShadow = true;
    bale.receiveShadow = true;
    group.add(bale);
  }
  for (let i = 0; i < 4; i++) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), sackMat);
    sack.scale.set(1.1, 0.75, 0.9);
    const sx = 28.8 + (i % 2) * 0.65;
    const sz = 10.2 + Math.floor(i / 2) * 0.65;
    sack.position.set(sx, groundHeightAt(sx, sz) + 0.28, sz);
    sack.castShadow = true;
    group.add(sack);
  }

  // --- 7. Wooden Utility Poles & Sagging Power Lines ---
  const poleMat = new THREE.MeshStandardMaterial({
    map: textures.woodBarkMap,
    normalMap: textures.woodBarkNormal,
    roughness: 0.94,
  });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1816 });
  disposables.push(poleMat, wireMat);

  const poleCoords: [number, number][] = [
    [-34, -40],
    [-16, -40.5],
    [2, -41],
    [20, -40.5],
    [32, -26],
    [32, -6],
    [32, 16],
  ];
  const poleTops: THREE.Vector3[] = [];
  for (const [px, pz] of poleCoords) {
    const py = groundHeightAt(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 7.8, 8), poleMat);
    pole.position.set(px, py + 3.7, pz);
    pole.castShadow = true;
    group.add(pole);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.13, 0.15), poleMat);
    crossbar.position.set(px, py + 7.25, pz);
    group.add(crossbar);
    poleTops.push(new THREE.Vector3(px, py + 7.3, pz));
  }
  for (let i = 0; i < poleTops.length - 1; i++) {
    const a = poleTops[i];
    const b = poleTops[i + 1];
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= 1.25;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(14));
    group.add(new THREE.Line(lineGeo, wireMat));
    disposables.push(lineGeo);
  }

  // Eastern lane weathered wooden pasture fence posts with sagging double steel wires
  const fencePts: [number, number][] = [];
  for (let z = -30; z <= 28; z += 4.8) {
    const fx = 24.4 + Math.sin(z * 0.06) * 0.35;
    fencePts.push([fx, z]);
    const fy = groundHeightAt(fx, z);
    const fPost = new THREE.Mesh(stakeGeo, poleMat);
    fPost.scale.set(0.9, 1.05, 0.9);
    fPost.position.set(fx, fy + 0.50, z);
    fPost.rotation.z = (rndV() - 0.5) * 0.08;
    fPost.castShadow = true;
    group.add(fPost);
  }
  for (let i = 0; i < fencePts.length - 1; i++) {
    const [x1, z1] = fencePts[i];
    const [x2, z2] = fencePts[i + 1];
    const y1 = groundHeightAt(x1, z1);
    const y2 = groundHeightAt(x2, z2);
    for (const hOff of [0.42, 0.82]) {
      const a = new THREE.Vector3(x1, y1 + hOff, z1);
      const b = new THREE.Vector3(x2, y2 + hOff, z2);
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      mid.y -= 0.09;
      const wGeo = new THREE.BufferGeometry().setFromPoints(
        new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(6),
      );
      group.add(new THREE.Line(wGeo, wireMat));
      disposables.push(wGeo);
    }
  }

  // --- 8. RTX Organic Forked Neem / Acacia Trees with Backlit Subsurface Leaf Spray Crowns! ---
  const foliageTime = { uTime: { value: 0 } };
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.woodBarkMap,
    normalMap: textures.woodBarkNormal,
    normalScale: new THREE.Vector2(2.3, 2.3),
    roughness: 0.96,
  });

  const leafCardMat = new THREE.MeshStandardMaterial({
    map: textures.leafClusterMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
    color: 0xffffff,
  });
  leafCardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = foliageTime.uTime;
    shader.uniforms.uSunDir = { value: sunDirection };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec3 vLfWorldPos;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayAmt = clamp(uv.y, 0.0, 1.0);
         float phase = (modelMatrix[3][0] + position.x) * 0.35 + (modelMatrix[3][2] + position.z) * 0.25;
         transformed.x += sin(uTime * 1.45 + phase) * 0.16 * swayAmt;
         transformed.z += cos(uTime * 1.2 + phase * 1.3) * 0.10 * swayAmt;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vLfWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uSunDir;\nvarying vec3 vLfWorldPos;`)
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         // Subtle golden backlit leaf translucency toward sun direction
         vec3 viewDirL = normalize(cameraPosition - vLfWorldPos);
         float backGlow = pow(clamp(dot(-viewDirL, uSunDir), 0.0, 1.0), 3.0);
         gl_FragColor.rgb += vec3(0.20, 0.24, 0.05) * backGlow * 0.65;`,
      );
  };
  disposables.push(trunkMat, leafCardMat);

  const treeCoords: [number, number, number][] = [
    [-29, 26, 1.18],
    [-31, 4, 1.3],
    [-30, -14, 1.12],
    [-33, -32, 1.35],
    [25.5, 29, 1.12],
    [29, -15, 1.24],
    [35, -32, 1.32],
    [16, -42, 1.08],
    [-12, -42.5, 1.22],
    [-22, -43.5, 1.05],
    [-40, 18, 1.3],
    [-42, -8, 1.42],
    [40, 2, 1.22],
    [42, -20, 1.35],
    [-18, 36, 1.25],
    [8, 36.5, 1.15],
    [-2, -55, 1.18],
    [24, -56, 1.24],
    [-28, -58, 1.28],
    [10, -68, 1.2],
    [-16, -70, 1.22],
    [32, -68, 1.32],
    // Extra dense hillside, ridge, southern margin & eastern lane canopy trees
    [-36, 30, 1.28],
    [-5, 39, 1.14],
    [20, 38, 1.22],
    [38, 22, 1.26],
    [45, 12, 1.34],
    [44, -8, 1.18],
    [40, -44, 1.3],
    [4, -44, 1.1],
    [-38, -42, 1.36],
    [-46, -24, 1.4],
    [-44, 4, 1.24],
    [14, -74, 1.28],
  ];

  const leafCardGeo = new THREE.PlaneGeometry(2.55, 2.35);
  disposables.push(leafCardGeo);
  const rndT = seededRand(909);

  for (const [tx, tz, sc] of treeCoords) {
    const tg = new THREE.Group();
    const ty = groundHeightAt(tx, tz);
    tg.position.set(tx, ty - 0.18, tz);
    tg.scale.setScalar(sc);

    // Flared gnarled buttress roots
    for (let r = 0; r < 3; r++) {
      const ra = (r / 3) * Math.PI * 2 + rndT() * 0.6;
      const rootMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.24, 1.05, 6),
        trunkMat,
      );
      rootMesh.position.set(Math.cos(ra) * 0.26, 0.35, Math.sin(ra) * 0.26);
      rootMesh.rotation.z = -Math.cos(ra) * 0.52;
      rootMesh.rotation.x = Math.sin(ra) * 0.52;
      tg.add(rootMesh);
    }

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.38, 3.15, 9),
      trunkMat,
    );
    trunk.position.y = 1.55;
    trunk.rotation.z = (rndT() - 0.5) * 0.18;
    trunk.castShadow = true;
    tg.add(trunk);

    // 5 diverging wooden limbs + rich volumetric layered neem/acacia spray cards!
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + rndT() * 0.45;
      const limb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.16, 2.15, 7),
        trunkMat,
      );
      limb.position.set(Math.cos(ang) * 0.66, 3.05, Math.sin(ang) * 0.66);
      limb.rotation.z = -Math.cos(ang) * 0.62;
      limb.rotation.x = Math.sin(ang) * 0.62;
      limb.castShadow = true;
      tg.add(limb);

      const cx = Math.cos(ang) * 1.24;
      const cz = Math.sin(ang) * 1.24;
      const cy = 3.85 + rndT() * 0.48;
      for (let k = 0; k < 3; k++) {
        const card = new THREE.Mesh(leafCardGeo, leafCardMat);
        card.position.set(
          cx + (rndT() - 0.5) * 0.62,
          cy + (k === 2 ? 0.58 : (rndT() - 0.5) * 0.38),
          cz + (rndT() - 0.5) * 0.62,
        );
        card.rotation.set(
          k === 2 ? Math.PI * 0.42 : (rndT() - 0.5) * 0.48,
          ang + (k * Math.PI) / 3,
          (rndT() - 0.5) * 0.32,
        );
        card.scale.setScalar(0.88 + rndT() * 0.44);
        card.castShadow = !isSoftwareGl;
        tg.add(card);
      }
    }

    // Lush crown center spray cards
    for (let k = 0; k < 4; k++) {
      const topCard = new THREE.Mesh(leafCardGeo, leafCardMat);
      topCard.position.set(0, 4.72 + k * 0.2, 0);
      topCard.rotation.set(
        k === 3 ? Math.PI * 0.48 : 0.22,
        (k * Math.PI) / 4,
        (rndT() - 0.5) * 0.2,
      );
      topCard.scale.setScalar(1.18);
      tg.add(topCard);
    }

    group.add(tg);
  }

  // --- 9. Instanced Alpha-Cutout Wild Grass Tufts, Sugarcane Crop Border & Scattered Field Stones ---
  const grassGeo = new THREE.PlaneGeometry(1.45, 1.05);
  grassGeo.translate(0, 0.5, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassBladeMap,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.88,
    color: 0xffffff,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = foliageTime.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float gSway = position.y;
         float gPhase = instanceMatrix[3][0] * 0.5 + instanceMatrix[3][2] * 0.4;
         transformed.x += sin(uTime * 2.1 + gPhase) * 0.16 * gSway;`,
      );
  };

  const grassCount = 1350;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const rndG = seededRand(1212);
  let gi = 0;
  while (gi < grassCount) {
    // Concentrate tufts along bund walls, terrace flanks, roadside margins, foothills, and dense village slopes!
    let gx: number;
    let gz: number;
    if (gi < 280) {
      // Lower/upper terrace bund wall
      gx = -28 + rndG() * 56;
      gz = -13.6 + (rndG() - 0.5) * 3.4;
    } else if (gi < 490) {
      // Eastern lane & Dera margins
      gx = 24.4 + rndG() * 19;
      gz = -38 + rndG() * 76;
    } else if (gi < 700) {
      // Western terrace flank & sugarcane base
      gx = -38 + rndG() * 11.5;
      gz = -38 + rndG() * 72;
    } else if (gi < 900) {
      // Southern foreground margin
      gx = -34 + rndG() * 68;
      gz = 28.4 + rndG() * 12;
    } else {
      // Dense village slopes & surrounding foothills
      gx = (rndG() - 0.5) * 122;
      gz = -76 + rndG() * 118;
      const inLower = gx > -25.2 && gx < 23.2 && gz > -11.2 && gz < 27.2;
      const inUpper = gx > -27.2 && gx < 21.2 && gz > -37.2 && gz < -16.8;
      if (inLower || inUpper) continue;
    }
    const gy = groundHeightAt(gx, gz);
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, rndG() * Math.PI, 0);
    const gs = 0.72 + rndG() * 0.92;
    dummy.scale.set(gs * 1.18, gs, gs);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gi, dummy.matrix);
    col.setHSL(0.21 + (rndG() - 0.5) * 0.1, 0.36 + rndG() * 0.2, 0.70 + rndG() * 0.26);
    grassInst.setColorAt(gi, col);
    gi++;
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);
  disposables.push(grassGeo, grassMat);

  // Tall leafy sugarcane / green fodder border hedges (alpha-cutout cards!)
  const cropGeo = new THREE.PlaneGeometry(2.1, 2.25);
  cropGeo.translate(0, 1.08, 0);
  const cropMat = new THREE.MeshStandardMaterial({
    map: textures.cropStalkMap,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.84,
    color: 0xffffff,
  });
  cropMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = foliageTime.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float cSway = position.y / 2.25;
         float cPhase = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.35;
         transformed.x += sin(uTime * 1.85 + cPhase) * 0.18 * cSway * cSway;`,
      );
  };

  const cropCount = 420;
  const cropInst = new THREE.InstancedMesh(cropGeo, cropMat, cropCount);
  const rndC = seededRand(1515);
  for (let i = 0; i < cropCount; i++) {
    let cx: number;
    let cz: number;
    let isGoldenWheat = false;
    if (i < 130) {
      // Western border of Lower Terrace
      cx = -27.2 - rndC() * 2.8;
      cz = -13 + rndC() * 43;
    } else if (i < 245) {
      // Southern border of Lower Terrace
      cx = -29 + rndC() * 54;
      cz = 29.0 + rndC() * 2.9;
    } else if (i < 330) {
      // Upper Terrace western & northern sugarcane/fodder hedge
      if (i < 290) {
        cx = -29.2 - rndC() * 2.6;
        cz = -38 + rndC() * 22;
      } else {
        cx = -28 + rndC() * 50;
        cz = -39.2 - rndC() * 2.1;
      }
    } else {
      // Golden ripening wheat patch along eastern southern flank
      cx = 25.4 + rndC() * 9.5;
      cz = 19.5 + rndC() * 11.5;
      isGoldenWheat = true;
    }
    const cy = groundHeightAt(cx, cz);
    dummy.position.set(cx, cy - 0.08, cz);
    dummy.rotation.set(0, rndC() * Math.PI, 0);
    const sc = isGoldenWheat ? 0.62 + rndC() * 0.34 : 0.8 + rndC() * 0.58;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    cropInst.setMatrixAt(i, dummy.matrix);
    if (isGoldenWheat) {
      col.setHSL(0.11 + (rndC() - 0.5) * 0.025, 0.62, 0.68 + rndC() * 0.16);
    } else {
      col.setHSL(0.25 + (rndC() - 0.5) * 0.045, 0.44, 0.78 + rndC() * 0.22);
    }
    cropInst.setColorAt(i, col);
  }
  cropInst.instanceMatrix.needsUpdate = true;
  if (cropInst.instanceColor) cropInst.instanceColor.needsUpdate = true;
  cropInst.computeBoundingSphere();
  group.add(cropInst);
  disposables.push(cropGeo, cropMat);

  // Scattered hillside rocks, boulders & 3D field dirt clods around starter furrows
  const rockGeo = new THREE.DodecahedronGeometry(0.6, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockHillMap,
    normalMap: textures.rockHillNormal,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughness: 0.94,
  });
  const rockCount = 72;
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const rndRk = seededRand(1313);
  let ri = 0;
  while (ri < rockCount) {
    const rx = (rndRk() - 0.5) * 114;
    const rz = -76 + rndRk() * 118;
    const inLower = rx > -27.5 && rx < 25.5 && rz > -13 && rz < 29.5;
    const inUpper = rx > -29.5 && rx < 23.5 && rz > -39 && rz < -15;
    if (inLower || inUpper) continue;
    const ry = groundHeightAt(rx, rz);
    dummy.position.set(rx, ry + 0.12, rz);
    dummy.rotation.set(rndRk() * 0.5, rndRk() * Math.PI, rndRk() * 0.4);
    const rs = 0.5 + rndRk() * 1.3;
    dummy.scale.set(rs * 1.4, rs * 0.76, rs * 1.15);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(ri, dummy.matrix);
    const shade = 0.72 + rndRk() * 0.36;
    col.setRGB(shade, shade * 0.93, shade * 0.85);
    rockMesh.setColorAt(ri, col);
    ri++;
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
  rockMesh.computeBoundingSphere();
  group.add(rockMesh);
  disposables.push(rockGeo, rockMat);

  // Realistic crumbled dark soil clods half-embedded along plowed furrow berms
  const clodGeo = new THREE.DodecahedronGeometry(0.065, 0);
  const clodMat = new THREE.MeshStandardMaterial({
    map: textures.soilTilledMap,
    normalMap: textures.soilTilledNormal,
    roughness: 0.90,
  });
  const clodCount = 130;
  const clodInst = new THREE.InstancedMesh(clodGeo, clodMat, clodCount);
  const rndCl = seededRand(1616);
  for (let i = 0; i < clodCount; i++) {
    const cx = i < 90 ? -11.0 + rndCl() * 12.8 : -24 + rndCl() * 46;
    const cz = i < 90 ? 5.2 + rndCl() * 20.5 : -10 + rndCl() * 36;
    const cy = groundHeightAt(cx, cz);
    dummy.position.set(cx, cy - 0.015, cz);
    dummy.rotation.set(rndCl() * Math.PI, rndCl() * Math.PI, rndCl() * Math.PI);
    const s = 0.65 + rndCl() * 0.72;
    dummy.scale.set(s * 1.4, s * 0.55, s * 1.15);
    dummy.updateMatrix();
    clodInst.setMatrixAt(i, dummy.matrix);
    const cShade = i < 90 ? 0.50 + rndCl() * 0.24 : 0.82 + rndCl() * 0.22;
    col.setRGB(cShade, cShade * 0.85, cShade * 0.74);
    clodInst.setColorAt(i, col);
  }
  clodInst.instanceMatrix.needsUpdate = true;
  if (clodInst.instanceColor) clodInst.instanceColor.needsUpdate = true;
  clodInst.computeBoundingSphere();
  group.add(clodInst);
  disposables.push(clodGeo, clodMat);

  // Wild olive & thorny kikar scrub bushes dotting hillside, retaining walls & village edges
  const bushGeo = new THREE.PlaneGeometry(1.75, 1.35);
  bushGeo.translate(0, 0.58, 0);
  const bushCount = 360;
  const bushInst = new THREE.InstancedMesh(bushGeo, leafCardMat, bushCount);
  const rndB = seededRand(1818);
  let bi = 0;
  for (let i = 0; i < 120; i++) {
    // 120 lush multi-card scrub bushes lining hillside terraces, wall flanks, village tiers & roadside
    let bx: number;
    let bz: number;
    if (i < 42) {
      bx = -34 + rndB() * 68;
      bz = -41 - rndB() * 29;
    } else if (i < 74) {
      bx = -40 + rndB() * 14;
      bz = -30 + rndB() * 64;
    } else if (i < 102) {
      bx = 26 + rndB() * 20;
      bz = -38 + rndB() * 72;
    } else {
      bx = -26 + rndB() * 52;
      bz = 30.2 + rndB() * 8;
    }
    const by = groundHeightAt(bx, bz);
    const sc = 0.72 + rndB() * 0.72;
    for (let card = 0; card < 3; card++) {
      dummy.position.set(bx, by - 0.12, bz);
      dummy.rotation.set((rndB() - 0.5) * 0.25, (card * Math.PI) / 3 + rndB() * 0.3, 0);
      dummy.scale.set(sc * 1.15, sc * 0.88, sc);
      dummy.updateMatrix();
      bushInst.setMatrixAt(bi, dummy.matrix);
      col.setHSL(0.24 + (rndB() - 0.5) * 0.06, 0.36, 0.64 + rndB() * 0.24);
      bushInst.setColorAt(bi, col);
      bi++;
    }
  }
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  group.add(bushInst);
  disposables.push(bushGeo);

  return {
    group,
    sky,
    sunDirection,
    tillCanvas,
    tillCtx,
    tillTexture,
    paintTillFurrow,
    paintTireTrack,
    deformTerrainAt,
    flushTerrainNormals: () => {
      terrainGeo.computeVertexNormals();
    },
    clearTillMap,
    setTimeOfDay: (tod: TimeOfDay) => {
      let elevDeg = 25;
      let azDeg = 136;
      let rayleigh = 2.05;
      let mie = 0.014;
      let mieG = 0.82;
      if (tod === 'morning') {
        elevDeg = 16;
        azDeg = 82;
        rayleigh = 1.65;
        mie = 0.01;
        mieG = 0.78;
      } else if (tod === 'noon') {
        elevDeg = 58;
        azDeg = 165;
        rayleigh = 1.15;
        mie = 0.005;
        mieG = 0.75;
      } else if (tod === 'sunset') {
        elevDeg = 8;
        azDeg = 232;
        rayleigh = 3.25;
        mie = 0.024;
        mieG = 0.88;
      }
      const nextPhi = THREE.MathUtils.degToRad(90 - elevDeg);
      const nextTheta = THREE.MathUtils.degToRad(azDeg);
      sunDirection.setFromSphericalCoords(1, nextPhi, nextTheta);
      skyUniforms['sunPosition'].value.copy(sunDirection);
      skyUniforms['rayleigh'].value = rayleigh;
      skyUniforms['mieCoefficient'].value = mie;
      skyUniforms['mieDirectionalG'].value = mieG;
      cloudUniforms.uSunDir.value.copy(sunDirection);
    },
    setVegetationQuality: (quality: GraphicsQuality) => {
      const ratio =
        quality === 'low' ? 0.4 : quality === 'medium' ? 0.65 : quality === 'high' ? 0.85 : 1.0;
      grassInst.count = Math.max(120, Math.round(grassCount * ratio));
      cropInst.count = Math.max(100, Math.round(cropCount * ratio));
      bushInst.count = Math.max(90, Math.round((bushCount * ratio) / 3) * 3);
    },
    updateShaders: (elapsed: number) => {
      foliageTime.uTime.value = elapsed;
      waterUniforms.uTime.value = elapsed;
      cloudUniforms.uTime.value = elapsed;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
