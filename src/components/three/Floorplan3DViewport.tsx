import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Layers,
  Map,
  RotateCcw,
} from 'lucide-react';
import type { Asset, AssetType, Building, Vec3 } from '../../services/types';
import { ASSET_TYPE_LABELS, STATUS_META } from '../../utils/fireguardRules';
import {
  buildAssetMarkerGroup,
  buildProceduralFloorGroup,
} from './proceduralModels';
import { Floorplan2DView } from './Floorplan2DView';

export type View3DMode = 'single' | 'all' | 'exploded' | 'top2d';

interface Floorplan3DViewportProps {
  building: Building;
  assets: Asset[];
  selectedFloorId: string;
  selectedAssetId: string | null;
  darkMode: boolean;
  readOnly?: boolean;
  placementType?: AssetType | null;
  repositioningAssetId?: string | null;
  calibrationMode?: boolean;
  visibleTypes?: Record<AssetType, boolean>;
  cameraFocusNonce?: number;
  cameraFocusAssetId?: string | null;
  onSelectFloor: (floorId: string) => void;
  onSelectAsset: (assetId: string | null) => void;
  onPlaceOrMoveAsset?: (pos: Vec3, floorId: string) => void;
  onCalibrationPoint?: (pt: { x: number; z: number }) => void;
}

