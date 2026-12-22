import * as THREE from 'three';
import type { TrailerCatalogItem, VehicleCatalogItem } from './catalog';
import type { TextureBundle } from './textures';
import {
  buildAlQasimSeedDrill,
  buildNewHollandTractor,
  type SeedDrillRig,
  type TractorRig,
} from './tractor';

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geometries.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => materials.add(m));
      } else if (obj.material) {
        materials.add(obj.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

function makeContactShadow(w: number, l: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0b0704,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.04;
  return mesh;
}

function buildAlloyWheel(
  radius: number,
  width: number,
  rubberMat: THREE.Material,
  rimMat: THREE.Material,
  chromeMat: THREE.Material,
  hubColor: number,
): THREE.Group {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), rubberMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 20),
    rimMat,
  );
  rim.rotation.z = Math.PI / 2;
  g.add(rim);

  const bead = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.62, Math.max(0.015, radius * 0.04), 8, 20),
    chromeMat,
  );
  bead.rotation.y = Math.PI / 2;
  bead.position.x = width * 0.51;
  g.add(bead);
  const beadIn = bead.clone();
  beadIn.position.x = -width * 0.51;
  g.add(beadIn);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.22, radius * 0.24, width + 0.06, 12),
    new THREE.MeshStandardMaterial({ color: hubColor, metalness: 0.72, roughness: 0.28 }),
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, width + 0.05, 6), chromeMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(0, Math.sin(a) * radius * 0.4, Math.cos(a) * radius * 0.4);
    g.add(lug);
  }
  return g;
}

function makeHeadlightSpots(bodyGroup: THREE.Group, y: number, z: number, spread: number) {
  const headlightMeshes: THREE.Mesh[] = [];
  const headlightSpots: THREE.SpotLight[] = [];
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe4a8,
    emissiveIntensity: 1.65,
    roughness: 0.12,
  });
  for (const side of [-1, 1] as const) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), lampMat);
    lens.position.set(side * spread, y, z);
    bodyGroup.add(lens);
    headlightMeshes.push(lens);

    const spot = new THREE.SpotLight(0xffe7b8, 6.0, 28, Math.PI / 5, 0.55, 1.4);
    spot.position.set(side * spread, y, z);
    spot.target.position.set(side * spread, y - 0.5, z + 10);
    bodyGroup.add(spot);
    bodyGroup.add(spot.target);
    headlightSpots.push(spot);
  }
  return { headlightMeshes, headlightSpots };
}

function makeTailLights(bodyGroup: THREE.Group, y: number, z: number, spread: number): THREE.Mesh[] {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  const list: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.05), mat);
    t.position.set(side * spread, y, z);
    bodyGroup.add(t);
    list.push(t);
  }
  return list;
}

