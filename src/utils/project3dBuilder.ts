import * as THREE from 'three';
import type { ProjectItem } from '../types.ts';

export type BuilderFacade = 'travertine' | 'concrete' | 'stucco' | 'obsidian';

export interface Project3DMaterials {
  facadeMat: THREE.MeshStandardMaterial;
  slabMat: THREE.MeshStandardMaterial;
  darkMetalMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshPhysicalMaterial;
  walnutMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  waterMat: THREE.MeshPhysicalMaterial;
  fabricMat: THREE.MeshStandardMaterial;
  rugMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  emissiveStripMat: THREE.MeshStandardMaterial;
  basaltMat: THREE.MeshStandardMaterial;
  emberMat: THREE.MeshStandardMaterial;
}

export interface CameraViewSet {
  hero: { pos: [number, number, number]; target: [number, number, number] };
  courtyard: { pos: [number, number, number]; target: [number, number, number] };
  interior: { pos: [number, number, number]; target: [number, number, number] };
  aerial: { pos: [number, number, number]; target: [number, number, number] };
}

export interface BuiltProject3D {
  root: THREE.Group;
  layers: {
    foundation: THREE.Group;
    groundFloor: THREE.Group;
    interior: THREE.Group;
    upperVolume: THREE.Group;
    roof: THREE.Group;
    landscape: THREE.Group;
  };
  defaultFacade: BuilderFacade;
  cameraPresets: CameraViewSet;
  explodeMultipliers: {
    groundFloor: number;
    interior: number;
    upperVolume: number;
    roof: number;
  };
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  renderOrder = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  if (renderOrder) m.renderOrder = renderOrder;
  parent.add(m);
  return m;
}

function makeTree(mats: Project3DMaterials, tx: number, ty: number, tz: number, s = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.22 * s, 2.3 * s, 8), mats.trunkMat);
  trunk.position.y = 1.15 * s;
  trunk.castShadow = true;
  const crownA = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45 * s, 1), mats.foliageMat);
  crownA.position.set(0, 2.85 * s, 0);
  crownA.scale.set(1.25, 0.72, 1.15);
  crownA.castShadow = true;
  const crownB = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05 * s, 1), mats.foliageMat);
  crownB.position.set(0.6 * s, 2.5 * s, 0.35 * s);
  crownB.scale.set(1.05, 0.65, 1.0);
  crownB.castShadow = true;
  tree.add(trunk, crownA, crownB);
  tree.position.set(tx, ty, tz);
  return tree;
}

function makeLouvers(
  parent: THREE.Object3D,
  count: number,
  w: number,
  h: number,
  d: number,
  startX: number,
  spacingX: number,
  y: number,
  z: number,
  rotY: number,
  mat: THREE.Material,
  tintHex = 0x8c6240,
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.castShadow = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    dummy.position.set(startX + i * spacingX, y, z);
    dummy.rotation.y = rotY;
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    tint.setHex(tintHex).offsetHSL(0, 0, Math.sin(i * 1.4) * 0.04);
    inst.setColorAt(i, tint);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

function makeSofaGroup(mats: Project3DMaterials, x: number, y: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 4.0 * scale, 0.48 * scale, 1.1 * scale, 0, 0.24 * scale, -0.4 * scale, mats.fabricMat);
  addBox(g, 4.0 * scale, 0.45 * scale, 0.24 * scale, 0, 0.56 * scale, -0.84 * scale, mats.fabricMat);
  addBox(g, 1.15 * scale, 0.48 * scale, 2.2 * scale, -1.42 * scale, 0.24 * scale, 0.25 * scale, mats.fabricMat);
  addBox(g, 1.7 * scale, 0.1 * scale, 0.95 * scale, 0.35 * scale, 0.44 * scale, 0.85 * scale, mats.walnutMat);
  addBox(g, 1.0 * scale, 0.34 * scale, 0.5 * scale, 0.35 * scale, 0.22 * scale, 0.85 * scale, mats.slabMat);
  g.position.set(x, y, z);
  return g;
}

function collectDisposer(root: THREE.Group) {
  return () => {
    const geometries = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        geometries.add(obj.geometry);
      }
    });
    geometries.forEach((g) => g.dispose());
  };
}

function resolveArchetype(p: ProjectItem):
  | 'monolith-villa'
  | 'cliff-villa'
  | 'courtyard-townhouse'
  | 'brutalist-townhouse'
  | 'penthouse'
  | 'wabi-interior'
  | 'timber-loft'
  | 'gallery'
  | 'tea-house' {
  const key = `${p.id} ${p.slug} ${p.title.en}`.toLowerCase();
  if (key.includes('solis') || key.includes('cliff')) return 'cliff-villa';
  if (key.includes('courtyard')) return 'courtyard-townhouse';
  if (key.includes('raw-concrete') || key.includes('raw concrete')) return 'brutalist-townhouse';
  if (key.includes('penthouse') || key.includes('horizon')) return 'penthouse';
  if (key.includes('wabi')) return 'wabi-interior';
  if (key.includes('serenity') || key.includes('loft')) return 'timber-loft';
  if (key.includes('atelier') || key.includes('gallery') || key.includes('noir')) return 'gallery';
  if (key.includes('kanso') || key.includes('coffee') || key.includes('tea')) return 'tea-house';
  if (p.category === 'townhouse') return 'courtyard-townhouse';
  if (p.category === 'construction') return 'brutalist-townhouse';
  if (p.category === 'apartment') return 'penthouse';
  if (p.category === 'interior') return 'wabi-interior';
  if (p.category === 'commercial') return 'gallery';
  return 'monolith-villa';
}

