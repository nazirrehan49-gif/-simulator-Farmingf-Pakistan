import * as THREE from 'three';
import type { TextureBundle } from './textures';

export interface TractorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  rearWheelLeft: THREE.Group;
  rearWheelRight: THREE.Group;
  frontKnuckleLeft: THREE.Group;
  frontKnuckleRight: THREE.Group;
  frontWheelLeft: THREE.Group;
  frontWheelRight: THREE.Group;
  steeringWheel: THREE.Group;
  hitchArmLeft: THREE.Group;
  hitchArmRight: THREE.Group;
  ptoStub: THREE.Mesh;
  exhaustTipWorld: THREE.Object3D;
  headlightMeshes: THREE.Mesh[];
  headlightSpots: THREE.SpotLight[];
  tailLightMeshes: THREE.Mesh[];
  contactShadow: THREE.Mesh;
  setDirtLevel: (level: number) => void;
  setMetallicIntensity: (intensity: number) => void;
  dispose: () => void;
}

export interface SeedDrillRig {
  root: THREE.Group;
  frameGroup: THREE.Group;
  bladeDrum: THREE.Group;
  ptoShaft: THREE.Mesh;
  gaugeWheelLeft: THREE.Group;
  gaugeWheelRight: THREE.Group;
  contactShadow: THREE.Mesh;
  soilEmitLeft: THREE.Object3D;
  soilEmitCenter: THREE.Object3D;
  soilEmitRight: THREE.Object3D;
  setDirtLevel: (level: number) => void;
  dispose: () => void;
}

function buildRearLugWheel(
  textures: TextureBundle,
  rubberMat: THREE.MeshPhysicalMaterial,
  sidewallMat: THREE.MeshPhysicalMaterial,
  rimMat: THREE.MeshPhysicalMaterial,
  hubMat: THREE.MeshStandardMaterial,
  chromeMat: THREE.MeshStandardMaterial,
  side: -1 | 1,
): THREE.Group {
  const group = new THREE.Group();
  const outerR = 0.78;
  const tireW = 0.50;
  const rimR = 0.43;

  // Heavy carcass profile with rounded shoulder
  const tireProfilePts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.02, -tireW * 0.44),
    new THREE.Vector2(rimR + 0.06, -tireW * 0.52),
    new THREE.Vector2(outerR - 0.07, -tireW * 0.51),
    new THREE.Vector2(outerR - 0.015, -tireW * 0.37),
    new THREE.Vector2(outerR - 0.015, tireW * 0.37),
    new THREE.Vector2(outerR - 0.07, tireW * 0.51),
    new THREE.Vector2(rimR + 0.06, tireW * 0.52),
    new THREE.Vector2(rimR - 0.02, tireW * 0.44),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfilePts, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, rubberMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  group.add(tireMesh);

  // Embossed radial sidewall discs ("GENERAL TYRE • 14.9-28 • HEAVY DUTY • PAKISTAN")
  const swRingGeo = new THREE.RingGeometry(rimR + 0.025, outerR - 0.065, 32);
  const swOuter = new THREE.Mesh(swRingGeo, sidewallMat);
  swOuter.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  swOuter.position.x = side * (tireW * 0.506);
  group.add(swOuter);

  // Deep tread band with normal + roughness maps (dust baked into valleys, semi-gloss rubber lug peaks!)
  const treadBand = new THREE.Mesh(
    new THREE.CylinderGeometry(outerR - 0.008, outerR - 0.008, tireW * 0.82, 32, 1, true),
    new THREE.MeshPhysicalMaterial({
      map: textures.tireTreadMap,
      normalMap: textures.tireNormalMap,
      normalScale: new THREE.Vector2(1.9, 1.9),
      roughnessMap: textures.tireRoughMap,
      roughness: 1.0,
      metalness: 0.05,
      clearcoat: 0.45,
      clearcoatRoughness: 0.35,
      color: 0xffffff,
    }),
  );
  treadBand.rotation.z = Math.PI / 2;
  group.add(treadBand);

  // Massive physical 3D deep chevron agricultural lugs
  const lugGeo = new THREE.BoxGeometry(0.22, 0.085, 0.095);
  const lugCount = 14;
  for (let i = 0; i < lugCount; i++) {
    const aL = (i / lugCount) * Math.PI * 2;
    const lugL = new THREE.Mesh(lugGeo, rubberMat);
    lugL.position.set(
      -0.11,
      Math.cos(aL) * (outerR - 0.002),
      Math.sin(aL) * (outerR - 0.002),
    );
    lugL.rotation.set(aL, 0.44, 0);
    lugL.castShadow = true;
    group.add(lugL);

    const aR = ((i + 0.5) / lugCount) * Math.PI * 2;
    const lugR = new THREE.Mesh(lugGeo, rubberMat);
    lugR.position.set(
      0.11,
      Math.cos(aR) * (outerR - 0.002),
      Math.sin(aR) * (outerR - 0.002),
    );
    lugR.rotation.set(aR, -0.44, 0);
    lugR.castShadow = true;
    group.add(lugR);
  }

  // Deep-dish silver-white stepped heavy steel rim
  const rimPts = [
    new THREE.Vector2(0.11, -0.16 * side),
    new THREE.Vector2(0.30, -0.14 * side),
    new THREE.Vector2(0.34, 0.02 * side),
    new THREE.Vector2(rimR - 0.01, 0.08 * side),
    new THREE.Vector2(rimR + 0.015, 0.19 * side),
    new THREE.Vector2(rimR - 0.02, 0.21 * side),
    new THREE.Vector2(rimR - 0.02, -0.21 * side),
    new THREE.Vector2(rimR + 0.015, -0.19 * side),
  ];
  const rimGeo = new THREE.LatheGeometry(rimPts, 28);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR - 0.04, rimR - 0.04, 0.07, 24),
    rimMat,
  );
  disc.rotation.z = Math.PI / 2;
  disc.position.x = side * 0.045;
  group.add(disc);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.155, 0.18, 14),
    hubMat,
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = side * 0.13;
  group.add(hub);

  const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.06, 6);
  boltGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, hubMat);
    bolt.position.set(side * 0.1, Math.cos(a) * 0.23, Math.sin(a) * 0.23);
    group.add(bolt);
  }

  // Gleaming chrome outer rim bead lip ring
  const beadRing = new THREE.Mesh(
    new THREE.TorusGeometry(rimR + 0.008, 0.018, 8, 32),
    chromeMat,
  );
  beadRing.rotation.y = Math.PI / 2;
  beadRing.position.x = side * 0.195;
  group.add(beadRing);

  // Rim perimeter ballast bolts
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bb = new THREE.Mesh(boltGeo, chromeMat);
    bb.position.set(side * 0.125, Math.cos(a) * 0.36, Math.sin(a) * 0.36);
    group.add(bb);
  }

  return group;
}

