import * as THREE from 'three';
import type { Asset, AssetStatus, AssetType, Floor, WallSegment2D } from '../../services/types';
import { computeWallExtrusionMetrics, STATUS_META } from '../../utils/fireguardRules';

let cachedFloorTexture: THREE.CanvasTexture | null = null;
let cachedShadowTexture: THREE.CanvasTexture | null = null;

export function getArchitecturalFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (cachedFloorTexture) return cachedFloorTexture;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EAECEF';
    ctx.fillRect(0, 0, size, size);

    // Subtle tile grout grid
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
    ctx.lineWidth = 2;
    const step = size / 4;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }

    // Subtle architectural speckle
    ctx.fillStyle = 'rgba(71, 85, 105, 0.05)';
    for (let i = 0; i < 180; i++) {
      const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const ry = (Math.sin(i * 78.233) * 43758.5453) % 1;
      ctx.fillRect(Math.abs(rx) * size, Math.abs(ry) * size, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  cachedFloorTexture = tex;
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTexture) return cachedShadowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      4,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.2)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  cachedShadowTexture = tex;
  return tex;
}

/**
 * Membangun 1 lantai gedung secara prosedural: pelat lantai bertekstur, zona warna,
 * dinding berjamb pintu, kolom struktural, dan label elevasi.
 */
export function buildProceduralFloorGroup(
  floor: Floor,
  opts: {
    wallOpacity: number;
    maxAnisotropy: number;
    isDark: boolean;
  }
): {
  group: THREE.Group;
  floorSurfaceMesh: THREE.Mesh;
  wallMaterials: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  group.name = `floor_${floor.id}`;
  group.userData = { floorId: floor.id, baseElevationY: floor.elevationY };

  const wallMaterials: THREE.MeshStandardMaterial[] = [];

  // 1. Floor slab (top surface at local y = 0)
  const slabThickness = 0.28;
  const floorTex = getArchitecturalFloorTexture(opts.maxAnisotropy);
  const slabMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.isDark ? '#334155' : floor.floorColor || '#E5E7EB'),
    map: floorTex,
    roughness: 0.78,
    metalness: 0.06,
  });
  const slabGeo = new THREE.BoxGeometry(floor.width, slabThickness, floor.depth);
  const floorSurfaceMesh = new THREE.Mesh(slabGeo, slabMat);
  floorSurfaceMesh.position.set(0, -slabThickness / 2, 0);
  floorSurfaceMesh.receiveShadow = true;
  floorSurfaceMesh.userData = { isFloorSurface: true, floorId: floor.id };
  group.add(floorSurfaceMesh);

  // Architectural perimeter slab trim
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.isDark ? 0x1e293b : 0x94a3b8,
    roughness: 0.55,
    metalness: 0.2,
  });
  const trimGeo = new THREE.BoxGeometry(floor.width + 0.35, 0.14, floor.depth + 0.35);
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.set(0, -slabThickness - 0.03, 0);
  group.add(trimMesh);

  // 2. Room Zone subtle floor overlays (offset +0.02 on Y to avoid Z-fighting)
  for (const zone of floor.zones) {
    const zoneGeo = new THREE.PlaneGeometry(zone.bounds.width, zone.bounds.depth);
    const zoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(zone.color),
      transparent: true,
      opacity: opts.isDark ? 0.16 : 0.11,
      roughness: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    zoneMesh.rotation.x = -Math.PI / 2;
    zoneMesh.position.set(zone.bounds.x, 0.02, zone.bounds.z);
    group.add(zoneMesh);
  }

  // 3. Walls with doorway lintel framing (high architectural figure-ground contrast)
  const wallMat = new THREE.MeshStandardMaterial({
    color: opts.isDark ? 0x64748b : 0xcbd5e1,
    roughness: 0.62,
    metalness: 0.1,
    transparent: opts.wallOpacity < 0.99,
    opacity: opts.wallOpacity,
  });
  wallMaterials.push(wallMat);

  const wallCapMat = new THREE.MeshStandardMaterial({
    color: opts.isDark ? 0x94a3b8 : 0x475569,
    roughness: 0.42,
    metalness: 0.22,
    transparent: opts.wallOpacity < 0.99,
    opacity: Math.min(1, opts.wallOpacity + 0.12),
  });
  wallMaterials.push(wallCapMat);

  for (const wall of floor.walls) {
    addWallWithOptionalDoor(group, wall, wallMat, wallCapMat);
  }

  // 4. Structural architectural columns at corners & mid-spans
  const colGeo = new THREE.BoxGeometry(0.42, 3.22, 0.42);
  const colMat = new THREE.MeshStandardMaterial({
    color: opts.isDark ? 0x475569 : 0x94a3b8,
    roughness: 0.55,
    metalness: 0.15,
    transparent: opts.wallOpacity < 0.99,
    opacity: Math.min(1, opts.wallOpacity + 0.12),
  });
  wallMaterials.push(colMat);

  const hw = floor.width / 2;
  const hd = floor.depth / 2;
  const colPositions: [number, number][] = [
    [-hw, -hd],
    [0, -hd],
    [hw, -hd],
    [-hw, hd],
    [0, hd],
    [hw, hd],
    [-hw, 0],
    [hw, 0],
  ];
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(cx, 1.61, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
  }

  return { group, floorSurfaceMesh, wallMaterials };
}

