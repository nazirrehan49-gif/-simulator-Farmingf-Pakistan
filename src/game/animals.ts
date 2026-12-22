import * as THREE from 'three';
import type { AnimalCatalogItem } from './catalog';
import { groundHeightAt } from './terrain';

interface LiveAnimal {
  group: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Mesh[];
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  radius: number;
  targetX: number;
  targetZ: number;
  heading: number;
  speed: number;
  pauseTimer: number;
  phase: number;
}

export class FarmAnimalsManager {
  public readonly group = new THREE.Group();
  private animals: LiveAnimal[] = [];
  private spawnedPacks = new Set<string>();

  public syncOwnedPacks(packs: AnimalCatalogItem[], ownedIds: Set<string>): void {
    for (const pack of packs) {
      if (ownedIds.has(pack.id) && !this.spawnedPacks.has(pack.id)) {
        this.spawnPack(pack);
        this.spawnedPacks.add(pack.id);
      }
    }
  }

  private spawnPack(pack: AnimalCatalogItem): void {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: pack.coatHex,
      roughness: pack.species === 'sheep' ? 0.96 : 0.85,
      metalness: 0.04,
    });
    const spotMat = new THREE.MeshStandardMaterial({
      color: pack.spotHex,
      roughness: 0.88,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xd6cfc2,
      roughness: 0.55,
    });

    const scale =
      pack.species === 'horse'
        ? 1.18
        : pack.species === 'buffalo'
          ? 1.15
          : pack.species === 'cow'
            ? 1.05
            : pack.species === 'goat'
              ? 0.62
              : 0.66;

    for (let i = 0; i < pack.count; i++) {
      const ang = (i / pack.count) * Math.PI * 2 + 0.4;
      const dist = 2.0 + (i % 2) * 1.9;
      const x = pack.homeX + Math.cos(ang) * dist;
      const z = pack.homeZ + Math.sin(ang) * dist;

      const ag = new THREE.Group();
      ag.scale.setScalar(scale);

      // Torso
      const bodyLen = pack.species === 'sheep' ? 1.25 : 1.65;
      const bodyH = pack.species === 'sheep' ? 0.72 : 0.76;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, bodyH, bodyLen),
        bodyMat,
      );
      body.position.set(0, 1.02, 0);
      body.castShadow = true;
      ag.add(body);

      // Spot patch / saddle accent
      const spot = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, bodyH * 0.55, bodyLen * 0.4),
        spotMat,
      );
      spot.position.set(0, 1.08, -0.1);
      ag.add(spot);

      // Neck & Head pivot for grazing bobbing
      const headPivot = new THREE.Group();
      headPivot.position.set(0, pack.species === 'horse' ? 1.38 : 1.18, bodyLen * 0.48);

      const neck = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, pack.species === 'horse' ? 0.78 : 0.46, 0.36),
        bodyMat,
      );
      neck.position.set(0, pack.species === 'horse' ? 0.25 : 0.08, 0.14);
      neck.rotation.x = 0.5;
      headPivot.add(neck);

      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.34, 0.48),
        pack.species === 'sheep' ? spotMat : bodyMat,
      );
      head.position.set(0, pack.species === 'horse' ? 0.58 : 0.22, 0.42);
      head.castShadow = true;
      headPivot.add(head);

      // Horns on cow, buffalo, goat
      if (pack.species === 'cow' || pack.species === 'buffalo' || pack.species === 'goat') {
        for (const s of [-1, 1] as const) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 6), hornMat);
          horn.position.set(s * 0.16, 0.4, 0.32);
          horn.rotation.z = s * -0.55;
          headPivot.add(horn);
        }
      }
      ag.add(headPivot);

      // Tail
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.58, 6), spotMat);
      tail.position.set(0, 0.85, -bodyLen * 0.53);
      tail.rotation.x = 0.25;
      ag.add(tail);

      // 4 animated legs
      const legs: THREE.Mesh[] = [];
      const legGeo = new THREE.BoxGeometry(0.16, 0.76, 0.16);
      for (const lx of [-0.22, 0.22]) {
        for (const lz of [-bodyLen * 0.36, bodyLen * 0.36]) {
          const leg = new THREE.Mesh(legGeo, bodyMat);
          leg.position.set(lx, 0.38, lz);
          leg.castShadow = true;
          ag.add(leg);
          legs.push(leg);
        }
      }

      ag.position.set(x, groundHeightAt(x, z), z);
      this.group.add(ag);

      this.animals.push({
        group: ag,
        headPivot,
        legs,
        x,
        z,
        homeX: pack.homeX,
        homeZ: pack.homeZ,
        radius: pack.radius,
        targetX: x,
        targetZ: z,
        heading: Math.random() * Math.PI * 2,
        speed: 0.75 + Math.random() * 0.55,
        pauseTimer: Math.random() * 3,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public update(dt: number, elapsed: number): void {
    for (const a of this.animals) {
      if (a.pauseTimer > 0) {
        a.pauseTimer -= dt;
        // Grazing head-nod animation
        a.headPivot.rotation.x = 0.38 + Math.sin(elapsed * 2.2 + a.phase) * 0.24;
        a.legs.forEach((l) => (l.rotation.x = 0));
        if (a.pauseTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * a.radius;
          a.targetX = a.homeX + Math.cos(ang) * r;
          a.targetZ = a.homeZ + Math.sin(ang) * r;
        }
        continue;
      }

      const dx = a.targetX - a.x;
      const dz = a.targetZ - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.4) {
        a.pauseTimer = 2.0 + Math.random() * 4.0;
        continue;
      }

      const targetHeading = Math.atan2(dx, dz);
      let diff = targetHeading - a.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.heading += diff * Math.min(1, dt * 3.0);

      const step = a.speed * dt;
      a.x += (dx / dist) * step;
      a.z += (dz / dist) * step;
      a.group.position.set(a.x, groundHeightAt(a.x, a.z), a.z);
      a.group.rotation.y = a.heading;

      // Smooth leg walk swing & raised head
      const stride = Math.sin(elapsed * 6.5 + a.phase) * 0.38;
      a.legs[0].rotation.x = stride;
      a.legs[1].rotation.x = -stride;
      a.legs[2].rotation.x = -stride;
      a.legs[3].rotation.x = stride;
      a.headPivot.rotation.x = Math.sin(elapsed * 3.2 + a.phase) * 0.08;
    }
  }

  public dispose(): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }
}