function makeCarOrPickup(item: VehicleCatalogItem): TractorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: item.primaryHex,
    metalness: 0.68,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: item.accentHex,
    metalness: 0.65,
    roughness: 0.36,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111a26,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: item.rimHex,
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 0.9,
    envMapIntensity: 1.65,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    metalness: 0.96,
    roughness: 0.08,
    envMapIntensity: 1.8,
  });
  const rubberMat = new THREE.MeshPhysicalMaterial({
    color: 0x121316,
    metalness: 0.05,
    roughness: 0.55,
  });

  const isPickup = item.variant === 'car-pickup';
  const isSuv = item.variant === 'car-suv';
  const isHatch = item.variant === 'car-hatch';

  const length = isPickup ? 5.15 : isSuv ? 4.65 : isHatch ? 3.7 : 4.5;
  const width = isPickup ? 1.98 : isSuv ? 1.98 : isHatch ? 1.68 : 1.86;
  const wheelR = isPickup || isSuv ? 0.45 : isHatch ? 0.33 : 0.36;
  const wheelW = isPickup || isSuv ? 0.28 : 0.22;
  const chassisY = wheelR + 0.22;

  // Lower body shell
  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.72, length), paintMat);
  lower.position.set(0, chassisY + 0.24, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  bodyGroup.add(lower);

  // Dark underside skirt & bumpers
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.2, length * 0.98), trimMat);
  skirt.position.set(0, chassisY - 0.14, 0);
  bodyGroup.add(skirt);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.24, 0.24), trimMat);
  frontBumper.position.set(0, chassisY - 0.02, length / 2 + 0.02);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.24, 0.22), trimMat);
  rearBumper.position.set(0, chassisY - 0.02, -length / 2 - 0.02);
  bodyGroup.add(rearBumper);

  // Chrome front grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.36, 0.08), chromeMat);
  grille.position.set(0, chassisY + 0.28, length / 2 + 0.02);
  bodyGroup.add(grille);

  // Cabin greenhouse
  const cabLen = isPickup ? 1.95 : isSuv ? 2.95 : isHatch ? 2.25 : 2.35;
  const cabZ = isPickup ? 0.35 : isSuv ? -0.35 : isHatch ? -0.25 : -0.15;
  const cabH = isSuv ? 0.88 : isPickup ? 0.78 : 0.62;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, cabH, cabLen), paintMat);
  cabin.position.set(0, chassisY + 0.6 + cabH * 0.45, cabZ);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Wrap-around dark tinted glass band
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.9, cabH * 0.72, cabLen * 0.94),
    glassMat,
  );
  glass.position.set(0, chassisY + 0.6 + cabH * 0.44, cabZ);
  bodyGroup.add(glass);

  // Pickup steel bullbar & cargo bed walls
  if (isPickup) {
    const bull = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.48, 0.08), chromeMat);
    bull.position.set(0, chassisY + 0.32, length / 2 + 0.16);
    bodyGroup.add(bull);

    const bedFloor = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.86, 0.1, 1.85),
      new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.8 }),
    );
    bedFloor.position.set(0, chassisY + 0.62, -length / 2 + 1.0);
    bodyGroup.add(bedFloor);

    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.65, 0.12), trimMat);
    rollBar.position.set(0, chassisY + 0.98, -0.7);
    bodyGroup.add(rollBar);
  }

  // SUV rear spare tire & roof rack
  if (isSuv) {
    const spare = buildAlloyWheel(wheelR * 0.92, 0.24, rubberMat, rimMat, chromeMat, item.accentHex);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, chassisY + 0.68, -length / 2 - 0.14);
    bodyGroup.add(spare);

    const bull = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, 0.46, 0.08), chromeMat);
    bull.position.set(0, chassisY + 0.32, length / 2 + 0.14);
    bodyGroup.add(bull);
  }

  // Wheels
  const wheelZFront = length * 0.33;
  const wheelZRear = -length * 0.33;
  const trackHalf = width * 0.5 - 0.05;

  const frontKnuckleLeft = new THREE.Group();
  frontKnuckleLeft.position.set(-trackHalf, wheelR, wheelZFront);
  const frontWheelLeft = buildAlloyWheel(wheelR, wheelW, rubberMat, rimMat, chromeMat, item.accentHex);
  frontKnuckleLeft.add(frontWheelLeft);
  root.add(frontKnuckleLeft);

  const frontKnuckleRight = new THREE.Group();
  frontKnuckleRight.position.set(trackHalf, wheelR, wheelZFront);
  const frontWheelRight = buildAlloyWheel(wheelR, wheelW, rubberMat, rimMat, chromeMat, item.accentHex);
  frontKnuckleRight.add(frontWheelRight);
  root.add(frontKnuckleRight);

  const rearWheelLeft = buildAlloyWheel(wheelR, wheelW, rubberMat, rimMat, chromeMat, item.accentHex);
  rearWheelLeft.position.set(-trackHalf, wheelR, wheelZRear);
  root.add(rearWheelLeft);

  const rearWheelRight = buildAlloyWheel(wheelR, wheelW, rubberMat, rimMat, chromeMat, item.accentHex);
  rearWheelRight.position.set(trackHalf, wheelR, wheelZRear);
  root.add(rearWheelRight);

  const { headlightMeshes, headlightSpots } = makeHeadlightSpots(
    bodyGroup,
    chassisY + 0.28,
    length / 2 + 0.03,
    width * 0.34,
  );
  const tailLightMeshes = makeTailLights(
    bodyGroup,
    chassisY + 0.3,
    -length / 2 - 0.03,
    width * 0.35,
  );

  const exhaustTipWorld = new THREE.Object3D();
  exhaustTipWorld.position.set(width * 0.28, 0.26, -length / 2 - 0.08);
  bodyGroup.add(exhaustTipWorld);

  const contactShadow = makeContactShadow(width + 0.65, length + 0.65);
  root.add(contactShadow);

  const dummyGroup = new THREE.Group();
  const dummyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), trimMat);
  dummyMesh.visible = false;

  return {
    root,
    bodyGroup,
    rearWheelLeft,
    rearWheelRight,
    frontKnuckleLeft,
    frontKnuckleRight,
    frontWheelLeft,
    frontWheelRight,
    steeringWheel: dummyGroup,
    hitchArmLeft: dummyGroup,
    hitchArmRight: dummyGroup,
    ptoStub: dummyMesh,
    exhaustTipWorld,
    headlightMeshes,
    headlightSpots,
    tailLightMeshes,
    contactShadow,
    setDirtLevel: (level: number) => {
      rubberMat.color.lerpColors(new THREE.Color(0x121316), new THREE.Color(0x4b3d2d), level * 0.5);
    },
    setMetallicIntensity: (intensity: number) => {
      paintMat.envMapIntensity = intensity * 0.78;
      rimMat.envMapIntensity = intensity * 1.05;
      chromeMat.envMapIntensity = intensity * 1.12;
    },
    dispose: () => disposeObjectTree(root),
  };
}