function addWallWithOptionalDoor(
  parent: THREE.Group,
  wall: WallSegment2D,
  wallMat: THREE.MeshStandardMaterial,
  capMat: THREE.MeshStandardMaterial
) {
  const { length, centerX, centerZ, angleY } = computeWallExtrusionMetrics(wall);
  if (length < 0.1) return;

  const wallGroup = new THREE.Group();
  wallGroup.position.set(centerX, 0, centerZ);
  wallGroup.rotation.y = angleY;

  const h = wall.height || 3.0;
  const t = wall.thickness || 0.2;

  if (wall.hasDoor && length >= 3.2) {
    const doorWidth = 1.6;
    const doorHeight = Math.min(2.2, h - 0.5);
    const sideLen = (length - doorWidth) / 2;

    // Left jamb
    const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(sideLen, h, t), wallMat);
    leftMesh.position.set(-(doorWidth / 2 + sideLen / 2), h / 2, 0);
    leftMesh.castShadow = true;
    leftMesh.receiveShadow = true;
    wallGroup.add(leftMesh);

    // Right jamb
    const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(sideLen, h, t), wallMat);
    rightMesh.position.set(doorWidth / 2 + sideLen / 2, h / 2, 0);
    rightMesh.castShadow = true;
    rightMesh.receiveShadow = true;
    wallGroup.add(rightMesh);

    // Lintel beam above doorway
    const lintelH = h - doorHeight;
    if (lintelH > 0.15) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, lintelH, t), wallMat);
      lintel.position.set(0, doorHeight + lintelH / 2, 0);
      wallGroup.add(lintel);
    }

    // Door frame accent trim
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.45,
    });
    const postGeo = new THREE.BoxGeometry(0.08, doorHeight, t + 0.04);
    const postL = new THREE.Mesh(postGeo, frameMat);
    postL.position.set(-doorWidth / 2, doorHeight / 2, 0);
    const postR = new THREE.Mesh(postGeo, frameMat);
    postR.position.set(doorWidth / 2, doorHeight / 2, 0);
    wallGroup.add(postL, postR);
  } else {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, h, t), wallMat);
    mesh.position.set(0, h / 2, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wallGroup.add(mesh);
  }

  // Top parapet cap strip for crisp silhouette
  const cap = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, t + 0.04), capMat);
  cap.position.set(0, h + 0.03, 0);
  wallGroup.add(cap);

  parent.add(wallGroup);
}