function buildFrontRibbedWheel(
  rubberMat: THREE.MeshPhysicalMaterial,
  sidewallMat: THREE.MeshPhysicalMaterial,
  rimMat: THREE.MeshPhysicalMaterial,
  hubMat: THREE.MeshStandardMaterial,
  chromeMat: THREE.MeshStandardMaterial,
  side: -1 | 1,
): THREE.Group {
  const group = new THREE.Group();
  const outerR = 0.46;
  const tireW = 0.30; // beefier NH 850 wide front steering tire
  const rimR = 0.255;

  const pts = [
    new THREE.Vector2(rimR - 0.01, -tireW * 0.45),
    new THREE.Vector2(rimR + 0.055, -tireW * 0.54),
    new THREE.Vector2(outerR - 0.04, -tireW * 0.50),
    new THREE.Vector2(outerR, -tireW * 0.22),
    new THREE.Vector2(outerR, tireW * 0.22),
    new THREE.Vector2(outerR - 0.04, tireW * 0.50),
    new THREE.Vector2(rimR + 0.055, tireW * 0.54),
    new THREE.Vector2(rimR - 0.01, tireW * 0.45),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(geo, rubberMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  group.add(tire);

  const swOuter = new THREE.Mesh(
    new THREE.RingGeometry(rimR + 0.01, outerR - 0.03, 24),
    sidewallMat,
  );
  swOuter.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  swOuter.position.x = side * (tireW * 0.54);
  group.add(swOuter);

  // Triple raised heavy guiding ribs (iconic NH front tire!)
  for (const rx of [-0.072, 0, 0.072]) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(outerR - 0.004, 0.022, 7, 26),
      rubberMat,
    );
    rib.rotation.y = Math.PI / 2;
    rib.position.x = rx;
    group.add(rib);
  }

  // Deep-dish cream-white heavy steel rim matching NH 850 photo
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR, 0.23, 24),
    rimMat,
  );
  rim.rotation.z = Math.PI / 2;
  rim.castShadow = true;
  group.add(rim);

  // High-gloss metallic chrome outer rim bead lip
  const fBeadRing = new THREE.Mesh(
    new THREE.TorusGeometry(rimR + 0.004, 0.013, 8, 28),
    chromeMat,
  );
  fBeadRing.rotation.y = Math.PI / 2;
  fBeadRing.position.x = side * 0.115;
  group.add(fBeadRing);

  // Iconic metallic terracotta-orange front wheel center hub cap & 6 chrome lug bolts!
  const orangeHubMat = new THREE.MeshPhysicalMaterial({
    color: 0xd04016,
    metalness: 0.78,
    roughness: 0.20,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.65,
  });
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.115, 0.26, 14),
    orangeHubMat,
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = side * 0.04;
  group.add(hub);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.07, 0.095, 10),
    orangeHubMat,
  );
  cap.rotation.z = Math.PI / 2;
  cap.position.x = side * 0.145;
  group.add(cap);

  const fBoltGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.045, 6);
  fBoltGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(fBoltGeo, chromeMat);
    b.position.set(side * 0.125, Math.cos(a) * 0.155, Math.sin(a) * 0.155);
    group.add(b);
  }

  return group;
}

/**
 * Builds the next-gen heavy-duty Pakistani Al-Ghazi / New Holland 480 tractor with
 * tangent-space normal maps, roughness breakup, exposed diesel engine plumbing,
 * embossed molded rubber/plastic tires, instrument gauge cluster, and live dirt buildup.
 */
export interface TractorLivery {
  primaryHex: number;
  rimHex: number;
  accentHex?: number;
  isDefaultNh?: boolean;
}