function makeCombineHarvester(item: VehicleCatalogItem): TractorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: item.primaryHex,
    metalness: 0.48,
    roughness: 0.28,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.25,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: item.accentHex,
    metalness: 0.42,
    roughness: 0.3,
    clearcoat: 0.8,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    metalness: 0.78,
    roughness: 0.4,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.95,
    roughness: 0.1,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: item.rimHex,
    metalness: 0.82,
    roughness: 0.22,
    clearcoat: 0.85,
  });
  const rubberMat = new THREE.MeshPhysicalMaterial({
    color: 0x121315,
    metalness: 0.04,
    roughness: 0.52,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.08,
    transparent: true,
    opacity: 0.86,
  });

  // Massive combine body & grain hopper
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.05, 4.9), paintMat);
  mainBody.position.set(0, 2.25, -0.3);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  const hopperTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.78, 3.0), accentMat);
  hopperTop.position.set(0, 3.55, -0.8);
  hopperTop.castShadow = true;
  bodyGroup.add(hopperTop);

  // Side accent trim stripes
  for (const s of [-1, 1] as const) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 4.5), accentMat);
    stripe.position.set(s * 1.4, 2.35, -0.3);
    bodyGroup.add(stripe);
  }

  // Panoramic high operator cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 1.65), glassMat);
  cab.position.set(0, 3.15, 1.85);
  cab.castShadow = true;
  bodyGroup.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.9), accentMat);
  cabRoof.position.set(0, 3.96, 1.85);
  bodyGroup.add(cabRoof);

  // Amber beacons on roof
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });
  for (const s of [-1, 1] as const) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 10), beaconMat);
    b.position.set(s * 0.85, 4.12, 2.4);
    bodyGroup.add(b);
  }

  // Long side unloading grain auger boom
  const auger = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 12), accentMat);
  auger.rotation.z = Math.PI * 0.44;
  auger.rotation.y = -0.32;
  auger.position.set(-2.5, 3.45, -0.8);
  auger.castShadow = true;
  bodyGroup.add(auger);

  // Wide front feeder throat + rotating cutter reel header
  const feeder = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.85, 1.85), darkSteel);
  feeder.position.set(0, 1.45, 2.6);
  feeder.rotation.x = 0.25;
  bodyGroup.add(feeder);

  const headerW = item.workWidth;
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(headerW, 0.65, 0.95), paintMat);
  headerBar.position.set(0, 0.85, 3.7);
  headerBar.castShadow = true;
  bodyGroup.add(headerBar);

  for (const s of [-1, 1] as const) {
    const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 1.25), accentMat);
    sidePlate.position.set(s * (headerW / 2 + 0.05), 1.0, 3.8);
    bodyGroup.add(sidePlate);
  }

  // Spinning reel (mapped to ptoStub so it rotates continuously while harvesting!)
  const reelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, headerW - 0.16, 8), darkSteel);
  reelMesh.rotation.z = Math.PI / 2;
  reelMesh.position.set(0, 1.22, 3.92);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(headerW - 0.2, 0.06, 0.08), chromeMat);
    bar.position.set(0, Math.sin(a) * 0.42, Math.cos(a) * 0.42);
    reelMesh.add(bar);
  }
  bodyGroup.add(reelMesh);

  // Rear radiator louver grille, exhaust stack, ladders & safety bumper stripe
  const radGrille = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 1.05, 0.08),
    darkSteel,
  );
  radGrille.position.set(0, 2.38, -2.76);
  bodyGroup.add(radGrille);
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.1), chromeMat);
    slat.position.set(0, 2.0 + i * 0.15, -2.78);
    bodyGroup.add(slat);
  }
  const safetyBar = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.16, 0.12), accentMat);
  safetyBar.position.set(0, 1.48, -2.76);
  bodyGroup.add(safetyBar);
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.25, 10), darkSteel);
  exhaustPipe.position.set(0.95, 3.85, -1.9);
  bodyGroup.add(exhaustPipe);
  for (const s of [-1, 1] as const) {
    const stepRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.08), darkSteel);
    stepRail.position.set(s * 1.38, 2.1, -2.65);
    bodyGroup.add(stepRail);
  }

  // Huge front drive wheels & smaller steering rear wheels
  const frontWheelLeft = buildAlloyWheel(0.95, 0.62, rubberMat, rimMat, chromeMat, item.accentHex);
  frontWheelLeft.position.set(-1.62, 0.95, 1.2);
  const frontKnuckleLeft = new THREE.Group();
  frontKnuckleLeft.add(frontWheelLeft);
  root.add(frontKnuckleLeft);

  const frontWheelRight = buildAlloyWheel(0.95, 0.62, rubberMat, rimMat, chromeMat, item.accentHex);
  frontWheelRight.position.set(1.62, 0.95, 1.2);
  const frontKnuckleRight = new THREE.Group();
  frontKnuckleRight.add(frontWheelRight);
  root.add(frontKnuckleRight);

  const rearWheelLeft = buildAlloyWheel(0.62, 0.4, rubberMat, rimMat, chromeMat, item.accentHex);
  rearWheelLeft.position.set(-1.38, 0.62, -2.0);
  root.add(rearWheelLeft);

  const rearWheelRight = buildAlloyWheel(0.62, 0.4, rubberMat, rimMat, chromeMat, item.accentHex);
  rearWheelRight.position.set(1.38, 0.62, -2.0);
  root.add(rearWheelRight);

  const { headlightMeshes, headlightSpots } = makeHeadlightSpots(bodyGroup, 3.85, 2.75, 0.72);
  const tailLightMeshes = makeTailLights(bodyGroup, 1.65, -2.78, 1.05);

  const exhaustTipWorld = new THREE.Object3D();
  exhaustTipWorld.position.set(0.95, 4.15, -1.9);
  bodyGroup.add(exhaustTipWorld);

  const contactShadow = makeContactShadow(headerW + 0.4, 7.6);
  root.add(contactShadow);
  const dummyGroup = new THREE.Group();

  return {
    root,
    bodyGroup,
    rearWheelLeft,
    rearWheelRight,
    frontKnuckleLeft,
    frontKnuckleRight,
    frontWheelLeft,
    frontWheelRight,
    steeringWheel: dummyGroup,
    hitchArmLeft: dummyGroup,
    hitchArmRight: dummyGroup,
    ptoStub: reelMesh,
    exhaustTipWorld,
    headlightMeshes,
    headlightSpots,
    tailLightMeshes,
    contactShadow,
    setDirtLevel: (level: number) => {
      rubberMat.color.lerpColors(new THREE.Color(0x121315), new THREE.Color(0x4b3d2d), level * 0.5);
    },
    setMetallicIntensity: (intensity: number) => {
      paintMat.envMapIntensity = intensity * 0.72;
      rimMat.envMapIntensity = intensity * 1.05;
    },
    dispose: () => disposeObjectTree(root),
  };
}