/**
 * Membangun model 3D komposit (3–7 komponen) untuk setiap jenis alat keselamatan gedung.
 * Pivot terletak di tengah bawah agar menapak presisi di lantai/dinding.
 */
export function buildAssetMarkerGroup(
  asset: Asset,
  isSelected: boolean
): {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  pulseRing?: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = `asset_${asset.id}`;
  group.userData = { assetId: asset.id, floorId: asset.floorId };

  const statusColor = new THREE.Color(STATUS_META[asset.status].colorHex);
  const isFloorProp =
    asset.type !== 'SMOKE_DETECTOR' &&
    asset.type !== 'SPRINKLER' &&
    asset.type !== 'FIRE_ALARM' &&
    asset.type !== 'EMERGENCY_EXIT';

  // Build composite 3D equipment silhouette
  const model = buildEquipmentComposite(asset.type, asset.status);
  group.add(model);

  // Ground contact shadow + status base halo
  if (isFloorProp) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 20),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    group.add(shadow);
  }

  // Crisp status indicator ring
  const ringGeo = new THREE.RingGeometry(0.46, 0.62, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: statusColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: isSelected ? 0.98 : 0.78,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = isFloorProp ? 0.035 : -0.18;
  group.add(ringMesh);

  // Selection elevation pillar highlight
  if (isSelected) {
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.84, 32),
      new THREE.MeshBasicMaterial({
        color: 0xea580c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = isFloorProp ? 0.05 : -0.16;
    selRing.renderOrder = 19;
    group.add(selRing);
  }

  // X-ray pulsing alert beacon visible through walls for critical status
  let pulseRing: THREE.Mesh | undefined;
  if (asset.status === 'critical') {
    const pulseGeo = new THREE.RingGeometry(0.55, 0.85, 32);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      depthWrite: false,
    });
    pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = isFloorProp ? 0.65 : 0;
    pulseRing.renderOrder = 22;
    pulseRing.userData = { isPulseRing: true };
    group.add(pulseRing);

    // Vertical beacon pin for visibility across walls
    const pinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.3, 10),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.75,
        depthTest: false,
      })
    );
    pinMesh.position.y = isFloorProp ? 1.55 : -0.6;
    pinMesh.renderOrder = 21;
    group.add(pinMesh);
  }

  // Simplified invisible collision hitbox for fast raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 1.6, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = isFloorProp ? 0.8 : 0;
  hitMesh.userData = { assetId: asset.id, isAssetHitbox: true };
  group.add(hitMesh);

  return { group, hitMesh, pulseRing };
}