export function buildNewHollandTractor(
  textures: TextureBundle,
  livery?: TractorLivery,
): TractorRig {
  const root = new THREE.Group();
  root.scale.setScalar(1.18); // Big heavy 85HP Pakistani New Holland NH 850 stance!
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryHex = livery?.primaryHex ?? 0xdc440c;
  const rimHex = livery?.rimHex ?? 0xe6e8ed;
  const isDefaultNh = livery?.isDefaultNh ?? true;

  // Deep metallic automotive clearcoat terracotta-orange sheet metal body!
  const orangeMetal = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    metalness: 0.56,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });

  const hoodSideMat = isDefaultNh
    ? new THREE.MeshPhysicalMaterial({
        map: textures.hoodSideMap,
        normalMap: textures.hoodNormalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: textures.hoodRoughMap,
        color: 0xf8f2ee,
        metalness: 0.52,
        roughness: 0.34,
        clearcoat: 0.96,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.25,
      })
    : new THREE.MeshPhysicalMaterial({
        color: primaryHex,
        normalMap: textures.hoodNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        metalness: 0.58,
        roughness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.25,
      });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: textures.grilleMap,
    color: 0xffffff,
    metalness: 0.78,
    roughness: 0.28,
    envMapIntensity: 1.4,
  });

  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e1d20,
    metalness: 0.78,
    roughness: 0.48,
    normalMap: textures.castIronNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    envMapIntensity: 1.25,
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0x242224,
    metalness: 0.76,
    roughness: 0.36,
    envMapIntensity: 1.35,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    metalness: 0.98,
    roughness: 0.07,
    envMapIntensity: 1.85,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc27a46,
    metalness: 0.92,
    roughness: 0.22,
  });

  // High-gloss metallic alloy / pearl-chrome steel wheel rims!
  const rimWhiteMat = new THREE.MeshPhysicalMaterial({
    color: rimHex,
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: 0.88,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.75,
  });

  // Heavy molded rubber/plastic agricultural tires (rich deep black with subtle semi-gloss lug sheen)
  const rubberMat = new THREE.MeshPhysicalMaterial({
    color: 0x101113,
    metalness: 0.04,
    roughness: 0.44,
    clearcoat: 0.30,
    clearcoatRoughness: 0.40,
  });

  const sidewallMat = new THREE.MeshPhysicalMaterial({
    map: textures.tireSidewallMap,
    normalMap: textures.tireSidewallNormal,
    normalScale: new THREE.Vector2(1.85, 1.85),
    color: 0x9fa1a6,
    metalness: 0.03,
    roughness: 0.50,
    clearcoat: 0.22,
    clearcoatRoughness: 0.44,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    map: textures.canopyTopMap,
    normalMap: textures.canopyNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.08,
    clearcoat: 0.45,
  });
  const canopyUnderMat = new THREE.MeshStandardMaterial({
    color: 0xc2b08e,
    normalMap: textures.canopyNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.76,
    metalness: 0.05,
  });

  const seatBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x35538a,
    roughness: 0.38,
    metalness: 0.06,
    clearcoat: 0.42,
  });

  const badgeGreenMat = new THREE.MeshStandardMaterial({
    color: 0x1a7840,
    metalness: 0.45,
    roughness: 0.3,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe0aa2c,
    metalness: 0.9,
    roughness: 0.22,
  });

  // --- 1. Heavy Cast-Iron Undercarriage, Engine Block & Mechanical Plumbing ---
  const chassisMain = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 2.48), castIronMat);
  chassisMain.position.set(0, 0.90, 0.40);
  chassisMain.castShadow = true;
  chassisMain.receiveShadow = true;
  bodyGroup.add(chassisMain);

  const diffHousing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.60, 0.80), castIronMat);
  diffHousing.position.set(0, 0.80, -0.80);
  diffHousing.castShadow = true;
  bodyGroup.add(diffHousing);

  const rearAxleTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.155, 2.02, 18),
    castIronMat,
  );
  rearAxleTube.rotation.z = Math.PI / 2;
  rearAxleTube.position.set(0, 0.78, -0.80);
  rearAxleTube.castShadow = true;
  bodyGroup.add(rearAxleTube);

  // Heavy articulated front axle beam + center pivot pin + steering tie-rod
  const frontAxleBeam = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.145, 0.16), castIronMat);
  frontAxleBeam.position.set(0, 0.52, 1.46);
  frontAxleBeam.castShadow = true;
  bodyGroup.add(frontAxleBeam);

  const tieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.56, 8), castIronMat);
  tieRod.rotation.z = Math.PI / 2;
  tieRod.position.set(0, 0.44, 1.32);
  bodyGroup.add(tieRod);

  // Diesel engine bay details: 3 injectors, copper fuel rail, oil filter, alternator, fan belt, starter
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.98), castIronMat);
  valveCover.position.set(0, 1.22, 0.66);
  bodyGroup.add(valveCover);

  const fuelRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8), copperMat);
  fuelRail.rotation.x = Math.PI / 2;
  fuelRail.position.set(-0.37, 1.12, 0.65);
  bodyGroup.add(fuelRail);

  for (const iz of [0.38, 0.64, 0.90]) {
    const injector = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 8), chromeMat);
    injector.position.set(-0.36, 1.16, iz);
    injector.rotation.z = 0.35;
    bodyGroup.add(injector);
  }

  const oilFilter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.20, 14),
    new THREE.MeshStandardMaterial({ color: 0xe4e6e8, roughness: 0.38, metalness: 0.4 }),
  );
  oilFilter.position.set(-0.40, 0.86, 0.60);
  oilFilter.rotation.z = 0.24;
  bodyGroup.add(oilFilter);

  const alternator = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.16, 14), chromeMat);
  alternator.rotation.x = Math.PI / 2;
  alternator.position.set(0.39, 1.00, 1.04);
  bodyGroup.add(alternator);

  const starterMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.36, 10), castIronMat);
  starterMotor.rotation.x = Math.PI / 2;
  starterMotor.position.set(-0.41, 0.78, 0.18);
  bodyGroup.add(starterMotor);

  // Massive 6-plate stacked terracotta-orange NH 850 front suitcase ballast weights!
  for (let wi = 0; wi < 6; wi++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.36), orangeMetal);
    plate.position.set(-0.39 + wi * 0.156, 0.66, 1.88);
    plate.castShadow = true;
    plate.receiveShadow = true;
    bodyGroup.add(plate);
  }
  const weightBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.28), castIronMat);
  weightBar.position.set(0, 0.64, 1.82);
  weightBar.castShadow = true;
  bodyGroup.add(weightBar);
  const weightRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.04, 8), chromeMat);
  weightRod.rotation.z = Math.PI / 2;
  weightRod.position.set(0, 0.72, 1.98);
  bodyGroup.add(weightRod);

  // Heavy chrome-trimmed steel front bumper brush guard rail
  const guardTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.06), chromeMat);
  guardTop.position.set(0, 0.92, 2.04);
  bodyGroup.add(guardTop);
  for (const gx of [-0.46, 0.46]) {
    const guardPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), castIronMat);
    guardPost.position.set(gx, 0.78, 2.00);
    bodyGroup.add(guardPost);
  }

  // --- 2. Heavy Riveted Terracotta-Orange Sheet Metal Hood ---
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.17, 1.76), orangeMetal);
  hoodTop.position.set(0, 1.62, 0.74);
  hoodTop.castShadow = true;
  hoodTop.receiveShadow = true;
  bodyGroup.add(hoodTop);

  // Brass radiator filler cap & fuel cap on top of hood
  const radCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 12), goldMat);
  radCap.position.set(0, 1.72, 1.38);
  bodyGroup.add(radCap);
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 12), castIronMat);
  fuelCap.position.set(0, 1.71, 0.18);
  bodyGroup.add(fuelCap);

  const sidePanelGeo = new THREE.BoxGeometry(0.045, 0.45, 1.72);
  const sidePanelR = new THREE.Mesh(sidePanelGeo, hoodSideMat);
  sidePanelR.position.set(0.42, 1.38, 0.74);
  sidePanelR.castShadow = true;
  bodyGroup.add(sidePanelR);

  const sidePanelL = new THREE.Mesh(sidePanelGeo, hoodSideMat);
  sidePanelL.position.set(-0.42, 1.38, 0.74);
  sidePanelL.rotation.y = Math.PI;
  sidePanelL.castShadow = true;
  bodyGroup.add(sidePanelL);

  const noseCowl = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.90, 0.34), castIronMat);
  noseCowl.position.set(0, 1.22, 1.60);
  noseCowl.castShadow = true;
  bodyGroup.add(noseCowl);

  // Dark charcoal upper hood brow trim matching NH 850 photo
  const darkBrow = new THREE.Mesh(new THREE.BoxGeometry(0.885, 0.15, 0.38), castIronMat);
  darkBrow.position.set(0, 1.60, 1.62);
  darkBrow.castShadow = true;
  bodyGroup.add(darkBrow);

  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.54), grilleMat);
  grille.position.set(0, 1.12, 1.775);
  bodyGroup.add(grille);

  // Green & gold diamond Al-Ghazi nose crest emblem
  const emblemBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.032), badgeGreenMat);
  emblemBack.position.set(-0.26, 1.30, 1.775);
  emblemBack.rotation.z = Math.PI / 4;
  bodyGroup.add(emblemBack);
  const emblemCenter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.038), goldMat);
  emblemCenter.position.set(-0.26, 1.30, 1.78);
  emblemCenter.rotation.z = Math.PI / 4;
  bodyGroup.add(emblemCenter);

  // --- 3. Deeply Recessed Twin Halogen Headlights inside Dark NH 850 Fascia + Side Outriggers ---
  const headlightMeshes: THREE.Mesh[] = [];
  const headlightSpots: THREE.SpotLight[] = [];

  const upperBezel = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.20, 0.08), chromeMat);
  upperBezel.position.set(0, 1.50, 1.755);
  bodyGroup.add(upperBezel);

  const innerMask = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.17, 0.06), castIronMat);
  innerMask.position.set(0, 1.50, 1.77);
  bodyGroup.add(innerMask);

  for (const sx of [-0.21, 0.21]) {
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffdf8c,
      emissiveIntensity: 1.9,
      roughness: 0.08,
      metalness: 0.1,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.125, 0.045), lensMat);
    lens.position.set(sx, 1.50, 1.792);
    bodyGroup.add(lens);
    headlightMeshes.push(lens);
  }

  for (const sx of [-0.58, 0.58]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8), castIronMat);
    stalk.rotation.z = Math.PI / 2;
    stalk.position.set(sx * 0.84, 1.25, 1.32);
    bodyGroup.add(stalk);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.16, 16), orangeMetal);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 1.25, 1.32);
    pod.castShadow = true;
    bodyGroup.add(pod);

    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe6a0,
      emissiveIntensity: 1.5,
      roughness: 0.08,
    });
    const podLens = new THREE.Mesh(new THREE.CircleGeometry(0.072, 14), lensMat);
    podLens.position.set(sx, 1.25, 1.402);
    bodyGroup.add(podLens);
    headlightMeshes.push(podLens);
  }

  const spotL = new THREE.SpotLight(0xffe7aa, 7.6, 30, Math.PI / 5, 0.55, 1.5);
  spotL.position.set(0, 1.52, 1.84);
  spotL.target.position.set(0, 0.2, 13.5);
  bodyGroup.add(spotL);
  bodyGroup.add(spotL.target);
  headlightSpots.push(spotL);

  // --- 4. Heavy Thick Black Vertical Exhaust Pipe (Fat NH 850 Barrel Muffler) & Air Intake Stack ---
  const exhaustBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.42, 14), exhaustMat);
  exhaustBase.position.set(-0.28, 1.84, 0.82);
  exhaustBase.castShadow = true;
  bodyGroup.add(exhaustBase);

  const exhaustMuffler = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.095, 0.62, 16), exhaustMat);
  exhaustMuffler.position.set(-0.28, 2.26, 0.82);
  exhaustMuffler.castShadow = true;
  bodyGroup.add(exhaustMuffler);

  // Chrome perforated muffler heat shield sleeve
  const heatShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.122, 0.122, 0.42, 12, 1, true, 0, Math.PI * 1.2),
    chromeMat,
  );
  heatShield.position.set(-0.28, 2.26, 0.82);
  heatShield.rotation.y = -0.6;
  bodyGroup.add(heatShield);

  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, 2.55, 0.82),
    new THREE.Vector3(-0.28, 2.94, 0.82),
    new THREE.Vector3(-0.28, 3.08, 0.90),
    new THREE.Vector3(-0.28, 3.16, 1.04),
  ]);
  const exhaustPipe = new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 12, 0.052, 10, false), exhaustMat);
  exhaustPipe.castShadow = true;
  bodyGroup.add(exhaustPipe);

  const exhaustTipWorld = new THREE.Object3D();
  exhaustTipWorld.position.set(-0.28, 3.18, 1.06);
  bodyGroup.add(exhaustTipWorld);

  const intakeStack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.064, 0.94, 14), orangeMetal);
  intakeStack.position.set(0.26, 2.12, 1.50);
  intakeStack.castShadow = true;
  bodyGroup.add(intakeStack);

  const preCleanerBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.15, 18), exhaustMat);
  preCleanerBowl.position.set(0.26, 2.60, 1.50);
  preCleanerBowl.castShadow = true;
  bodyGroup.add(preCleanerBowl);
  const preCleanerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.055, 18), castIronMat);
  preCleanerCap.position.set(0.26, 2.70, 1.50);
  bodyGroup.add(preCleanerCap);

  // --- 5. Wide Heavy Flat-Top Fenders with Grab Handles, Step Plates & Warning Reflectors ---
  const tailLightMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const fenderTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.10, 1.32), orangeMetal);
    fenderTop.position.set(side * 0.84, 1.66, -0.80);
    fenderTop.castShadow = true;
    fenderTop.receiveShadow = true;
    bodyGroup.add(fenderTop);

    // Chrome passenger grab handle mounted on top of fender
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.56), chromeMat);
    handleBar.position.set(side * 0.68, 1.74, -0.78);
    bodyGroup.add(handleBar);

    const fenderFront = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.60, 0.085), orangeMetal);
    fenderFront.position.set(side * 0.84, 1.42, -0.18);
    fenderFront.rotation.x = 0.28;
    fenderFront.castShadow = true;
    bodyGroup.add(fenderFront);

    const fenderRear = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.45, 0.085), orangeMetal);
    fenderRear.position.set(side * 0.84, 1.47, -1.42);
    fenderRear.rotation.x = -0.35;
    fenderRear.castShadow = true;
    bodyGroup.add(fenderRear);

    const fenderInner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.18), orangeMetal);
    fenderInner.position.set(side * 0.60, 1.38, -0.80);
    bodyGroup.add(fenderInner);

    // Steel footplate, boarding step ladder & chrome side grab rail
    const footPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.70), castIronMat);
    footPlate.position.set(side * 0.58, 0.76, -0.02);
    bodyGroup.add(footPlate);
    const stepRung = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.24), chromeMat);
    stepRung.position.set(side * 0.72, 0.52, -0.02);
    bodyGroup.add(stepRung);

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xcc2218,
      emissive: 0xb0140a,
      emissiveIntensity: 0.8,
      roughness: 0.18,
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.055), tailMat);
    tail.position.set(side * 0.84, 1.60, -1.48);
    bodyGroup.add(tail);
    tailLightMeshes.push(tail);

    // Rolled outer steel fender lip trim
    const outerLip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 1.32), orangeMetal);
    outerLip.position.set(side * 1.11, 1.63, -0.80);
    bodyGroup.add(outerLip);

    // Amber turn-signal indicator lamp beside tail lamp
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.1,
    });
    const turnLamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.05), amberMat);
    turnLamp.position.set(side * 0.99, 1.60, -1.48);
    bodyGroup.add(turnLamp);

    // Heavy black molded rubber rear mudflap hanging from lower rear fender
    const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.025), rubberMat);
    mudflap.position.set(side * 0.84, 1.10, -1.52);
    mudflap.rotation.x = -0.14;
    mudflap.castShadow = true;
    bodyGroup.add(mudflap);

    const flapClamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.04), chromeMat);
    flapClamp.position.set(side * 0.84, 1.26, -1.51);
    bodyGroup.add(flapClamp);
  }

  // Slow-Moving Vehicle orange-red warning triangle mounted on left rear fender
  const smvBack = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.26, 3),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.15 }),
  );
  smvBack.rotation.x = Math.PI / 2;
  smvBack.rotation.z = Math.PI;
  smvBack.scale.set(1, 0.14, 1);
  smvBack.position.set(-0.74, 1.48, -1.50);
  bodyGroup.add(smvBack);
  const smvInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.105, 0.17, 3),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    }),
  );
  smvInner.rotation.x = Math.PI / 2;
  smvInner.rotation.z = Math.PI;
  smvInner.scale.set(1, 0.14, 1);
  smvInner.position.set(-0.74, 1.48, -1.512);
  bodyGroup.add(smvInner);

  // --- 6. Driver Cockpit: Instrument Gauge Cluster, Steering Wheel, Blue Vinyl Seat ---
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.60, 0.44), orangeMetal);
  dash.position.set(0, 1.36, -0.04);
  dash.castShadow = true;
  bodyGroup.add(dash);

  const gaugePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.24),
    new THREE.MeshStandardMaterial({
      map: textures.dashGaugeMap,
      roughness: 0.25,
      emissive: 0x22160a,
      emissiveIntensity: 0.5,
    }),
  );
  gaugePanel.position.set(0, 1.56, -0.265);
  gaugePanel.rotation.y = Math.PI;
  gaugePanel.rotation.x = 0.28;
  bodyGroup.add(gaugePanel);

  const steeringColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.048, 0.62, 10),
    castIronMat,
  );
  steeringColumn.position.set(0, 1.70, -0.28);
  steeringColumn.rotation.x = 0.72;
  bodyGroup.add(steeringColumn);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.94, -0.49);
  steeringWheel.rotation.x = 0.72;
  steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 8, 22), castIronMat));
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.055, 10), castIronMat);
  swHub.rotation.x = Math.PI / 2;
  steeringWheel.add(swHub);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.022), castIronMat);
    spoke.rotation.z = (i * Math.PI * 2) / 3;
    spoke.position.y = Math.cos((i * Math.PI * 2) / 3) * 0.11;
    spoke.position.x = -Math.sin((i * Math.PI * 2) / 3) * 0.11;
    steeringWheel.add(spoke);
  }
  bodyGroup.add(steeringWheel);

  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.13, 0.48), seatBlueMat);
  seatBase.position.set(0, 1.46, -0.86);
  seatBase.castShadow = true;
  bodyGroup.add(seatBase);

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.13), seatBlueMat);
  seatBack.position.set(0, 1.65, -1.08);
  seatBack.rotation.x = -0.18;
  seatBack.castShadow = true;
  bodyGroup.add(seatBack);

  for (const gx of [-0.15, 0.15]) {
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.60, 8), castIronMat);
    lever.position.set(gx, 1.30, -0.28);
    lever.rotation.x = -0.25;
    bodyGroup.add(lever);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), exhaustMat);
    knob.position.set(gx, 1.59, -0.35);
    bodyGroup.add(knob);
  }

  // --- 7. Arched Cream Canopy ("AL.GHAZI TRACTORS LTD.") on Dual Heavy Posts ---
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.082, 1.30, 0.082), castIronMat);
    post.position.set(side * 0.78, 2.28, -0.86);
    post.castShadow = true;
    bodyGroup.add(post);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.72), castIronMat);
    brace.position.set(side * 0.78, 2.82, -0.54);
    brace.rotation.x = -0.2;
    bodyGroup.add(brace);

    // Heavy bolted steel base gusset plate anchoring canopy post to fender
    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.20), castIronMat);
    gusset.position.set(side * 0.78, 1.71, -0.86);
    bodyGroup.add(gusset);
    for (const bx of [-0.05, 0.05]) {
      for (const bz of [-0.06, 0.06]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.04, 6), chromeMat);
        bolt.position.set(side * 0.78 + bx, 1.745, -0.86 + bz);
        bodyGroup.add(bolt);
      }
    }
  }
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.065, 0.075), castIronMat);
  crossBar.position.set(0, 2.92, -0.86);
  bodyGroup.add(crossBar);

  // Side chrome rear-view mirror on left canopy post
  const mirrorArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), chromeMat);
  mirrorArm.rotation.z = Math.PI / 2;
  mirrorArm.position.set(-0.96, 2.48, -0.82);
  bodyGroup.add(mirrorArm);
  const mirrorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.03), chromeMat);
  mirrorGlass.position.set(-1.12, 2.46, -0.82);
  bodyGroup.add(mirrorGlass);

  // Diagonal rear canopy sway brace connecting lower-left post corner to upper-right corner
  const diagBrace = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.045, 0.045), castIronMat);
  diagBrace.position.set(0, 2.34, -0.86);
  diagBrace.rotation.z = 0.64;
  bodyGroup.add(diagBrace);

  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 3.04, -0.70);
  const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.10, 1.84), [
    canopyUnderMat,
    canopyUnderMat,
    canopyMat,
    canopyUnderMat,
    canopyMat,
    canopyMat,
  ]);
  canopyTop.castShadow = true;
  canopyTop.receiveShadow = true;
  canopyGroup.add(canopyTop);

  const frontEave = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.065, 0.36), canopyMat);
  frontEave.position.set(0, -0.055, 1.05);
  frontEave.rotation.x = 0.28;
  frontEave.castShadow = true;
  canopyGroup.add(frontEave);

  const rearEave = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.065, 0.44), canopyMat);
  rearEave.position.set(0, -0.075, -1.08);
  rearEave.rotation.x = -0.34;
  rearEave.castShadow = true;
  canopyGroup.add(rearEave);

  // Twin rear canopy work flood-lights illuminating the seed drill
  for (const fx of [-0.62, 0.62]) {
    const workHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.09), castIronMat);
    workHousing.position.set(fx, -0.17, -0.96);
    canopyGroup.add(workHousing);
    const workLens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.065),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfde68a,
        emissiveIntensity: 1.25,
        roughness: 0.12,
      }),
    );
    workLens.rotation.y = Math.PI;
    workLens.position.set(fx, -0.17, -1.01);
    canopyGroup.add(workLens);
    headlightMeshes.push(workLens);
  }

  // Rooftop amber rotating agricultural warning beacon
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.07, 14), castIronMat);
  beaconBase.position.set(-0.72, 0.09, -0.74);
  canopyGroup.add(beaconBase);
  const beaconDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.062, 0.11, 14),
    new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.9,
    }),
  );
  beaconDome.position.set(-0.72, 0.175, -0.74);
  canopyGroup.add(beaconDome);

  bodyGroup.add(canopyGroup);

  // --- 8. Rear 3-Point Hydraulic Hitch Linkage, Swinging Drawbar & Spinning PTO Stub ---
  const hitchArmLeft = new THREE.Group();
  hitchArmLeft.position.set(-0.46, 0.66, -1.10);
  const armBarL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.10, 1.02), castIronMat);
  armBarL.position.set(0, 0, -0.48);
  hitchArmLeft.add(armBarL);
  bodyGroup.add(hitchArmLeft);

  const hitchArmRight = new THREE.Group();
  hitchArmRight.position.set(0.46, 0.66, -1.10);
  const armBarR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.10, 1.02), castIronMat);
  armBarR.position.set(0, 0, -0.48);
  hitchArmRight.add(armBarR);
  bodyGroup.add(hitchArmRight);

  const topLink = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.90, 8), chromeMat);
  topLink.rotation.x = Math.PI / 2 - 0.18;
  topLink.position.set(0, 1.08, -1.48);
  bodyGroup.add(topLink);

  // Heavy hex turnbuckle adjustment sleeve on top-link
  const turnbuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.28, 6), castIronMat);
  turnbuckle.rotation.x = Math.PI / 2 - 0.18;
  turnbuckle.position.set(0, 1.08, -1.48);
  bodyGroup.add(turnbuckle);

  // Dual braided curved black hydraulic spool hoses from diff housing to 3-point hitch
  for (const hx of [-0.14, 0.14]) {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx, 1.06, -1.16),
      new THREE.Vector3(hx * 1.6, 0.98, -1.36),
      new THREE.Vector3(hx * 1.4, 0.80, -1.44),
      new THREE.Vector3(hx * 0.9, 0.72, -1.28),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.017, 7, false), rubberMat);
    hose.castShadow = true;
    bodyGroup.add(hose);
  }

  const ptoStub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8), chromeMat);
  ptoStub.rotation.x = Math.PI / 2;
  ptoStub.position.set(0, 0.76, -1.30);
  bodyGroup.add(ptoStub);

  // --- 9. Huge Molded Heavy-Lug Rear Wheels & Articulated Ribbed Front Steering Wheels ---
  const rearWheelLeft = buildRearLugWheel(
    textures,
    rubberMat,
    sidewallMat,
    rimWhiteMat,
    castIronMat,
    chromeMat,
    -1,
  );
  rearWheelLeft.position.set(-1.02, 0.78, -0.80);
  root.add(rearWheelLeft);

  const rearWheelRight = buildRearLugWheel(
    textures,
    rubberMat,
    sidewallMat,
    rimWhiteMat,
    castIronMat,
    chromeMat,
    1,
  );
  rearWheelRight.position.set(1.02, 0.78, -0.80);
  root.add(rearWheelRight);

  const frontKnuckleLeft = new THREE.Group();
  frontKnuckleLeft.position.set(-0.84, 0.46, 1.46);
  const frontWheelLeft = buildFrontRibbedWheel(
    rubberMat,
    sidewallMat,
    rimWhiteMat,
    castIronMat,
    chromeMat,
    -1,
  );
  frontKnuckleLeft.add(frontWheelLeft);
  root.add(frontKnuckleLeft);

  const frontKnuckleRight = new THREE.Group();
  frontKnuckleRight.position.set(0.84, 0.46, 1.46);
  const frontWheelRight = buildFrontRibbedWheel(
    rubberMat,
    sidewallMat,
    rimWhiteMat,
    castIronMat,
    chromeMat,
    1,
  );
  frontKnuckleRight.add(frontWheelRight);
  root.add(frontKnuckleRight);

  // Contact shadow disc
  const shadowGeo = new THREE.PlaneGeometry(3.6, 5.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.03, 0.28);
  root.add(contactShadow);

  const baseTireColor = new THREE.Color(0x101113);
  const dustyTireColor = new THREE.Color(0x4b3624);
  const baseRimColor = new THREE.Color(rimHex);
  const dustyRimColor = new THREE.Color(0xa6937d);

  const setDirtLevel = (level: number) => {
    const t = Math.max(0, Math.min(1, level));
    rubberMat.color.lerpColors(baseTireColor, dustyTireColor, t * 0.52);
    rimWhiteMat.color.lerpColors(baseRimColor, dustyRimColor, t * 0.42);
    orangeMetal.clearcoat = 1.0 - t * 0.28;
  };

  const setMetallicIntensity = (intensity: number) => {
    orangeMetal.envMapIntensity = intensity * 0.7;
    hoodSideMat.envMapIntensity = intensity * 0.72;
    rimWhiteMat.envMapIntensity = intensity * 1.06;
    chromeMat.envMapIntensity = intensity * 1.12;
  };

  return {
    root,
    bodyGroup,
    rearWheelLeft,
    rearWheelRight,
    frontKnuckleLeft,
    frontKnuckleRight,
    frontWheelLeft,
    frontWheelRight,
    steeringWheel,
    hitchArmLeft,
    hitchArmRight,
    ptoStub,
    exhaustTipWorld,
    headlightMeshes,
    headlightSpots,
    tailLightMeshes,
    contactShadow,
    setDirtLevel,
    setMetallicIntensity,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mt) => mt.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}