const _camTargetVec = new THREE.Vector3();
const _camPosVec = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Floorplan3DViewport: React.FC<Floorplan3DViewportProps> = ({
  building,
  assets,
  selectedFloorId,
  selectedAssetId,
  darkMode,
  readOnly = false,
  placementType = null,
  repositioningAssetId = null,
  calibrationMode = false,
  visibleTypes,
  cameraFocusNonce,
  cameraFocusAssetId,
  onSelectFloor,
  onSelectAsset,
  onPlaceOrMoveAsset,
  onCalibrationPoint,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<View3DMode>('single');
  const [wallOpacity, setWallOpacity] = useState(0.86);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoveredAsset, setHoveredAsset] = useState<{
    asset: Asset;
    x: number;
    y: number;
  } | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Refs for stable Three.js lifecycle without tearing down WebGL on React state changes
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    floorGroups: globalThis.Map<string, THREE.Group>;
    floorSurfaces: THREE.Mesh[];
    assetHitboxes: THREE.Mesh[];
    pulseRings: THREE.Mesh[];
    wallMaterials: THREE.MeshStandardMaterial[];
    contentRoot: THREE.Group;
    requestRender: () => void;
    flyTo: (target: Vec3, offset?: Vec3) => void;
    resetView: () => void;
    isSoftwareGl: boolean;
  } | null>(null);

  const propsRef = useRef({
    building,
    assets,
    selectedFloorId,
    selectedAssetId,
    placementType,
    repositioningAssetId,
    calibrationMode,
    readOnly,
    viewMode,
    onSelectAsset,
    onPlaceOrMoveAsset,
    onCalibrationPoint,
  });
  propsRef.current = {
    building,
    assets,
    selectedFloorId,
    selectedAssetId,
    placementType,
    repositioningAssetId,
    calibrationMode,
    readOnly,
    viewMode,
    onSelectAsset,
    onPlaceOrMoveAsset,
    onCalibrationPoint,
  };

  // 1. Mount WebGLRenderer & Scene ONCE
  useEffect(() => {
    if (viewMode === 'top2d') return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = darkMode ? 0x0f172a : 0xdce4ee;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 48, 120);

    // Studio RoomEnvironment for crisp PBR metallic reflections on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Warm/cool architectural lighting rig (1 shadow caster max)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    keyLight.position.set(22, 34, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 22;
    keyLight.shadow.camera.bottom = -22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Subtle ground architectural reference grid under floor 1
    const grid = new THREE.GridHelper(48, 24, 0x94a3b8, 0xcbd5e1);
    grid.position.y = -0.36;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    scene.add(grid);

    const contentRoot = new THREE.Group();
    scene.add(contentRoot);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 220);
    const initFloor = propsRef.current.building.floors.find(
      (f) => f.id === propsRef.current.selectedFloorId
    );
    const initY = initFloor?.elevationY ?? 0;
    camera.position.set(22, initY + 21, 24);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 6;
    controls.maxDistance = 68;
    controls.target.set(0, initY + 1.0, 0);
    controls.update();

    // Camera transition state & exploded view state
    let flyActive = false;
    const flyDestPos = new THREE.Vector3();
    const flyDestTarget = new THREE.Vector3();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth camera fly-to damping
        if (flyActive) {
          const alpha = 1 - Math.exp(-6.5 * dt);
          camera.position.lerp(flyDestPos, alpha);
          controls.target.lerp(flyDestTarget, alpha);
          if (
            camera.position.distanceTo(flyDestPos) < 0.08 &&
            controls.target.distanceTo(flyDestTarget) < 0.08
          ) {
            camera.position.copy(flyDestPos);
            controls.target.copy(flyDestTarget);
            flyActive = false;
          } else {
            needsMoreFrames = true;
          }
        }

        // Smooth exploded floor separation damping
        const eng = engineRef.current;
        if (eng) {
          const isExploded = propsRef.current.viewMode === 'exploded';
          eng.floorGroups.forEach((grp) => {
            const baseY = Number(grp.userData.baseElevationY || 0);
            const targetY = isExploded ? baseY * 2.15 : baseY;
            const diff = Math.abs(grp.position.y - targetY);
            if (diff > 0.015) {
              grp.position.y = THREE.MathUtils.damp(grp.position.y, targetY, 7, dt);
              needsMoreFrames = true;
            } else {
              grp.position.y = targetY;
            }
          });

          // Animate pulsing critical beacons gently on GPU; static high-visibility on software WebGL
          if (!isSoftwareGl && eng.pulseRings.length > 0) {
            const phase = (now * 0.0022) % 1;
            const sc = 0.85 + phase * 1.15;
            const op = Math.max(0.15, (1 - phase) * 0.9);
            for (const pr of eng.pulseRings) {
              pr.scale.set(sc, sc, 1);
              (pr.material as THREE.MeshBasicMaterial).opacity = op;
            }
            needsMoreFrames = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    const onControlStart = () => {
      flyActive = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Raycasting for click selection, hover tooltip, placement, and calibration
    const raycaster = new THREE.Raycaster();
    let pointerDownXY = { x: 0, y: 0 };
    let lastHoverTs = 0;

    const updateMouseNDC = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      return rect;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 65) return;
      lastHoverTs = now;
      const eng = engineRef.current;
      if (!eng) return;

      const rect = updateMouseNDC(e);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(eng.assetHitboxes, false);
      if (hits.length > 0) {
        const assetId = hits[0].object.userData.assetId as string;
        const found = propsRef.current.assets.find((a) => a.id === assetId);
        if (found) {
          renderer.domElement.style.cursor = 'pointer';
          setHoveredAsset({
            asset: found,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
          return;
        }
      }
      renderer.domElement.style.cursor =
        propsRef.current.placementType ||
        propsRef.current.repositioningAssetId ||
        propsRef.current.calibrationMode
          ? 'crosshair'
          : 'grab';
      setHoveredAsset(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(
        e.clientX - pointerDownXY.x,
        e.clientY - pointerDownXY.y
      );
      if (moved > 6) return; // Ignore orbit drag release

      const eng = engineRef.current;
      if (!eng) return;
      updateMouseNDC(e);
      raycaster.setFromCamera(_rayMouse, camera);

      const cur = propsRef.current;

      // Calibration mode: click 2 points on floor surface
      if (!cur.readOnly && cur.calibrationMode && cur.onCalibrationPoint) {
        const floorHits = raycaster.intersectObjects(eng.floorSurfaces, false);
        if (floorHits.length > 0) {
          const p = floorHits[0].point;
          cur.onCalibrationPoint({ x: Number(p.x.toFixed(2)), z: Number(p.z.toFixed(2)) });
        }
        return;
      }

      // Placement or Repositioning mode
      if (
        !cur.readOnly &&
        (cur.placementType || cur.repositioningAssetId) &&
        cur.onPlaceOrMoveAsset
      ) {
        const floorHits = raycaster.intersectObjects(eng.floorSurfaces, false);
        if (floorHits.length > 0) {
          const hit = floorHits[0];
          const fId = String(hit.object.userData.floorId || cur.selectedFloorId);
          const floorObj = cur.building.floors.find((f) => f.id === fId);
          const baseY = floorObj?.elevationY ?? 0;
          cur.onPlaceOrMoveAsset(
            {
              x: Number(hit.point.x.toFixed(2)),
              y: baseY,
              z: Number(hit.point.z.toFixed(2)),
            },
            fId
          );
          return;
        }
      }

      // Select asset marker
      const hits = raycaster.intersectObjects(eng.assetHitboxes, false);
      if (hits.length > 0) {
        const assetId = hits[0].object.userData.assetId as string;
        cur.onSelectAsset(assetId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    const flyTo = (target: Vec3, offset?: Vec3) => {
      flyDestTarget.set(target.x, target.y + 0.6, target.z);
      const ox = offset?.x ?? 6.2;
      const oy = offset?.y ?? 5.8;
      const oz = offset?.z ?? 6.8;
      flyDestPos.set(target.x + ox, target.y + oy, target.z + oz);
      if (isSoftwareGl) {
        camera.position.copy(flyDestPos);
        controls.target.copy(flyDestTarget);
        flyActive = false;
      } else {
        flyActive = true;
      }
      requestRender();
    };

    const resetView = () => {
      const f = propsRef.current.building.floors.find(
        (fl) => fl.id === propsRef.current.selectedFloorId
      );
      const y =
        propsRef.current.viewMode === 'single' ? (f?.elevationY ?? 0) : 3.5;
      _camTargetVec.set(0, y + 0.8, 0);
      _camPosVec.set(
        propsRef.current.viewMode === 'single' ? 18 : 25,
        y + (propsRef.current.viewMode === 'single' ? 16 : 22),
        propsRef.current.viewMode === 'single' ? 19 : 25
      );
      flyDestTarget.copy(_camTargetVec);
      flyDestPos.copy(_camPosVec);
      if (isSoftwareGl) {
        camera.position.copy(flyDestPos);
        controls.target.copy(flyDestTarget);
        flyActive = false;
      } else {
        flyActive = true;
      }
      requestRender();
    };

    engineRef.current = {
      renderer,
      scene,
      camera,
      controls,
      floorGroups: new globalThis.Map(),
      floorSurfaces: [],
      assetHitboxes: [],
      pulseRings: [],
      wallMaterials: [],
      contentRoot,
      requestRender,
      flyTo,
      resetView,
      isSoftwareGl,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [viewMode === 'top2d']);

  // 2. Sync Theme Background / Fog
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const bgHex = darkMode ? 0x0f172a : 0xdce4ee;
    eng.scene.background = new THREE.Color(bgHex);
    eng.scene.fog = new THREE.Fog(bgHex, 48, 120);
    eng.requestRender();
  }, [darkMode]);

  // 3. Rebuild Floors & Asset Markers cleanly when building/assets/filters change
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || viewMode === 'top2d') return;

    // Clear previous scene content
    while (eng.contentRoot.children.length > 0) {
      eng.contentRoot.remove(eng.contentRoot.children[0]);
    }
    eng.floorGroups.clear();
    eng.floorSurfaces = [];
    eng.assetHitboxes = [];
    eng.pulseRings = [];
    eng.wallMaterials = [];

    const maxAniso = eng.renderer.capabilities.getMaxAnisotropy();
    const gltfLoader = new GLTFLoader();

    const floorsToShow =
      viewMode === 'single'
        ? building.floors.filter((f) => f.id === selectedFloorId)
        : building.floors;

    for (const floor of floorsToShow) {
      const { group, floorSurfaceMesh, wallMaterials } = buildProceduralFloorGroup(
        floor,
        {
          wallOpacity,
          maxAnisotropy: maxAniso,
          isDark: darkMode,
        }
      );

      const initialY =
        viewMode === 'exploded' ? floor.elevationY * 2.15 : floor.elevationY;
      group.position.y = initialY;
      eng.contentRoot.add(group);
      eng.floorGroups.set(floor.id, group);
      eng.floorSurfaces.push(floorSurfaceMesh);
      eng.wallMaterials.push(...wallMaterials);

      // Optional uploaded GLB/GLTF model for this floor
      if (floor.customGlbUrl) {
        gltfLoader.load(
          floor.customGlbUrl,
          (gltf) => {
            gltf.scene.position.set(0, 0.05, 0);
            group.add(gltf.scene);
            eng.requestRender();
          },
          undefined,
          () => {
            // fallback safely to procedural floor
          }
        );
      }

      // Add asset markers belonging to this floor
      const floorAssets = assets.filter(
        (a) =>
          a.floorId === floor.id &&
          (!visibleTypes || visibleTypes[a.type] !== false)
      );

      for (const asset of floorAssets) {
        const localY = Math.max(0, asset.position.y - floor.elevationY);
        const { group: markerGroup, hitMesh, pulseRing } = buildAssetMarkerGroup(
          asset,
          asset.id === selectedAssetId
        );
        markerGroup.position.set(asset.position.x, localY, asset.position.z);
        group.add(markerGroup);
        eng.assetHitboxes.push(hitMesh);
        if (pulseRing) eng.pulseRings.push(pulseRing);
      }
    }

    eng.requestRender();
  }, [
    building,
    assets,
    selectedFloorId,
    selectedAssetId,
    viewMode,
    wallOpacity,
    darkMode,
    visibleTypes,
  ]);

  // 4. Handle Fly-to Camera Request
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !cameraFocusAssetId || !cameraFocusNonce) return;
    const targetAsset = assets.find((a) => a.id === cameraFocusAssetId);
    if (!targetAsset) return;
    const floorObj = building.floors.find((f) => f.id === targetAsset.floorId);
    const floorBaseY = floorObj?.elevationY ?? 0;
    const yFactor = viewMode === 'exploded' ? 2.15 : 1;
    const worldY = floorBaseY * yFactor + (targetAsset.position.y - floorBaseY);
    eng.flyTo({ x: targetAsset.position.x, y: worldY, z: targetAsset.position.z });
  }, [cameraFocusNonce, cameraFocusAssetId]);

  const activeFloor =
    building.floors.find((f) => f.id === selectedFloorId) || building.floors[0];
  const floorAssetsFor2D = assets.filter(
    (a) =>
      a.floorId === activeFloor.id &&
      (!visibleTypes || visibleTypes[a.type] !== false)
  );

  return (
    <div
      className="relative w-full h-full min-h-[420px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#EEF2F6] dark:bg-slate-900"
      data-testid="floorplan-3d-viewport"
      data-view-mode={viewMode}
      data-floor-id={selectedFloorId}
    >
      {/* Dedicated isolated WebGL canvas container OR 2D Blueprint fallback */}
      {viewMode === 'top2d' || webglError ? (
        <Floorplan2DView
          floor={activeFloor}
          assets={floorAssetsFor2D}
          selectedAssetId={selectedAssetId}
          placementMode={Boolean(!readOnly && (placementType || repositioningAssetId))}
          onSelectAsset={(id) => onSelectAsset(id)}
          onClickFloorCoords={(x, z) => {
            if (onPlaceOrMoveAsset) {
              onPlaceOrMoveAsset({ x, y: activeFloor.elevationY, z }, activeFloor.id);
            }
          }}
        />
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}

      {/* Minimal Top-Left Context Label */}
      <div className="absolute top-3 left-3 z-10 pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 exium-glass text-xs font-medium text-[var(--exium-fg)]">
          <span>{building.name}</span>
          <span aria-hidden="true" className="text-[var(--exium-border-strong)]">
            ·
          </span>
          <span className="text-[var(--exium-fg-muted)]">
            {viewMode === 'single' || viewMode === 'top2d'
              ? activeFloor.name
              : `Semua Lantai (${building.floors.length})`}
          </span>
        </div>
        {!readOnly && (placementType || repositioningAssetId || calibrationMode) && (
          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 exium-btn-solid text-xs font-semibold">
            <Crosshair className="w-3.5 h-3.5" />
            <span>
              {calibrationMode
                ? 'Mode Kalibrasi Skala: Klik 2 titik di permukaan lantai'
                : repositioningAssetId
                  ? 'Mode Pindah Posisi: Klik lokasi baru di lantai 3D'
                  : `Mode Penempatan ${ASSET_TYPE_LABELS[placementType!]}: Klik permukaan lantai 3D`}
            </span>
          </div>
        )}
      </div>

      {/* Hover Tooltip (Exium Dark Glass) */}
      {hoveredAsset && viewMode !== 'top2d' && (
        <div
          className="absolute z-20 pointer-events-none px-2.5 py-1.5 bg-[#171717]/90 backdrop-blur-md text-white text-xs shadow-lg border border-white/15 max-w-[220px]"
          style={{
            left: Math.min(hoveredAsset.x + 14, 520),
            top: Math.max(12, hoveredAsset.y - 44),
            borderRadius: 'var(--exium-radius-component)',
          }}
        >
          <div className="font-mono font-semibold text-[11px]">
            {hoveredAsset.asset.code}
          </div>
          <div className="truncate text-[#ededed]">{hoveredAsset.asset.name}</div>
          <div className="text-[11px] text-[#cccccc] mt-0.5">
            {ASSET_TYPE_LABELS[hoveredAsset.asset.type]} ·{' '}
            {STATUS_META[hoveredAsset.asset.status].label}
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Exium Frosted Glass Layer) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[calc(100%-24px)] max-w-[820px] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-label={dockCollapsed ? 'Tampilkan kontrol 3D' : 'Sembunyikan kontrol 3D'}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-t-lg bg-[var(--exium-bg-body-alpha)] backdrop-blur-md border border-b-0 border-[var(--exium-glass-border)] text-[11px] font-medium text-[var(--exium-fg-muted)] hover:text-[var(--exium-fg)]"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Kontrol Denah</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Sembunyikan Kontrol</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 exium-glass">
            {/* Floor selector */}
            <div
              className="flex items-center gap-0.5 bg-[var(--exium-an0)] p-0.5"
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              {building.floors.map((fl) => {
                const active =
                  selectedFloorId === fl.id && (viewMode === 'single' || viewMode === 'top2d');
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => {
                      onSelectFloor(fl.id);
                      if (viewMode === 'all' || viewMode === 'exploded') {
                        setViewMode('single');
                      }
                    }}
                    className={`px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'exium-btn-solid'
                        : 'text-[var(--exium-fg-muted)] hover:text-[var(--exium-fg)]'
                    }`}
                    style={!active ? { borderRadius: 'var(--exium-radius-component)' } : undefined}
                  >
                    Lt.{fl.level}
                  </button>
                );
              })}
            </div>

            {/* View modes */}
            <div
              className="flex items-center gap-0.5 bg-[var(--exium-an0)] p-0.5"
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  viewMode === 'single'
                    ? 'bg-[var(--exium-bg-body)] text-[var(--exium-fg)] shadow-xs'
                    : 'text-[var(--exium-fg-muted)]'
                }`}
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                Tunggal
              </button>
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className={`px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      viewMode === 'all'
                        ? 'bg-[var(--exium-bg-body)] text-[var(--exium-fg)] shadow-xs'
                        : 'text-[var(--exium-fg-muted)]'
                    }`}
                    style={{ borderRadius: 'var(--exium-radius-component)' }}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('exploded')}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      viewMode === 'exploded'
                        ? 'bg-[var(--exium-bg-body)] text-[var(--exium-fg)] shadow-xs'
                        : 'text-[var(--exium-fg-muted)]'
                    }`}
                    style={{ borderRadius: 'var(--exium-radius-component)' }}
                  >
                    <Layers className="w-3 h-3" />
                    <span>Exploded</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setViewMode('top2d')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  viewMode === 'top2d'
                    ? 'bg-[var(--exium-bg-body)] text-[var(--exium-fg)] shadow-xs'
                    : 'text-[var(--exium-fg-muted)]'
                }`}
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                <Map className="w-3 h-3" />
                <span>2D</span>
              </button>
            </div>

            {/* Wall transparency slider & reset camera */}
            <div className="flex items-center gap-2">
              {viewMode !== 'top2d' && (
                <>
                  <label className="hidden sm:flex items-center gap-1 text-[11px] text-[var(--exium-fg-muted)]">
                    <Eye className="w-3.5 h-3.5" />
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={wallOpacity}
                      onChange={(e) => setWallOpacity(Number(e.target.value))}
                      aria-label="Transparansi dinding 3D"
                      className="w-14"
                      style={{ accentColor: 'var(--exium-accent-solid)' }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetView()}
                    aria-label="Reset sudut kamera 3D"
                    className="inline-flex items-center gap-1 px-2 py-1 border border-[var(--exium-border)] text-[11px] font-medium text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)] whitespace-nowrap"
                    style={{ borderRadius: 'var(--exium-radius-component)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