function buildEquipmentComposite(type: AssetType, status: AssetStatus): THREE.Group {
  const g = new THREE.Group();
  const statusHex = new THREE.Color(STATUS_META[status].colorHex);

  const redBody = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.3,
    metalness: 0.25,
  });
  const darkMatte = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.1,
  });
  const brushedMetal = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.22,
    metalness: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.82,
  });
  const whiteEnamel = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    metalness: 0.12,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.35,
    metalness: 0.15,
  });
  const statusAccent = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: status === 'critical' ? 0.5 : 0.2,
    roughness: 0.35,
    metalness: 0.2,
  });

  switch (type) {
    case 'APAR': {
      // Base boot ring
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.08, 18), darkMatte);
      base.position.y = 0.04;
      // Main red pressurized cylinder
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.72, 20), redBody);
      cyl.position.y = 0.44;
      cyl.castShadow = true;
      // Rounded dome shoulder
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        redBody
      );
      dome.position.y = 0.8;
      // Instruction label band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.226, 0.226, 0.22, 18), whiteEnamel);
      band.position.y = 0.5;
      // Metallic valve neck & squeeze lever
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 12), brushedMetal);
      neck.position.y = 1.06;
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), darkMatte);
      lever.position.set(0.08, 1.15, 0);
      lever.rotation.z = 0.2;
      // Curved black discharge hose
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.04, 1.08, 0),
        new THREE.Vector3(-0.26, 0.96, 0.08),
        new THREE.Vector3(-0.28, 0.48, 0.12),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.028, 8, false), darkMatte);
      // Pressure gauge dial
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), statusAccent);
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(0, 1.08, 0.07);

      g.add(base, cyl, dome, band, neck, lever, hose, gauge);
      break;
    }

    case 'HYDRANT': {
      // Recessed steel hydrant cabinet
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.15, 0.34), redBody);
      box.position.y = 0.62;
      box.castShadow = true;
      // Outer metallic bezel frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.21, 0.06), darkMatte);
      frame.position.set(0, 0.62, 0.16);
      // Inspection window recess
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.54, 0.54),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.15,
          metalness: 0.65,
        })
      );
      glass.position.set(0, 0.78, 0.195);
      // Coiled white hose ring visible in cabinet
      const hoseCoil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 10, 20), whiteEnamel);
      hoseCoil.position.set(0, 0.78, 0.21);
      // Chrome valve handwheel
      const valve = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 14), brassMat);
      valve.position.set(0, 0.32, 0.21);
      // Status indicator bar
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), statusAccent);
      topBar.position.set(0, 1.25, 0.12);

      g.add(box, frame, glass, hoseCoil, valve, topBar);
      break;
    }

    case 'SMOKE_DETECTOR': {
      const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 20), whiteEnamel);
      const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.12, 20), darkMatte);
      chamber.position.y = -0.09;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.06, 20), whiteEnamel);
      cap.position.y = -0.17;
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), statusAccent);
      led.position.set(0.12, -0.2, 0);
      g.add(mount, chamber, cap, led);
      break;
    }

    case 'SPRINKLER': {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18), brushedMetal);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.18, 12), brassMat);
      stem.position.y = -0.1;
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), statusAccent);
      bulb.position.y = -0.22;
      const deflector = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.03, 16), brassMat);
      deflector.position.y = -0.3;
      g.add(flange, stem, bulb, deflector);
      break;
    }

    case 'FIRE_ALARM': {
      const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.14), redBody);
      const recess = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.04), whiteEnamel);
      recess.position.set(0, -0.04, 0.07);
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        redBody
      );
      bell.rotation.x = Math.PI / 2;
      bell.position.set(0, 0.34, 0.05);
      const striker = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), brushedMetal);
      striker.position.set(0, 0.2, 0.06);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.08), statusAccent);
      beacon.position.set(0, 0.56, 0.05);
      g.add(backplate, recess, bell, striker, beacon);
      break;
    }

    case 'EMERGENCY_EXIT': {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.14), brushedMetal);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.04), emeraldMat);
      face.position.z = 0.07;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.05), whiteEnamel);
      strip.position.z = 0.085;
      const mountL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 8), darkMatte);
      mountL.position.set(-0.32, 0.32, 0);
      const mountR = mountL.clone();
      mountR.position.x = 0.32;
      g.add(housing, face, strip, mountL, mountR);
      break;
    }

    case 'P3K': {
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.26), whiteEnamel);
      cabinet.position.y = 0.55;
      cabinet.castShadow = true;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.18), darkMatte);
      stand.position.y = 0.15;
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.04), emeraldMat);
      crossV.position.set(0, 0.56, 0.13);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.04), emeraldMat);
      crossH.position.set(0, 0.56, 0.13);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.05), brushedMetal);
      handle.position.set(0.24, 0.56, 0.14);
      g.add(stand, cabinet, crossV, crossH, handle);
      break;
    }

    case 'ASSEMBLY_POINT': {
      const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.16, 16), darkMatte);
      footing.position.y = 0.08;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 12), brushedMetal);
      pole.position.y = 1.08;
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.08), emeraldMat);
      board.position.y = 1.9;
      board.castShadow = true;
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.09), whiteEnamel);
      inner.position.y = 1.9;
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.1), emeraldMat);
      core.position.y = 1.9;
      g.add(footing, pole, board, inner, core);
      break;
    }
  }

  return g;
}