/**
 * Builds the heavy-duty Al-Qasim Engineering Works bright crimson-red seed drill & blue curved-blade rotavator.
 */
export function buildAlQasimSeedDrill(textures: TextureBundle): SeedDrillRig {
  const root = new THREE.Group();
  const frameGroup = new THREE.Group();
  root.add(frameGroup);

  const redPaint = new THREE.MeshPhysicalMaterial({
    color: 0xcc1812,
    metalness: 0.66,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.55,
    normalMap: textures.drillNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.drillRoughMap,
  });

  const hopperFrontMat = new THREE.MeshPhysicalMaterial({
    map: textures.drillFrontDecal,
    normalMap: textures.drillNormalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.drillRoughMap,
    color: 0xf6eee8,
    metalness: 0.58,
    roughness: 0.36,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.48,
  });

  const blueBladeMat = new THREE.MeshStandardMaterial({
    color: 0x0c8cd4,
    metalness: 0.90,
    roughness: 0.16,
    envMapIntensity: 1.6,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xedf1f6,
    metalness: 0.96,
    roughness: 0.1,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1e,
    metalness: 0.76,
    roughness: 0.44,
    normalMap: textures.castIronNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
  });

  const tireMat = new THREE.MeshPhysicalMaterial({
    color: 0x111214,
    roughness: 0.46,
    metalness: 0.04,
    clearcoat: 0.3,
  });

  const width = 2.95;

  const hopperBox = new THREE.Mesh(new THREE.BoxGeometry(width, 0.76, 0.64), [
    redPaint,
    redPaint,
    redPaint,
    redPaint,
    hopperFrontMat,
    hopperFrontMat,
  ]);
  hopperBox.position.set(0, 1.42, -0.18);
  hopperBox.castShadow = true;
  hopperBox.receiveShadow = true;
  frameGroup.add(hopperBox);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.065, 0.70), redPaint);
  lid.position.set(0, 1.83, -0.18);
  lid.rotation.x = 0.06;
  lid.castShadow = true;
  frameGroup.add(lid);

  // Twin hinged top hopper loading lids with latches & chrome grab handles
  for (const lx of [-width * 0.24, width * 0.24]) {
    const subLid = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, 0.042, 0.62), redPaint);
    subLid.position.set(lx, 1.88, -0.18);
    subLid.rotation.x = 0.06;
    subLid.castShadow = true;
    frameGroup.add(subLid);
    const grabHandle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.036), chromeMat);
    grabHandle.position.set(lx, 1.925, -0.44);
    frameGroup.add(grabHandle);
    for (const hx of [-0.36, 0.36]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.12), darkSteelMat);
      hinge.position.set(lx + hx, 1.89, 0.11);
      frameGroup.add(hinge);
    }
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.10, 0.035), chromeMat);
    latch.position.set(lx, 1.82, -0.52);
    frameGroup.add(latch);
  }

  // Right-side heavy chain-drive gearbox housing cover with inspection plug
  const sideGearCover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.86, 0.48), darkSteelMat);
  sideGearCover.position.set(width * 0.5 + 0.11, 1.02, -0.18);
  sideGearCover.castShadow = true;
  frameGroup.add(sideGearCover);
  const coverPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.70, 0.36), redPaint);
  coverPlate.position.set(width * 0.5 + 0.195, 1.02, -0.18);
  frameGroup.add(coverPlate);
  const inspPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.055, 10), chromeMat);
  inspPlug.rotation.z = Math.PI / 2;
  inspPlug.position.set(width * 0.5 + 0.22, 1.22, -0.18);
  frameGroup.add(inspPlug);

  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.15, 0.36), redPaint);
  lowerBeam.position.set(0, 0.70, -0.12);
  lowerBeam.castShadow = true;
  frameGroup.add(lowerBeam);

  const rearShield = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.22, 0.08), redPaint);
  rearShield.position.set(0, 0.74, -0.47);
  rearShield.rotation.x = 0.28;
  rearShield.castShadow = true;
  frameGroup.add(rearShield);

  const rearGuardBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.065, 0.065), darkSteelMat);
  rearGuardBar.position.set(0, 0.52, -0.57);
  frameGroup.add(rearGuardBar);

  // Reflective red/white chevron hazard strips mounted on rear implement corners
  const hazardMat = new THREE.MeshStandardMaterial({
    map: textures.hazardStripeMap,
    roughness: 0.28,
    metalness: 0.15,
  });
  for (const sx of [-1, 1]) {
    const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.78, 0.66), redPaint);
    sidePlate.position.set(sx * (width * 0.5 + 0.045), 0.74, -0.18);
    sidePlate.castShadow = true;
    frameGroup.add(sidePlate);

    // Stamped steel vertical corner angle reinforcement brackets
    const angleBrk = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.78, 0.065), darkSteelMat);
    angleBrk.position.set(sx * (width * 0.5 + 0.015), 1.42, -0.50);
    frameGroup.add(angleBrk);

    const hzPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.025), hazardMat);
    hzPlate.position.set(sx * (width * 0.5 - 0.24), 0.52, -0.61);
    frameGroup.add(hzPlate);

    // Hanging steel safety draw-chain draped near lower bar corners
    for (let lk = 0; lk < 5; lk++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 10), chromeMat);
      link.position.set(sx * (width * 0.34), 0.50 - lk * 0.042, -0.55);
      link.rotation.y = (lk % 2) * (Math.PI / 2);
      frameGroup.add(link);
    }
  }

  // 11 Curved Stainless-Steel Seed Drop Tubes with Coiled Chrome Pressure Springs
  const tubeCount = 11;
  for (let i = 0; i < tubeCount; i++) {
    const tx = -width * 0.44 + (i / (tubeCount - 1)) * width * 0.88;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, 1.06, -0.35),
      new THREE.Vector3(tx, 0.86, -0.51),
      new THREE.Vector3(tx, 0.60, -0.45),
      new THREE.Vector3(tx, 0.30, -0.26),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.029, 6, false), chromeMat);
    tube.castShadow = true;
    frameGroup.add(tube);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.034, 0.09, 8), chromeMat);
    collar.position.set(tx, 1.04, -0.35);
    frameGroup.add(collar);

    // Coiled steel pressure spring hugging upper curved seed drop tube
    for (let sp = 0; sp < 4; sp++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 5, 10), darkSteelMat);
      coil.rotation.x = Math.PI / 2 + 0.42;
      coil.position.set(tx, 1.00 - sp * 0.034, -0.375 - sp * 0.028);
      frameGroup.add(coil);
    }
  }

  // Silver A-Frame 3-Point Hitch Mast + Red Central Gearbox + Spinning PTO
  const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.76, 0.075), chromeMat);
  mastL.position.set(-0.25, 1.08, 0.25);
  mastL.rotation.z = -0.34;
  mastL.castShadow = true;
  frameGroup.add(mastL);

  const mastR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.76, 0.075), chromeMat);
  mastR.position.set(0.25, 1.08, 0.25);
  mastR.rotation.z = 0.34;
  mastR.castShadow = true;
  frameGroup.add(mastR);

  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.36, 0.38), redPaint);
  gearbox.position.set(0, 0.82, 0.13);
  gearbox.castShadow = true;
  frameGroup.add(gearbox);

  const ptoShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.96, 8), darkSteelMat);
  ptoShaft.rotation.x = Math.PI / 2;
  ptoShaft.position.set(0, 0.76, 0.64);
  ptoShaft.castShadow = true;
  frameGroup.add(ptoShaft);

  // Spinning Rotavator Drum with Bright Blue Curved J-Blades
  const bladeDrum = new THREE.Group();
  bladeDrum.position.set(0, 0.28, -0.18);
  const axleBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, width - 0.12, 12),
    redPaint,
  );
  axleBar.rotation.z = Math.PI / 2;
  bladeDrum.add(axleBar);

  const bladePositions = 9;
  const bladeGeo = new THREE.BoxGeometry(0.048, 0.25, 0.085);
  const tipGeo = new THREE.BoxGeometry(0.095, 0.044, 0.09);
  for (let i = 0; i < bladePositions; i++) {
    const bx = -width * 0.43 + (i / (bladePositions - 1)) * width * 0.86;
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.032, 10), darkSteelMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.x = bx;
    bladeDrum.add(flange);

    for (let k = 0; k < 3; k++) {
      const ang = i * 0.8 + (k * Math.PI * 2) / 3;
      const bladeHolder = new THREE.Group();
      bladeHolder.position.x = bx;
      bladeHolder.rotation.x = ang;

      const shank = new THREE.Mesh(bladeGeo, blueBladeMat);
      shank.position.set(0, 0.165, 0);
      bladeHolder.add(shank);

      const hook = new THREE.Mesh(tipGeo, blueBladeMat);
      hook.position.set(k % 2 === 0 ? 0.048 : -0.048, 0.27, 0.02);
      hook.rotation.y = k % 2 === 0 ? 0.25 : -0.25;
      bladeHolder.add(hook);

      // Hardened silver steel chisel wear edge along tip of curved J-blade
      const chiselEdge = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.016, 0.022), chromeMat);
      chiselEdge.position.set(k % 2 === 0 ? 0.048 : -0.048, 0.285, 0.062);
      chiselEdge.rotation.y = k % 2 === 0 ? 0.25 : -0.25;
      bladeHolder.add(chiselEdge);

      bladeDrum.add(bladeHolder);
    }
  }
  frameGroup.add(bladeDrum);

  const makeGaugeWheel = (side: -1 | 1): THREE.Group => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.175, 16), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    // Cast-iron dust bearing cap & 4 lug bolts
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.21, 12), darkSteelMat);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.x = side * 0.025;
    wg.add(hubCap);
    for (let bi = 0; bi < 4; bi++) {
      const ba = (bi / 4) * Math.PI * 2;
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.04, 6), darkSteelMat);
      lug.rotation.z = Math.PI / 2;
      lug.position.set(side * 0.095, Math.cos(ba) * 0.095, Math.sin(ba) * 0.095);
      wg.add(lug);
    }
    wg.position.set(side * (width * 0.5 + 0.19), 0.28, -0.02);
    return wg;
  };
  const gaugeWheelLeft = makeGaugeWheel(-1);
  const gaugeWheelRight = makeGaugeWheel(1);
  frameGroup.add(gaugeWheelLeft);
  frameGroup.add(gaugeWheelRight);

  const soilEmitLeft = new THREE.Object3D();
  soilEmitLeft.position.set(-1.02, 0.20, -0.45);
  const soilEmitCenter = new THREE.Object3D();
  soilEmitCenter.position.set(0, 0.20, -0.45);
  const soilEmitRight = new THREE.Object3D();
  soilEmitRight.position.set(1.02, 0.20, -0.45);
  frameGroup.add(soilEmitLeft, soilEmitCenter, soilEmitRight);

  const shGeo = new THREE.PlaneGeometry(3.6, 1.9);
  shGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(
    shGeo,
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  contactShadow.position.set(0, 0.03, -0.15);
  root.add(contactShadow);

  const baseBlade = new THREE.Color(0x0ea5e9);
  const muddyBlade = new THREE.Color(0x4c3723);
  const setDirtLevel = (level: number) => {
    const t = Math.max(0, Math.min(1, level));
    blueBladeMat.color.lerpColors(baseBlade, muddyBlade, t * 0.55);
  };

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
    setDirtLevel,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mt) => mt.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