function makeTruck(item: VehicleCatalogItem): TractorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const cabPaint = new THREE.MeshPhysicalMaterial({
    color: item.primaryHex,
    metalness: 0.6,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });
  const cargoPaint = new THREE.MeshPhysicalMaterial({
    color: item.accentHex,
    metalness: 0.35,
    roughness: 0.42,
    clearcoat: 0.5,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1c1d21,
    metalness: 0.75,
    roughness: 0.44,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101824,
    metalness: 0.9,
    roughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: item.rimHex,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    metalness: 0.96,
    roughness: 0.08,
  });
  const rubberMat = new THREE.MeshPhysicalMaterial({
    color: 0x121315,
    metalness: 0.04,
    roughness: 0.52,
  });

  const isContainer = item.variant === 'truck-container';
  const isBedford = item.variant === 'truck-bedford';
  const isFlatbed = item.variant === 'truck-flatbed';

  const frameLen = isContainer ? 9.2 : 7.4;
  const wheelR = 0.54;
  const width = 2.42;

  // Heavy twin steel frame rails
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.34, frameLen), chassisMat);
  frame.position.set(0, wheelR + 0.25, -0.5);
  frame.castShadow = true;
  bodyGroup.add(frame);

  // Forward cab
  const cabZ = frameLen / 2 - 1.35;
  const cabH = isContainer ? 2.45 : 1.95;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, cabH, 2.25), cabPaint);
  cab.position.set(0, wheelR + 0.45 + cabH * 0.5, cabZ);
  cab.castShadow = true;
  bodyGroup.add(cab);

  // Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.78, 0.08), glassMat);
  windshield.position.set(0, wheelR + 0.45 + cabH * 0.68, cabZ + 1.13);
  bodyGroup.add(windshield);

  // Chrome grille + bumper
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.7, 0.66, 0.08), chromeMat);
  grille.position.set(0, wheelR + 0.95, cabZ + 1.13);
  bodyGroup.add(grille);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.34, 0.26), chromeMat);
  bumper.position.set(0, wheelR + 0.36, cabZ + 1.2);
  bodyGroup.add(bumper);

  // Pakistani Bedford Truck-Art decorative crown!
  if (isBedford) {
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.02, 0.75, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.4 }),
    );
    crown.position.set(0, wheelR + 0.45 + cabH + 0.36, cabZ + 0.75);
    bodyGroup.add(crown);
    const goldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.06, 0.16, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.22 }),
    );
    goldTrim.position.set(0, wheelR + 0.45 + cabH + 0.75, cabZ + 0.75);
    bodyGroup.add(goldTrim);
  }

  // Rear Cargo Body / Shipping Container (matches Volvo teal container in user photo!)
  const cargoLen = isContainer ? 6.6 : 4.9;
  const cargoZ = cabZ - 1.25 - cargoLen / 2;
  if (isContainer) {
    const container = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 2.75, cargoLen), cargoPaint);
    container.position.set(0, wheelR + 0.45 + 1.4, cargoZ);
    container.castShadow = true;
    container.receiveShadow = true;
    bodyGroup.add(container);

    // Roof ribbing
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.96, 0.08, cargoLen * 0.96),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.55 }),
    );
    roofCap.position.set(0, wheelR + 0.45 + 2.8, cargoZ);
    bodyGroup.add(roofCap);

    // Rear locking steel bars + vertical corrugated ribs + door seam + hazard bumper
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.68, 0.06), chassisMat);
    doorSeam.position.set(0, wheelR + 0.45 + 1.4, cargoZ - cargoLen / 2 - 0.02);
    bodyGroup.add(doorSeam);
    for (const bx of [-0.58, -0.22, 0.22, 0.58]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.48, 6), chromeMat);
      bar.position.set(bx, wheelR + 0.45 + 1.4, cargoZ - cargoLen / 2 - 0.05);
      bodyGroup.add(bar);
    }
    for (const rx of [-0.95, -0.75, -0.4, 0.4, 0.75, 0.95]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.52, 0.04), cargoPaint);
      rib.position.set(rx, wheelR + 0.45 + 1.4, cargoZ - cargoLen / 2 - 0.015);
      bodyGroup.add(rib);
    }
    const rearHazard = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.22, 0.14), chromeMat);
    rearHazard.position.set(0, wheelR + 0.16, cargoZ - cargoLen / 2 - 0.08);
    bodyGroup.add(rearHazard);
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 0.16),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xdc2626 : 0xf8fafc }),
      );
      stripe.position.set(i * 0.3, wheelR + 0.16, cargoZ - cargoLen / 2 - 0.09);
      bodyGroup.add(stripe);
    }
  } else if (isFlatbed) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.0, 0.22, cargoLen),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
    );
    deck.position.set(0, wheelR + 0.52, cargoZ);
    deck.castShadow = true;
    bodyGroup.add(deck);

    for (const s of [-1, 1] as const) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, cargoLen), cargoPaint);
      rail.position.set(s * (width * 0.48), wheelR + 0.9, cargoZ);
      bodyGroup.add(rail);
    }
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(width * 1.0, 1.85, cargoLen), cargoPaint);
    box.position.set(0, wheelR + 0.48 + 0.95, cargoZ);
    box.castShadow = true;
    bodyGroup.add(box);
    if (isBedford) {
      for (const bandY of [1.45, 2.05, 2.55]) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(width * 1.04, 0.12, cargoLen + 0.04),
          new THREE.MeshStandardMaterial({ color: bandY === 2.05 ? 0xfacc15 : 0xe11d48 }),
        );
        stripe.position.set(0, bandY, cargoZ);
        bodyGroup.add(stripe);
      }
    }
  }

  // Wheels (steering front + heavy rear drive axle)
  const fZ = cabZ - 0.15;
  const rZ = cargoZ - cargoLen * 0.28;
  const halfX = width * 0.47;

  const frontKnuckleLeft = new THREE.Group();
  frontKnuckleLeft.position.set(-halfX, wheelR, fZ);
  const frontWheelLeft = buildAlloyWheel(wheelR, 0.34, rubberMat, rimMat, chromeMat, item.accentHex);
  frontKnuckleLeft.add(frontWheelLeft);
  root.add(frontKnuckleLeft);

  const frontKnuckleRight = new THREE.Group();
  frontKnuckleRight.position.set(halfX, wheelR, fZ);
  const frontWheelRight = buildAlloyWheel(wheelR, 0.34, rubberMat, rimMat, chromeMat, item.accentHex);
  frontKnuckleRight.add(frontWheelRight);
  root.add(frontKnuckleRight);

  const rearWheelLeft = buildAlloyWheel(wheelR, 0.48, rubberMat, rimMat, chromeMat, item.accentHex);
  rearWheelLeft.position.set(-halfX, wheelR, rZ);
  root.add(rearWheelLeft);

  const rearWheelRight = buildAlloyWheel(wheelR, 0.48, rubberMat, rimMat, chromeMat, item.accentHex);
  rearWheelRight.position.set(halfX, wheelR, rZ);
  root.add(rearWheelRight);

  // Tandem middle axle on heavy container truck
  if (isContainer) {
    const midL = buildAlloyWheel(wheelR, 0.44, rubberMat, rimMat, chromeMat, item.accentHex);
    midL.position.set(-halfX, wheelR, rZ + 1.25);
    root.add(midL);
    const midR = buildAlloyWheel(wheelR, 0.44, rubberMat, rimMat, chromeMat, item.accentHex);
    midR.position.set(halfX, wheelR, rZ + 1.25);
    root.add(midR);
  }

  const { headlightMeshes, headlightSpots } = makeHeadlightSpots(bodyGroup, wheelR + 0.72, cabZ + 1.15, width * 0.36);
  const tailLightMeshes = makeTailLights(bodyGroup, wheelR + 0.42, cargoZ - cargoLen / 2 - 0.04, width * 0.38);

  const exhaustTipWorld = new THREE.Object3D();
  exhaustTipWorld.position.set(width * 0.46, wheelR + 2.65, cabZ - 1.12);
  bodyGroup.add(exhaustTipWorld);

  const contactShadow = makeContactShadow(width + 0.65, frameLen + 0.8);
  root.add(contactShadow);
  const dummyGroup = new THREE.Group();
  const dummyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), chassisMat);
  dummyMesh.visible = false;

  return {
    root,
    bodyGroup,
    rearWheelLeft,
    rearWheelRight,
    frontKnuckleLeft,
    frontKnuckleRight,
    frontWheelLeft,
    frontWheelRight,
    steeringWheel: dummyGroup,
    hitchArmLeft: dummyGroup,
    hitchArmRight: dummyGroup,
    ptoStub: dummyMesh,
    exhaustTipWorld,
    headlightMeshes,
    headlightSpots,
    tailLightMeshes,
    contactShadow,
    setDirtLevel: (level: number) => {
      rubberMat.color.lerpColors(new THREE.Color(0x121315), new THREE.Color(0x4b3d2d), level * 0.5);
    },
    setMetallicIntensity: (intensity: number) => {
      cabPaint.envMapIntensity = intensity * 0.78;
      rimMat.envMapIntensity = intensity * 1.05;
      chromeMat.envMapIntensity = intensity * 1.12;
    },
    dispose: () => disposeObjectTree(root),
  };
}