export function buildProject3DModel(project: ProjectItem, mats: Project3DMaterials): BuiltProject3D {
  const root = new THREE.Group();
  const foundation = new THREE.Group();
  const groundFloor = new THREE.Group();
  const interior = new THREE.Group();
  const upperVolume = new THREE.Group();
  const roof = new THREE.Group();
  const landscape = new THREE.Group();
  root.add(foundation, groundFloor, interior, upperVolume, roof, landscape);

  const archetype = resolveArchetype(project);
  let defaultFacade: BuilderFacade = 'travertine';
  let explodeMultipliers = { groundFloor: 1.1, interior: 1.9, upperVolume: 3.4, roof: 5.2 };
  let cameraPresets: CameraViewSet = {
    hero: { pos: [17, 9.5, 19], target: [0, 2.5, 0] },
    courtyard: { pos: [-14, 5.2, 13], target: [1, 2.1, -1] },
    interior: { pos: [3.2, 2.2, 8.8], target: [-0.8, 1.8, -1.5] },
    aerial: { pos: [0.1, 27, 15], target: [0, 1.0, 0] },
  };

  if (archetype === 'monolith-villa') {
    defaultFacade = 'travertine';
    addBox(foundation, 19.5, 0.42, 16.5, 0, 0.21, 0.8, mats.slabMat);
    addBox(foundation, 14.2, 0.38, 5.2, -1.6, 0.19, 6.2, mats.basaltMat, false);
    addBox(foundation, 13.4, 0.08, 4.4, -1.6, 0.37, 6.2, mats.waterMat, false);
    for (let i = 0; i < 2; i++) {
      addBox(foundation, 0.9, 0.18, 2.1, 6.2 + i * 1.45, 0.51, 5.6, mats.walnutMat);
      addBox(foundation, 0.84, 0.1, 2.02, 6.2 + i * 1.45, 0.64, 5.6, mats.fabricMat);
    }
    for (let i = 0; i < 3; i++) {
      addBox(foundation, 1.9, 0.08, 0.9, 6.8, 0.04, 8.9 + i * 1.2, mats.facadeMat, false);
    }

    addBox(groundFloor, 15.6, 3.6, 0.45, 0.2, 2.2, -5.2, mats.facadeMat);
    addBox(groundFloor, 0.55, 3.6, 9.6, 7.8, 2.2, -0.6, mats.facadeMat);
    addBox(groundFloor, 0.45, 3.6, 6.4, -7.4, 2.2, -2.2, mats.slabMat);
    addBox(groundFloor, 15.6, 0.12, 9.8, 0.2, 3.94, -0.5, mats.walnutMat, false);
    addBox(groundFloor, 14.8, 3.45, 0.08, 0.1, 2.15, 3.4, mats.glassMat, false, false, 2);
    for (let x = -7.3; x <= 7.5; x += 2.96) {
      addBox(groundFloor, 0.11, 3.55, 0.18, x, 2.18, 3.4, mats.darkMetalMat);
    }
    for (let s = 0; s < 10; s++) {
      addBox(groundFloor, 1.5, 0.08, 0.34, 5.9, 0.72 + s * 0.33, -4.4 + s * 0.36, mats.walnutMat);
    }

    addBox(interior, 6.8, 0.04, 4.6, -1.1, 0.44, -0.2, mats.rugMat, false);
    interior.add(makeSofaGroup(mats, -1.2, 0.44, -0.8, 1.05));
    addBox(interior, 2.8, 0.07, 0.07, -0.8, 3.05, -0.2, mats.brassMat, false);
    addBox(interior, 2.6, 0.025, 0.05, -0.8, 3.0, -0.2, mats.emissiveStripMat, false, false);
    addBox(interior, 0.8, 1.15, 0.8, 2.8, 0.98, -3.5, mats.facadeMat);

    addBox(upperVolume, 17.8, 0.48, 11.4, 0.2, 4.24, -0.2, mats.darkMetalMat);
    addBox(upperVolume, 6.8, 0.06, 0.12, -5.6, 3.98, 2.2, mats.emissiveStripMat, false, false);
    addBox(upperVolume, 12.8, 3.15, 8.2, -2.9, 6.04, -0.8, mats.facadeMat);
    addBox(upperVolume, 6.8, 2.55, 0.12, -1.6, 5.98, 3.32, mats.glassMat, false, false, 3);
    addBox(upperVolume, 7.6, 1.05, 0.06, 4.8, 5.02, 4.8, mats.glassMat, false, false, 4);
    addBox(upperVolume, 7.64, 0.06, 0.12, 4.8, 5.56, 4.8, mats.brassMat, false);
    makeLouvers(upperVolume, 22, 0.11, 3.05, 0.42, 3.6, 0.25, 6.0, -3.9, 0.22, mats.walnutMat);

    addBox(roof, 16.6, 0.44, 10.6, -0.6, 7.82, -0.5, mats.darkMetalMat);
    addBox(roof, 16.64, 0.08, 0.1, -0.6, 7.62, 4.8, mats.emberMat, false);
    addBox(roof, 4.8, 0.22, 3.2, 1.2, 8.12, -0.8, mats.brassMat, false);
    addBox(roof, 4.4, 0.08, 2.8, 1.2, 8.24, -0.8, mats.glassMat, false, false, 3);
    addBox(roof, 5.6, 0.28, 1.8, -4.8, 8.16, 2.9, mats.slabMat, false);
    addBox(roof, 5.2, 0.2, 1.4, -4.8, 8.32, 2.9, mats.foliageMat, false);

    landscape.add(
      makeTree(mats, -10.2, 0, 5.2, 1.05),
      makeTree(mats, -10.8, 0, -4.6, 0.9),
      makeTree(mats, 10.8, 0, 1.8, 1.15),
    );
  } else if (archetype === 'cliff-villa') {
    // Solis Cliff Villa — Wide terraced coastal villa with twin cantilevered wings & infinity ocean pool
    defaultFacade = 'stucco';
    addBox(foundation, 24.0, 2.2, 14.0, 0, 1.1, -2.0, mats.basaltMat);
    addBox(foundation, 20.5, 0.42, 6.8, 0.5, 1.85, 6.6, mats.slabMat);
    addBox(foundation, 18.0, 0.18, 4.6, 0.5, 2.08, 7.3, mats.waterMat, false);
    addBox(foundation, 18.4, 0.35, 0.28, 0.5, 1.98, 9.65, mats.glassMat, false, false, 2);
    // Terraced stone steps down side
    for (let i = 0; i < 6; i++) {
      addBox(foundation, 2.4, 0.32, 0.9, -10.8, 0.16 + i * 0.34, 4.5 - i * 1.1, mats.slabMat);
    }

    // Main horizontal ground wing
    addBox(groundFloor, 18.4, 3.1, 0.45, 0, 3.75, -5.8, mats.facadeMat);
    addBox(groundFloor, 5.2, 3.1, 6.4, -7.2, 3.75, -2.4, mats.facadeMat);
    addBox(groundFloor, 4.8, 3.1, 6.4, 7.4, 3.75, -2.4, mats.facadeMat);
    addBox(groundFloor, 10.0, 2.95, 0.08, 0.1, 3.72, 0.65, mats.glassMat, false, false, 2);
    for (let x = -4.9; x <= 5.1; x += 2.5) {
      addBox(groundFloor, 0.1, 3.05, 0.16, x, 3.72, 0.65, mats.darkMetalMat);
    }

    addBox(interior, 7.2, 0.04, 4.2, 0, 2.24, -2.2, mats.rugMat, false);
    interior.add(makeSofaGroup(mats, 0, 2.24, -2.0, 1.1));
    addBox(interior, 4.2, 0.8, 1.2, 0, 2.6, 2.8, mats.walnutMat); // Outdoor dining bar

    // Offset sky upper wing
    addBox(upperVolume, 22.8, 0.38, 10.2, 0, 5.48, -1.6, mats.darkMetalMat);
    addBox(upperVolume, 14.5, 2.9, 6.8, 3.8, 7.1, -2.2, mats.facadeMat);
    addBox(upperVolume, 10.5, 2.4, 0.1, 3.8, 7.05, 1.25, mats.glassMat, false, false, 3);
    addBox(upperVolume, 14.6, 0.07, 0.14, 3.8, 5.56, 1.45, mats.emissiveStripMat, false, false);
    // West terrace timber pergola
    for (let i = 0; i < 12; i++) {
      addBox(upperVolume, 0.14, 0.2, 6.2, -9.8 + i * 0.56, 8.2, -1.2, mats.walnutMat);
    }
    addBox(upperVolume, 6.8, 0.16, 0.22, -6.7, 8.15, 1.85, mats.darkMetalMat);
    addBox(upperVolume, 0.2, 2.6, 0.2, -9.9, 6.9, 1.85, mats.darkMetalMat);

    addBox(roof, 16.0, 0.36, 7.8, 3.8, 8.72, -2.0, mats.slabMat);
    addBox(roof, 16.04, 0.08, 0.12, 3.8, 8.56, 1.92, mats.emberMat, false);
    addBox(roof, 5.5, 0.16, 2.2, 2.5, 8.98, -2.2, mats.foliageMat, false);

    landscape.add(makeTree(mats, -11.5, 2.2, -5.2, 1.1), makeTree(mats, 11.4, 2.2, -4.8, 0.95));
    cameraPresets = {
      hero: { pos: [21, 10.5, 23], target: [0, 3.8, 0] },
      courtyard: { pos: [-18, 6.2, 17], target: [0, 3.6, 0] },
      interior: { pos: [0.5, 4.0, 7.5], target: [0, 3.5, -2] },
      aerial: { pos: [0.1, 31, 18], target: [0, 2.0, 0] },
    };
  } else if (archetype === 'courtyard-townhouse') {
    // Courtyard House 04 — 3F Narrow Vietnamese Tube House with carved open sky-court atrium & central tree
    defaultFacade = 'travertine';
    explodeMultipliers = { groundFloor: 1.0, interior: 1.6, upperVolume: 3.1, roof: 5.5 };
    addBox(foundation, 8.2, 0.42, 20.4, 0, 0.21, 0, mats.slabMat);
    addBox(foundation, 6.0, 0.18, 5.6, 0, 0.36, 0.2, mats.basaltMat, false); // Central pebble court
    addBox(foundation, 3.2, 0.08, 2.8, 0, 0.46, 0.2, mats.waterMat, false); // Reflection basin

    // Side structural party walls (front & back volumes flanking atrium)
    addBox(groundFloor, 0.4, 3.4, 19.6, -3.7, 2.1, 0, mats.facadeMat);
    addBox(groundFloor, 0.4, 3.4, 19.6, 3.7, 2.1, 0, mats.facadeMat);
    addBox(groundFloor, 7.6, 3.4, 0.4, 0, 2.1, -9.6, mats.facadeMat);
    addBox(groundFloor, 7.0, 3.2, 0.08, 0, 2.0, 9.5, mats.glassMat, false, false, 2);
    addBox(groundFloor, 7.0, 3.2, 0.08, 0, 2.0, 3.0, mats.glassMat, false, false, 2);
    addBox(groundFloor, 7.0, 3.2, 0.08, 0, 2.0, -2.6, mats.glassMat, false, false, 2);
    // Front gate frame
    addBox(groundFloor, 7.8, 0.38, 0.45, 0, 3.78, 9.8, mats.darkMetalMat);

    // Interior living + kitchen + atrium tree
    interior.add(makeSofaGroup(mats, 0, 0.42, 6.2, 0.78));
    addBox(interior, 3.6, 0.85, 1.0, 0, 0.85, -6.4, mats.walnutMat); // Dining counter
    interior.add(makeTree(mats, 0.4, 0.45, 0.1, 1.15)); // Central atrium tree rising 2 stories!

    // Upper 2F & 3F split volumes around open skylight court!
    addBox(upperVolume, 7.8, 0.36, 6.8, 0, 3.98, 6.4, mats.slabMat);
    addBox(upperVolume, 7.8, 0.36, 7.2, 0, 3.98, -6.2, mats.slabMat);
    addBox(upperVolume, 7.6, 3.1, 6.0, 0, 5.7, 6.2, mats.facadeMat);
    addBox(upperVolume, 7.6, 3.1, 6.4, 0, 5.7, -6.2, mats.facadeMat);
    addBox(upperVolume, 7.6, 0.36, 6.4, 0, 7.42, 6.2, mats.slabMat);
    addBox(upperVolume, 7.6, 0.36, 6.8, 0, 7.42, -6.2, mats.slabMat);
    addBox(upperVolume, 7.6, 3.0, 5.8, 0, 9.1, 6.2, mats.facadeMat);
    addBox(upperVolume, 7.6, 3.0, 6.2, 0, 9.1, -6.2, mats.facadeMat);
    // Connecting open sky-bridge across central atrium
    addBox(upperVolume, 1.6, 0.24, 5.8, -2.6, 4.02, 0.2, mats.walnutMat);
    addBox(upperVolume, 1.6, 0.24, 5.8, -2.6, 7.44, 0.2, mats.walnutMat);
    // Front timber screen louvers
    makeLouvers(upperVolume, 14, 0.1, 6.4, 0.28, -3.1, 0.48, 7.3, 9.45, 0.18, mats.walnutMat);
    // Rear & front glazing
    addBox(upperVolume, 6.8, 2.5, 0.08, 0, 5.7, 9.24, mats.glassMat, false, false, 3);
    addBox(upperVolume, 6.8, 2.5, 0.08, 0, 9.1, 9.14, mats.glassMat, false, false, 3);

    // Roof pergola over central atrium void
    addBox(roof, 8.2, 0.42, 6.8, 0, 10.82, 6.2, mats.darkMetalMat);
    addBox(roof, 8.2, 0.42, 7.0, 0, 10.82, -6.2, mats.darkMetalMat);
    for (let i = 0; i < 9; i++) {
      addBox(roof, 7.8, 0.14, 0.16, 0, 10.85, -2.4 + i * 0.65, mats.brassMat);
    }
    addBox(roof, 8.24, 0.08, 0.1, 0, 10.66, 9.6, mats.emberMat, false);

    landscape.add(makeTree(mats, -5.6, 0, 8.2, 0.9), makeTree(mats, 5.6, 0, -7.8, 0.85));
    cameraPresets = {
      hero: { pos: [17, 11.5, 21], target: [0, 4.6, 0] },
      courtyard: { pos: [11, 8.5, 2.5], target: [0, 3.6, 0] },
      interior: { pos: [0, 2.6, 12.5], target: [0, 2.2, 0] },
      aerial: { pos: [0.1, 29, 13], target: [0, 3.2, 0] },
    };
  } else if (archetype === 'brutalist-townhouse') {
    // Raw Concrete Townhouse — 3F sculptural board-formed concrete tower with deep fins & planter slots
    defaultFacade = 'concrete';
    explodeMultipliers = { groundFloor: 1.0, interior: 1.7, upperVolume: 3.3, roof: 5.6 };
    addBox(foundation, 7.8, 0.44, 18.8, 0, 0.22, 0, mats.basaltMat);

    addBox(groundFloor, 0.45, 3.8, 18.0, -3.4, 2.34, 0, mats.facadeMat);
    addBox(groundFloor, 0.45, 3.8, 18.0, 3.4, 2.34, 0, mats.facadeMat);
    addBox(groundFloor, 7.2, 3.8, 0.45, 0, 2.34, -8.8, mats.facadeMat);
    addBox(groundFloor, 6.4, 3.6, 0.1, 0, 2.24, 8.6, mats.glassMat, false, false, 2);
    // Double-height entry portal
    addBox(groundFloor, 7.8, 0.55, 1.4, 0, 4.2, 8.9, mats.facadeMat);

    interior.add(makeSofaGroup(mats, 0, 0.45, 3.5, 0.8));
    for (let s = 0; s < 12; s++) {
      addBox(interior, 1.1, 0.08, 0.3, -2.4, 0.8 + s * 0.31, -3.5 + s * 0.32, mats.walnutMat);
    }

    // Stacked shifting brutalist concrete boxes with hanging garden trays
    addBox(upperVolume, 7.6, 3.3, 15.6, -0.3, 6.1, -0.8, mats.facadeMat);
    addBox(upperVolume, 7.6, 3.3, 14.8, 0.3, 9.6, -0.4, mats.facadeMat);
    // Cantilevered concrete planter troughs with lush greenery
    addBox(upperVolume, 6.6, 0.6, 1.3, 0, 4.75, 7.6, mats.slabMat);
    addBox(upperVolume, 6.2, 0.35, 0.9, 0, 5.15, 7.6, mats.foliageMat, false);
    addBox(upperVolume, 6.6, 0.6, 1.3, 0.3, 8.2, 7.2, mats.slabMat);
    addBox(upperVolume, 6.2, 0.35, 0.9, 0.3, 8.6, 7.2, mats.foliageMat, false);
    // Vertical architectural concrete fins
    makeLouvers(upperVolume, 9, 0.22, 6.6, 0.85, -3.0, 0.78, 7.9, 7.1, 0, mats.slabMat, 0x7f8082);
    addBox(upperVolume, 6.6, 2.5, 0.1, 0, 6.1, 6.95, mats.glassMat, false, false, 3);
    addBox(upperVolume, 6.6, 2.5, 0.1, 0.3, 9.6, 6.95, mats.glassMat, false, false, 3);
    addBox(upperVolume, 5.4, 0.06, 0.12, 0, 7.55, 7.05, mats.emissiveStripMat, false, false);

    addBox(roof, 8.0, 0.55, 16.4, 0, 11.52, -0.5, mats.darkMetalMat);
    addBox(roof, 8.04, 0.08, 0.1, 0, 11.3, 7.72, mats.emberMat, false);
    addBox(roof, 3.6, 0.3, 3.6, 0, 11.9, -1.0, mats.glassMat, false, false, 3);

    landscape.add(makeTree(mats, -5.8, 0, 6.8, 1.0), makeTree(mats, 5.8, 0, 6.2, 0.85));
    cameraPresets = {
      hero: { pos: [16, 12.0, 22], target: [0, 5.0, 0] },
      courtyard: { pos: [-14, 7.0, 14], target: [0, 5.0, 0] },
      interior: { pos: [0.2, 2.6, 12.5], target: [0, 2.8, 0] },
      aerial: { pos: [0.1, 30, 16], target: [0, 3.5, 0] },
    };
  } else if (archetype === 'penthouse') {
    // Horizon Penthouse — Elevated sky-deck podium with panoramic glass suite & reflection pool
    defaultFacade = 'obsidian';
    explodeMultipliers = { groundFloor: 0.9, interior: 1.8, upperVolume: 3.1, roof: 4.9 };
    addBox(foundation, 22.0, 2.6, 18.0, 0, 1.3, 0, mats.basaltMat); // High-rise crown podium
    addBox(foundation, 20.6, 0.28, 16.6, 0, 2.74, 0, mats.walnutMat); // Teak sky deck
    addBox(foundation, 10.5, 0.16, 3.8, -4.2, 2.85, 5.4, mats.waterMat, false); // Sky reflection pool
    // Glass parapet balustrade around entire sky deck
    addBox(foundation, 22.0, 1.05, 0.08, 0, 3.3, 8.9, mats.glassMat, false, false, 3);
    addBox(foundation, 22.04, 0.06, 0.14, 0, 3.84, 8.9, mats.brassMat, false);

    // Panoramic transparent living cube
    addBox(groundFloor, 15.2, 3.4, 0.4, -0.5, 4.55, -5.0, mats.facadeMat);
    addBox(groundFloor, 0.45, 3.4, 9.6, -7.9, 4.55, -0.4, mats.facadeMat);
    addBox(groundFloor, 15.2, 3.3, 0.08, -0.5, 4.5, 4.2, mats.glassMat, false, false, 2);
    addBox(groundFloor, 0.08, 3.3, 9.2, 7.1, 4.5, -0.4, mats.glassMat, false, false, 2);
    for (let x = -7.7; x <= 7.1; x += 3.7) {
      addBox(groundFloor, 0.11, 3.4, 0.18, x, 4.55, 4.2, mats.darkMetalMat);
    }

    addBox(interior, 8.4, 0.04, 5.2, -1.6, 2.9, -0.4, mats.rugMat, false);
    interior.add(makeSofaGroup(mats, -1.8, 2.9, -0.6, 1.12));
    addBox(interior, 3.8, 0.9, 1.2, 3.8, 3.35, -2.2, mats.slabMat); // Marble island
    // Outdoor firepit lounge
    addBox(interior, 1.8, 0.4, 1.8, 5.8, 3.08, 5.2, mats.basaltMat);
    addBox(interior, 0.7, 0.12, 0.7, 5.8, 3.3, 5.2, mats.emberMat, false, false);

    // Floating slim overhang canopy
    addBox(upperVolume, 18.8, 0.34, 12.2, 0.2, 6.45, 0.4, mats.darkMetalMat);
    addBox(upperVolume, 17.8, 0.06, 0.12, 0.2, 6.26, 5.8, mats.emissiveStripMat, false, false);

    addBox(roof, 11.2, 0.26, 6.8, -1.8, 6.76, -0.8, mats.brassMat, false);
    addBox(roof, 10.6, 0.1, 6.2, -1.8, 6.9, -0.8, mats.glassMat, false, false, 3);

    landscape.add(makeTree(mats, -8.8, 2.8, -5.8, 0.65), makeTree(mats, 8.8, 2.8, -5.6, 0.65));
    cameraPresets = {
      hero: { pos: [19, 10.5, 22], target: [0, 3.8, 0] },
      courtyard: { pos: [-16, 6.2, 16], target: [0, 3.8, 0] },
      interior: { pos: [3.2, 4.4, 7.8], target: [-1.5, 4.0, -1.0] },
      aerial: { pos: [0.1, 29, 17], target: [0, 2.5, 0] },
    };
  } else if (archetype === 'wabi-interior') {
    // Wabi-Sabi Residence — Open-top architectural interior cutaway diorama
    defaultFacade = 'travertine';
    explodeMultipliers = { groundFloor: 0.8, interior: 1.6, upperVolume: 3.0, roof: 4.8 };
    addBox(foundation, 16.0, 0.4, 14.8, 0, 0.2, 0, mats.walnutMat); // Seamless oak floor

    // Perimeter cutaway walls (left + back open to viewer!)
    addBox(groundFloor, 16.0, 3.3, 0.42, 0, 2.05, -7.2, mats.facadeMat);
    addBox(groundFloor, 0.42, 3.3, 14.8, -7.8, 2.05, 0, mats.facadeMat);
    // Warm slatted timber room divider
    makeLouvers(groundFloor, 11, 0.1, 3.2, 0.28, -2.0, 0.34, 2.0, -1.8, 0, mats.walnutMat, 0x9b744b);
    // Recessed niche shelf
    addBox(groundFloor, 3.8, 0.08, 0.55, 3.6, 1.8, -6.75, mats.walnutMat);
    addBox(groundFloor, 3.8, 0.08, 0.55, 3.6, 2.5, -6.75, mats.walnutMat);

    // Rich tactile interior furniture
    addBox(interior, 7.4, 0.04, 5.2, -3.2, 0.42, 2.2, mats.rugMat, false);
    interior.add(makeSofaGroup(mats, -3.2, 0.42, 2.0, 1.15));
    // Dining table & benches
    addBox(interior, 3.4, 0.12, 1.4, 3.6, 1.14, 1.8, mats.walnutMat);
    addBox(interior, 0.25, 0.72, 1.0, 2.4, 0.76, 1.8, mats.slabMat);
    addBox(interior, 0.25, 0.72, 1.0, 4.8, 0.76, 1.8, mats.slabMat);
    addBox(interior, 3.0, 0.42, 0.46, 3.6, 0.62, 3.1, mats.fabricMat);
    // Elevated tatami platform at rear
    addBox(interior, 5.8, 0.35, 4.2, -4.4, 0.58, -4.6, mats.slabMat);
    addBox(interior, 4.8, 0.38, 3.2, -4.4, 0.92, -4.6, mats.fabricMat);
    // Zen indoor planter corner
    addBox(interior, 2.4, 0.45, 2.4, 5.8, 0.62, -5.2, mats.basaltMat);
    interior.add(makeTree(mats, 5.8, 0.85, -5.2, 0.72));
    // Soft pendant light ring
    addBox(upperVolume, 2.6, 0.08, 0.08, 3.6, 2.9, 1.8, mats.brassMat, false);
    addBox(upperVolume, 2.4, 0.03, 0.06, 3.6, 2.84, 1.8, mats.emissiveStripMat, false, false);

    // Subtle open timber beam ceiling (lets viewer see straight inside!)
    for (let i = 0; i < 6; i++) {
      addBox(roof, 15.8, 0.16, 0.24, 0, 3.85, -6.2 + i * 2.4, mats.walnutMat, false);
    }

    cameraPresets = {
      hero: { pos: [14, 11.5, 15], target: [0, 1.2, 0] },
      courtyard: { pos: [-11, 7.5, 12], target: [0, 1.4, -1] },
      interior: { pos: [6.8, 3.2, 9.2], target: [-1.0, 1.4, -1.0] },
      aerial: { pos: [0.1, 22, 7.5], target: [0, 0.8, 0] },
    };
  } else if (archetype === 'timber-loft') {
    // Serenity Timber Loft — Double-height volume with oak mezzanine balcony & rhythmic ceiling ribs
    defaultFacade = 'stucco';
    explodeMultipliers = { groundFloor: 0.9, interior: 1.7, upperVolume: 3.3, roof: 5.0 };
    addBox(foundation, 13.6, 0.42, 17.6, 0, 0.21, 0, mats.slabMat);

    addBox(groundFloor, 0.44, 6.2, 17.2, -6.6, 3.5, 0, mats.facadeMat);
    addBox(groundFloor, 13.6, 6.2, 0.44, 0, 3.5, -8.4, mats.facadeMat);
    addBox(groundFloor, 12.8, 6.0, 0.08, 0, 3.4, 8.2, mats.glassMat, false, false, 2);
    for (let x = -6.4; x <= 6.4; x += 3.2) {
      addBox(groundFloor, 0.11, 6.1, 0.18, x, 3.45, 8.2, mats.darkMetalMat);
    }

    interior.add(makeSofaGroup(mats, 1.2, 0.44, 2.2, 1.0));
    addBox(interior, 5.4, 0.04, 4.4, 1.2, 0.44, 2.2, mats.rugMat, false);
    // Double-height bookcase wall
    for (let y = 1.2; y <= 5.2; y += 1.0) {
      addBox(interior, 0.55, 0.08, 9.2, -6.1, y, -1.6, mats.walnutMat);
    }
    // Mezzanine floating stairs
    for (let s = 0; s < 10; s++) {
      addBox(interior, 1.35, 0.08, 0.34, -4.6, 0.72 + s * 0.32, 3.2 - s * 0.42, mats.walnutMat);
    }

    // Mezzanine upper deck
    addBox(upperVolume, 12.8, 0.32, 7.6, 0, 3.65, -4.4, mats.walnutMat);
    addBox(upperVolume, 12.8, 0.95, 0.06, 0, 4.28, -0.65, mats.glassMat, false, false, 3);
    addBox(upperVolume, 12.84, 0.06, 0.12, 0, 4.78, -0.65, mats.brassMat, false);
    addBox(upperVolume, 4.2, 0.48, 3.2, 2.6, 4.05, -4.8, mats.fabricMat); // Loft bed

    // Signature curved/ribbed timber ceiling rafters
    for (let i = 0; i < 12; i++) {
      addBox(roof, 13.6, 0.35, 0.2, 0, 6.72, -7.8 + i * 1.42, mats.walnutMat);
    }
    addBox(roof, 13.8, 0.16, 17.8, 0, 6.96, 0, mats.darkMetalMat);

    cameraPresets = {
      hero: { pos: [17, 9.5, 20], target: [0, 3.0, 0] },
      courtyard: { pos: [14, 5.5, 13], target: [-1, 2.8, -1] },
      interior: { pos: [3.2, 2.8, 12.0], target: [-1.2, 2.6, -2.5] },
      aerial: { pos: [0.1, 25, 15], target: [0, 2.0, 0] },
    };
  } else if (archetype === 'gallery') {
    // Atelier Noir Gallery — Monumental dark colonnade with luminous vitrine bays & sculpture plinths
    defaultFacade = 'obsidian';
    explodeMultipliers = { groundFloor: 0.9, interior: 1.8, upperVolume: 3.3, roof: 5.0 };
    addBox(foundation, 12.4, 0.48, 22.0, 0, 0.24, 0, mats.basaltMat);
    // Warm welcome entry ramp
    addBox(foundation, 6.2, 0.12, 2.4, 0, 0.06, 12.0, mats.slabMat, false);

    // Colonnade perimeter
    addBox(groundFloor, 11.4, 4.2, 0.5, 0, 2.58, -10.2, mats.facadeMat);
    for (let z = -9.6; z <= 9.6; z += 3.2) {
      addBox(groundFloor, 0.48, 4.2, 0.48, -5.6, 2.58, z, mats.darkMetalMat);
      addBox(groundFloor, 0.48, 4.2, 0.48, 5.6, 2.58, z, mats.darkMetalMat);
    }
    addBox(groundFloor, 0.1, 3.9, 19.2, -5.1, 2.45, 0, mats.glassMat, false, false, 2);
    addBox(groundFloor, 0.1, 3.9, 19.2, 5.1, 2.45, 0, mats.glassMat, false, false, 2);
    addBox(groundFloor, 10.2, 3.9, 0.1, 0, 2.45, 9.6, mats.glassMat, false, false, 2);

    // Exhibition plinths & art monoliths inside gallery
    for (let i = 0; i < 4; i++) {
      const z = -6.0 + i * 4.0;
      const x = i % 2 === 0 ? -2.2 : 2.2;
      addBox(interior, 1.3, 1.1, 1.3, x, 1.03, z, mats.slabMat);
      addBox(interior, 0.65, 1.15, 0.65, x, 2.15, z, i % 2 === 0 ? mats.brassMat : mats.emberMat);
    }
    // Overhead gallery track lighting strips
    addBox(upperVolume, 0.12, 0.08, 17.5, -2.2, 4.45, 0, mats.emissiveStripMat, false, false);
    addBox(upperVolume, 0.12, 0.08, 17.5, 2.2, 4.45, 0, mats.emissiveStripMat, false, false);

    // Monumental deep cantilevered cornice roof
    addBox(roof, 13.4, 0.72, 23.0, 0, 5.04, 0, mats.facadeMat);
    addBox(roof, 13.44, 0.09, 23.04, 0, 4.72, 0, mats.emberMat, false);
    addBox(roof, 5.4, 0.25, 14.0, 0, 5.52, -0.5, mats.glassMat, false, false, 3);

    landscape.add(makeTree(mats, -8.2, 0, 8.6, 0.9), makeTree(mats, 8.2, 0, -7.2, 0.95));
    cameraPresets = {
      hero: { pos: [19, 8.5, 22], target: [0, 2.4, 0] },
      courtyard: { pos: [-16, 4.8, 16], target: [0, 2.2, 0] },
      interior: { pos: [0, 2.6, 14.5], target: [0, 2.2, -3] },
      aerial: { pos: [0.1, 28, 16], target: [0, 1.5, 0] },
    };
  } else {
    // Kanso Tea & Coffee House — 2F Japanese-modern warm timber hospitality pavilion
    defaultFacade = 'travertine';
    explodeMultipliers = { groundFloor: 0.9, interior: 1.6, upperVolume: 3.2, roof: 5.2 };
    addBox(foundation, 15.6, 0.4, 18.2, 0, 0.2, 0, mats.walnutMat); // Wraparound timber deck
    addBox(foundation, 14.2, 0.14, 3.6, 0, 0.12, 10.6, mats.basaltMat, false); // Zen stone forecourt

    // Ground floor café bay
    addBox(groundFloor, 11.4, 3.5, 0.4, 0, 2.15, -5.8, mats.facadeMat);
    addBox(groundFloor, 0.4, 3.5, 10.4, -5.6, 2.15, -0.6, mats.facadeMat);
    addBox(groundFloor, 11.2, 3.3, 0.08, 0, 2.05, 4.6, mats.glassMat, false, false, 2);
    addBox(groundFloor, 0.08, 3.3, 10.2, 5.6, 2.05, -0.6, mats.glassMat, false, false, 2);
    // Warm vertical cedar screen accents
    makeLouvers(groundFloor, 16, 0.11, 3.35, 0.3, -5.2, 0.32, 2.1, 4.9, 0.12, mats.walnutMat, 0x9b6b3e);

    // Outdoor café tables on deck + interior bar counter
    addBox(interior, 6.4, 0.95, 1.3, 0, 0.88, -3.6, mats.walnutMat);
    for (let i = 0; i < 3; i++) {
      const tx = -4.2 + i * 4.2;
      addBox(interior, 1.15, 0.08, 1.15, tx, 1.1, 7.0, mats.walnutMat);
      addBox(interior, 0.2, 0.72, 0.2, tx, 0.74, 7.0, mats.darkMetalMat);
    }

    // Upper tea lounge volume + deep wraparound veranda eaves
    addBox(upperVolume, 14.8, 0.32, 13.8, 0, 4.02, -0.5, mats.darkMetalMat);
    addBox(upperVolume, 14.2, 0.06, 0.12, 0, 3.84, 6.2, mats.emissiveStripMat, false, false);
    addBox(upperVolume, 11.2, 3.2, 9.6, 0, 5.78, -1.0, mats.facadeMat);
    addBox(upperVolume, 10.4, 2.6, 0.1, 0, 5.7, 3.85, mats.glassMat, false, false, 3);
    makeLouvers(upperVolume, 20, 0.1, 3.0, 0.28, -4.8, 0.5, 5.75, 4.15, 0.2, mats.walnutMat, 0xa27143);

    // Signature wide Japanese overhanging hipped-modern flat canopy
    addBox(roof, 16.8, 0.34, 15.8, 0, 7.56, -0.6, mats.darkMetalMat);
    addBox(roof, 16.84, 0.08, 0.12, 0, 7.4, 7.3, mats.emberMat, false);
    addBox(roof, 7.4, 0.22, 4.4, 0, 7.82, -0.8, mats.walnutMat, false);

    landscape.add(
      makeTree(mats, -8.8, 0, 5.4, 1.0),
      makeTree(mats, 8.8, 0, 4.8, 0.9),
      makeTree(mats, 7.8, 0, -6.6, 1.05),
    );
    cameraPresets = {
      hero: { pos: [18, 9.2, 21], target: [0, 2.8, 0.5] },
      courtyard: { pos: [-15, 5.0, 14], target: [0, 2.2, 1.5] },
      interior: { pos: [2.2, 2.6, 10.8], target: [0, 2.2, -2.5] },
      aerial: { pos: [0.1, 27, 15], target: [0, 1.8, 0] },
    };
  }

  return {
    root,
    layers: { foundation, groundFloor, interior, upperVolume, roof, landscape },
    defaultFacade,
    cameraPresets,
    explodeMultipliers,
    dispose: collectDisposer(root),
  };
}