export function buildVehicleBySpec(
  item: VehicleCatalogItem,
  textures: TextureBundle,
): TractorRig {
  if (item.category === 'tractors') {
    return buildNewHollandTractor(textures, {
      primaryHex: item.primaryHex,
      rimHex: item.rimHex,
      accentHex: item.accentHex,
      isDefaultNh: item.variant === 'tractor-nh',
    });
  }
  if (item.category === 'cars') return makeCarOrPickup(item);
  if (item.category === 'harvesters') return makeCombineHarvester(item);
  return makeTruck(item);
}

export function buildTrailerBySpec(
  item: TrailerCatalogItem,
  textures: TextureBundle,
): SeedDrillRig {
  if (item.variant === 'seed-drill') {
    return buildAlQasimSeedDrill(textures);
  }

  const root = new THREE.Group();
  const frameGroup = new THREE.Group();
  root.add(frameGroup);

  const mainMat = new THREE.MeshPhysicalMaterial({
    color: item.primaryHex,
    metalness: item.variant === 'water-tanker' ? 0.88 : 0.48,
    roughness: item.variant === 'water-tanker' ? 0.18 : 0.34,
    clearcoat: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: item.accentHex,
    metalness: 0.5,
    roughness: 0.38,
  });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.75, roughness: 0.42 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, metalness: 0.96, roughness: 0.08 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.55 });

  // Drawbar tongue connecting toward tractor
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.85), darkSteel);
  tongue.position.set(0, 0.58, 0.9);
  frameGroup.add(tongue);

  let bladeDrum = new THREE.Group();
  const ptoShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), darkSteel);
  ptoShaft.rotation.x = Math.PI / 2;
  ptoShaft.position.set(0, 0.65, 1.2);
  ptoShaft.visible = item.variant === 'disk-plough';
  frameGroup.add(ptoShaft);

  let wheelZ = -1.1;
  let wheelR = 0.44;
  let trackX = 1.15;

  if (item.variant === 'wheat-trolley') {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.15, 3.65), mainMat);
    bed.position.set(0, 1.25, -1.25);
    bed.castShadow = true;
    frameGroup.add(bed);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.18, 3.74), accentMat);
    rim.position.set(0, 1.85, -1.25);
    frameGroup.add(rim);
    const wheatMound = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.35, 3.45),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.92 }),
    );
    wheatMound.position.set(0, 1.9, -1.25);
    frameGroup.add(wheatMound);
    wheelZ = -1.3;
    wheelR = 0.5;
    trackX = 1.22;
  } else if (item.variant === 'hay-flatbed') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 3.9), mainMat);
    deck.position.set(0, 0.72, -1.4);
    deck.castShadow = true;
    frameGroup.add(deck);
    // Stacked golden hay bales
    for (let row = 0; row < 2; row++) {
      for (const bz of [-0.5, -1.5, -2.5]) {
        const bale = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.56, 0.85), accentMat);
        bale.position.set(0, 1.08 + row * 0.58, bz);
        bale.castShadow = true;
        frameGroup.add(bale);
      }
    }
    wheelZ = -1.45;
    trackX = 1.2;
  } else if (item.variant === 'water-tanker') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 3.4, 24), mainMat);
    tank.rotation.x = Math.PI / 2;
    tank.scale.set(1.12, 1, 0.86);
    tank.position.set(0, 1.48, -1.25);
    tank.castShadow = true;
    frameGroup.add(tank);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 3.55), accentMat);
    band.position.set(0, 0.85, -1.25);
    frameGroup.add(band);
    wheelZ = -1.3;
    wheelR = 0.48;
    trackX = 1.22;
  } else {
    // Disk Plough / Wide Cultivator
    const beam = new THREE.Mesh(new THREE.BoxGeometry(item.workWidth, 0.18, 0.3), mainMat);
    beam.position.set(0, 0.72, -0.4);
    beam.castShadow = true;
    frameGroup.add(beam);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(item.workWidth, 0.16, 0.26), accentMat);
    beam2.position.set(0, 0.72, -1.15);
    frameGroup.add(beam2);

    bladeDrum = new THREE.Group();
    bladeDrum.position.set(0, 0.36, -0.78);
    for (let i = -4; i <= 4; i++) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), chromeMat);
      disc.rotation.z = Math.PI / 2 + 0.28;
      disc.position.x = i * (item.workWidth / 9.2);
      bladeDrum.add(disc);
    }
    frameGroup.add(bladeDrum);
    wheelR = 0.28;
    wheelZ = -0.75;
    trackX = item.workWidth * 0.49;
  }

  const gaugeWheelLeft = buildAlloyWheel(wheelR, 0.28, rubberMat, rimMat, chromeMat, item.accentHex);
  gaugeWheelLeft.position.set(-trackX, wheelR, wheelZ);
  frameGroup.add(gaugeWheelLeft);

  const gaugeWheelRight = buildAlloyWheel(wheelR, 0.28, rubberMat, rimMat, chromeMat, item.accentHex);
  gaugeWheelRight.position.set(trackX, wheelR, wheelZ);
  frameGroup.add(gaugeWheelRight);

  const contactShadow = makeContactShadow(2.8, 4.4);
  root.add(contactShadow);

  const soilEmitLeft = new THREE.Object3D();
  soilEmitLeft.position.set(-1.1, 0.15, -0.9);
  frameGroup.add(soilEmitLeft);
  const soilEmitCenter = new THREE.Object3D();
  soilEmitCenter.position.set(0, 0.15, -0.9);
  frameGroup.add(soilEmitCenter);
  const soilEmitRight = new THREE.Object3D();
  soilEmitRight.position.set(1.1, 0.15, -0.9);
  frameGroup.add(soilEmitRight);

  return {
    root,
    frameGroup,
    bladeDrum,
    ptoShaft,
    gaugeWheelLeft,
    gaugeWheelRight,
    contactShadow,
    soilEmitLeft,
    soilEmitCenter,
    soilEmitRight,
    setDirtLevel: (level: number) => {
      rubberMat.color.lerpColors(new THREE.Color(0x141518), new THREE.Color(0x4b3d2d), level * 0.5);
    },
    dispose: () => disposeObjectTree(root),
  };
}
