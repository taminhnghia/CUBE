import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Locale } from '../types.ts';

type HeroMood = 'dawn' | 'day' | 'sunset' | 'night';

interface HotspotDef {
  id: string;
  pos: [number, number, number];
  title: Record<Locale, string>;
  note: Record<Locale, string>;
}

const HOTSPOTS: HotspotDef[] = [
  {
    id: 'louvers',
    pos: [-3.9, 4.9, 3.0],
    title: { vi: 'Lam gỗ Teak', en: 'Teak Louvers', ja: 'チーク縦格子' },
    note: {
      vi: 'Lọc nắng hướng Tây thông minh, hạ nhiệt độ mặt đứng 3–4°C tự nhiên.',
      en: 'Screens western glare and cuts facade heat gain by 3–4°C passively.',
      ja: '西日を遮り外壁温度を自然に3〜4°C低減します。',
    },
  },
  {
    id: 'cantilever',
    pos: [1.9, 5.2, 3.1],
    title: { vi: 'Khối Console 6m', en: '6m Cantilever', ja: '6m片持ちスラブ' },
    note: {
      vi: 'Kết cấu bê tông dự ứng lực tạo mái hiên nổi không cột chắn tầm nhìn.',
      en: 'Post-tensioned concrete eave floating cleanly without perimeter columns.',
      ja: '無柱の深い軒をつくるポストテンション構造。',
    },
  },
  {
    id: 'glazing',
    pos: [-0.8, 2.5, 2.7],
    title: { vi: 'Kính Low-Iron', en: 'Low-Iron Glass', ja: '高透過ガラス' },
    note: {
      vi: 'Kính hộp trong suốt tuyệt đối, chống tia UV 92% và mở trọn hồ bơi.',
      en: 'Crystal-clear thermal glazing rejecting 92% UV while framing the pool.',
      ja: 'UVを92%遮断しつつ水盤と室内を一体化。',
    },
  },
  {
    id: 'pool',
    pos: [1.5, 0.3, 5.6],
    title: { vi: 'Hồ nước vi khí hậu', en: 'Cooling Pool', ja: '微気候水盤' },
    note: {
      vi: 'Làm mát bay hơi và phản chiếu ánh sáng kiến trúc vào sâu không gian.',
      en: 'Evaporative cooling court bouncing soft caustic daylight inside.',
      ja: '気化冷却と光の反射を生む静謐な水盤。',
    },
  },
];

const MOOD_LABELS: Record<HeroMood, Record<Locale, string>> = {
  dawn: { vi: 'Sớm mai', en: 'Dawn', ja: '夜明け' },
  day: { vi: 'Ban ngày', en: 'Daylight', ja: '昼光' },
  sunset: { vi: 'Hoàng hôn', en: 'Golden', ja: '夕景' },
  night: { vi: 'Ban đêm', en: 'Night', ja: '夜景' },
};

const _projVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface HeroVilla3DProps {
  locale: Locale;
}

export function HeroVilla3D({ locale }: HeroVilla3DProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  // Daylight-first default for crisp premium contrast!
  const [mood, setMood] = useState<HeroMood>('day');
  const [cinematic, setCinematic] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [activePin, setActivePin] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pinCoords, setPinCoords] = useState<{ id: string; x: number; y: number; visible: boolean }[]>([]);

  const moodRef = useRef<HeroMood>(mood);
  const cinematicRef = useRef<boolean>(cinematic);
  const apiRef = useRef<{
    applyMood: (m: HeroMood) => void;
    resetView: () => void;
    setCinematic: (on: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const isSw = detectSoftwareGl();
    const w = Math.max(300, host.clientWidth);
    const h = Math.max(300, host.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = !isSw;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(w, h);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#ece7de', 28, 76);

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.2, 120);
    const initialPos = new THREE.Vector3(11.5, 6.2, 18.2);
    const initialTarget = new THREE.Vector3(0.0, 2.6, 0.2);
    camera.position.copy(initialPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSw;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.minDistance = 12;
    controls.maxDistance = 30;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.copy(initialTarget);
    controls.update();

    // Sunlit architectural gallery lighting rig
    const hemi = new THREE.HemisphereLight('#f8faff', '#b8ab96', 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff6e5', 2.45);
    sun.position.set(16, 20, 14);
    sun.castShadow = !isSw;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 52;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0006;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#a8c3df', 0.85);
    rim.position.set(-16, 10, -14);
    scene.add(rim);

    const warmGlowLower = new THREE.PointLight('#ffaa5a', 10, 18, 1.7);
    warmGlowLower.position.set(0.2, 2.5, 1.0);
    scene.add(warmGlowLower);

    const warmGlowUpper = new THREE.PointLight('#ffc17d', 6, 14, 1.8);
    warmGlowUpper.position.set(-2.5, 5.2, 0.2);
    scene.add(warmGlowUpper);

    // High-contrast sunlit architectural material palette
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: 0.72, metalness: 0.02 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#5c5e63', roughness: 0.8, metalness: 0.06 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#14171c', roughness: 0.34, metalness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#a87544', roughness: 0.56, metalness: 0.04 });
    const interiorWallMat = new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.88, metalness: 0 });
    const groundMat = new THREE.MeshStandardMaterial({ color: '#e5dfd4', roughness: 0.94, metalness: 0 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#5f8799',
      roughness: 0.06,
      metalness: 0.12,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const poolMat = new THREE.MeshPhysicalMaterial({
      color: '#1b6d75',
      roughness: 0.05,
      metalness: 0.18,
      clearcoat: 1,
    });
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#4d6546', roughness: 0.88 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#554132', roughness: 0.94 });

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const villa = new THREE.Group();
    scene.add(villa);

    // Timber terrace plinth + basalt pool basin
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.45, 9.6), woodMat);
    plinth.position.set(0.4, 0.22, 0.9);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    villa.add(plinth);

    const poolFrame = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.42, 2.3), concreteMat);
    poolFrame.position.set(-1.3, 0.21, 5.2);
    villa.add(poolFrame);

    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.08, 1.85), poolMat);
    poolWater.position.set(-1.3, 0.39, 5.2);
    villa.add(poolWater);

    for (let i = 0; i < 3; i++) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.7), wallMat);
      pad.position.set(-7.1 + i * 0.15, 0.05, 4.1 + i * 1.1);
      pad.receiveShadow = true;
      villa.add(pad);
    }

    // Ground floor architectural volume
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.2, 0.4), interiorWallMat);
    backWall.position.set(0.1, 2.0, -2.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    villa.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 5.6), concreteMat);
    leftWall.position.set(-4.2, 2.0, 0.2);
    leftWall.castShadow = true;
    villa.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 5.8), interiorWallMat);
    rightWall.position.set(5.6, 2.0, 0.2);
    villa.add(rightWall);

    // Interior furnishings visible through Low-Iron glass
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.0), new THREE.MeshStandardMaterial({ color: '#dcd5c8', roughness: 0.9 }));
    sofa.position.set(-0.2, 0.72, -0.5);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.7), woodMat);
    table.position.set(-0.2, 0.62, 0.8);
    villa.add(sofa, table);

    for (let s = 0; s < 8; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.32), woodMat);
      step.position.set(3.1, 0.72 + s * 0.34, -1.6 + s * 0.26);
      villa.add(step);
    }

    const glass = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.05, 0.06), glassMat);
    glass.position.set(1.3, 1.95, 2.85);
    villa.add(glass);

    for (let x = -2.8; x <= 5.4; x += 2.05) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.12, 0.14), steelMat);
      mullion.position.set(x, 1.98, 2.85);
      villa.add(mullion);
    }

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.25, 0.28), steelMat);
    col.position.set(3.4, 2.0, 3.0);
    villa.add(col);

    // Mid-slab & crisp cantilevered white limestone upper suite
    const midSlab = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.42, 6.8), concreteMat);
    midSlab.position.set(0.3, 3.72, 0.4);
    midSlab.castShadow = true;
    villa.add(midSlab);

    const topBack = new THREE.Mesh(new THREE.BoxGeometry(12.8, 2.65, 0.4), wallMat);
    topBack.position.set(0.3, 5.2, -2.5);
    const topLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.65, 6.5), wallMat);
    topLeft.position.set(-5.9, 5.2, 0.4);
    const topRight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.65, 6.5), wallMat);
    topRight.position.set(6.5, 5.2, 0.4);
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.36, 6.8), wallMat);
    roofSlab.position.set(0.3, 6.62, 0.4);
    roofSlab.castShadow = true;
    const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(12.1, 2.45, 0.08), glassMat);
    upperGlass.position.set(0.3, 5.18, 2.9);
    villa.add(topBack, topLeft, topRight, roofSlab, upperGlass);

    // Signature thin copper-ember architectural trim edge along upper fascia
    const trimEdge = new THREE.Mesh(
      new THREE.BoxGeometry(13.24, 0.07, 0.12),
      new THREE.MeshStandardMaterial({ color: '#d4551a', roughness: 0.38, metalness: 0.55 }),
    );
    trimEdge.position.set(0.3, 6.46, 3.78);
    villa.add(trimEdge);

    // Vertical teak louvers
    const louverCount = 10;
    const louverGeo = new THREE.BoxGeometry(0.11, 2.52, 0.34);
    const louvers = new THREE.InstancedMesh(louverGeo, woodMat, louverCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < louverCount; i++) {
      dummy.position.set(-5.4 + i * 0.42, 5.2, 3.2);
      dummy.updateMatrix();
      louvers.setMatrixAt(i, dummy.matrix);
    }
    louvers.instanceMatrix.needsUpdate = true;
    villa.add(louvers);

    // Sculptural minimalist trees
    const makeTree = (tx: number, tz: number, s: number) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.2 * s, 2.2 * s, 8), trunkMat);
      trunk.position.y = 1.1 * s;
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * s, 1), foliageMat);
      crown1.position.set(0, 2.9 * s, 0);
      crown1.scale.set(1.2, 0.72, 1.1);
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 * s, 1), foliageMat);
      crown2.position.set(0.55 * s, 2.6 * s, 0.35 * s);
      crown2.scale.set(1.05, 0.65, 1.0);
      g.add(trunk, crown1, crown2);
      g.position.set(tx, 0, tz);
      return g;
    };
    villa.add(makeTree(-9.0, 0.2, 1.05), makeTree(9.2, 0.6, 0.92));

    const updateHotspotScreenCoords = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      const next = HOTSPOTS.map((hp) => {
        _projVec.set(hp.pos[0], hp.pos[1], hp.pos[2]).project(camera);
        const visible = _projVec.z < 1 && _projVec.x > -1.02 && _projVec.x < 1.02 && _projVec.y > -1.02 && _projVec.y < 1.02;
        return {
          id: hp.id,
          x: (_projVec.x * 0.5 + 0.5) * width,
          y: (-_projVec.y * 0.5 + 0.5) * height,
          visible,
        };
      });
      setPinCoords(next);
    };

    const applyMood = (m: HeroMood) => {
      moodRef.current = m;
      if (m === 'dawn') {
        scene.fog = new THREE.Fog('#e6d9d1', 28, 74);
        sun.color.set('#ffc79e');
        sun.intensity = 1.95;
        sun.position.set(-16, 11, 14);
        hemi.color.set('#e6d6df');
        hemi.groundColor.set('#a88e7c');
        hemi.intensity = 0.95;
        warmGlowLower.intensity = 18;
        warmGlowUpper.intensity = 10;
        groundMat.color.set('#ded5cc');
      } else if (m === 'day') {
        scene.fog = new THREE.Fog('#ece7de', 30, 82);
        sun.color.set('#fff6e5');
        sun.intensity = 2.45;
        sun.position.set(16, 20, 14);
        hemi.color.set('#f8faff');
        hemi.groundColor.set('#b8ab96');
        hemi.intensity = 1.15;
        warmGlowLower.intensity = 9;
        warmGlowUpper.intensity = 5;
        groundMat.color.set('#e5dfd4');
      } else if (m === 'sunset') {
        scene.fog = new THREE.Fog('#d8c4b4', 28, 72);
        sun.color.set('#ffaa66');
        sun.intensity = 2.1;
        sun.position.set(-18, 9, 13);
        hemi.color.set('#d5bfd1');
        hemi.groundColor.set('#80624d');
        hemi.intensity = 0.85;
        warmGlowLower.intensity = 26;
        warmGlowUpper.intensity = 14;
        groundMat.color.set('#cbc0b3');
      } else {
        scene.fog = new THREE.Fog('#10151e', 28, 80);
        sun.color.set('#9ab9df');
        sun.intensity = 1.05;
        sun.position.set(14, 18, 12);
        hemi.color.set('#445b7d');
        hemi.groundColor.set('#221f1c');
        hemi.intensity = 0.68;
        warmGlowLower.intensity = 52;
        warmGlowUpper.intensity = 34;
        groundMat.color.set('#141922');
      }
      renderFrame();
    };

    let rafId = 0;
    let busy = false;
    let lastPinUpdate = 0;

    const renderFrame = () => {
      if (busy) return;
      busy = true;
      rafId = requestAnimationFrame(() => {
        busy = false;
        controls.autoRotate = cinematicRef.current;
        controls.autoRotateSpeed = 0.55;
        controls.update();
        renderer.render(scene, camera);
        const now = performance.now();
        if (now - lastPinUpdate > 32) {
          lastPinUpdate = now;
          updateHotspotScreenCoords();
        }
        if (cinematicRef.current) renderFrame();
      });
    };

    controls.addEventListener('change', () => {
      if (!cinematicRef.current) renderFrame();
    });

    const onResize = () => {
      const nw = Math.max(300, host.clientWidth);
      const nh = Math.max(300, host.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderFrame();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    apiRef.current = {
      applyMood,
      resetView: () => {
        camera.position.copy(initialPos);
        controls.target.copy(initialTarget);
        controls.update();
        renderFrame();
      },
      setCinematic: (on: boolean) => {
        cinematicRef.current = on;
        controls.autoRotate = on;
        if (on) renderFrame();
      },
    };

    applyMood(moodRef.current);
    updateHotspotScreenCoords();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      apiRef.current = null;
    };
  }, []);

  const handleMoodSelect = (m: HeroMood) => {
    setMood(m);
    apiRef.current?.applyMood(m);
  };

  const handleToggleCinematic = () => {
    const next = !cinematic;
    setCinematic(next);
    apiRef.current?.setCinematic(next);
  };

  const handleFullscreen = () => {
    const el = wrapperRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const activeHotspotDef = HOTSPOTS.find((h) => h.id === activePin);
  const isNightBackdrop = mood === 'night';

  return (
    <div
      ref={wrapperRef}
      className="relative w-full h-full min-h-0 overflow-hidden transition-colors duration-500"
      style={{
        background:
          mood === 'day'
            ? 'linear-gradient(180deg, #e7eef4 0%, #f1ece3 60%, #e4ddd0 100%)'
            : mood === 'dawn'
            ? 'linear-gradient(180deg, #e8d8db 0%, #f2e0d4 60%, #dfd2c6 100%)'
            : mood === 'sunset'
            ? 'linear-gradient(180deg, #c9b9ca 0%, #ebd0b5 58%, #ccbba9 100%)'
            : 'linear-gradient(180deg, #0d121a 0%, #171e2b 62%, #10151e 100%)',
      }}
    >
      {/* Subtle drafting corner label */}
      <div
        className={`pointer-events-none absolute top-3.5 left-4 z-20 flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] ${
          isNightBackdrop ? 'text-white/80' : 'text-[#0E1116]/75'
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#D4551A]" />
        <span>3D MODEL · CBC-V01</span>
      </div>

      {/* WebGL Canvas Host (no backdrop-filter overlays!) */}
      <div ref={canvasHostRef} className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal High-Contrast Bottom Control Strip */}
      <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2">
        {/* Mood Switcher */}
        <div
          className={`inline-flex items-center p-1 gap-0.5 border ${
            isNightBackdrop
              ? 'bg-[#0E1116]/90 border-white/15 text-white'
              : 'bg-white/92 border-black/12 text-[#0E1116]'
          }`}
        >
          {(['dawn', 'day', 'sunset', 'night'] as HeroMood[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleMoodSelect(m)}
              className={`px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                mood === m
                  ? 'bg-[#D4551A] text-white'
                  : isNightBackdrop
                  ? 'text-neutral-300 hover:text-white'
                  : 'text-[#4A5260] hover:text-[#0E1116]'
              }`}
            >
              {MOOD_LABELS[m][locale]}
            </button>
          ))}
        </div>

        {/* Utility Controls */}
        <div
          className={`inline-flex items-center p-1 gap-1 border ${
            isNightBackdrop
              ? 'bg-[#0E1116]/90 border-white/15 text-white'
              : 'bg-white/92 border-black/12 text-[#0E1116]'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleCinematic}
            className={`px-2.5 py-1 font-mono text-[10px] tracking-wider transition-colors cursor-pointer ${
              cinematic
                ? 'bg-[#0E1116] text-white dark:bg-white dark:text-[#0E1116]'
                : isNightBackdrop
                ? 'text-neutral-300 hover:text-white'
                : 'text-[#4A5260] hover:text-[#0E1116]'
            }`}
          >
            {cinematic ? '● AUTO' : '○ AUTO'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowHotspots((v) => !v);
              if (showHotspots) setActivePin(null);
            }}
            className={`px-2.5 py-1 font-mono text-[10px] tracking-wider transition-colors cursor-pointer ${
              showHotspots
                ? 'text-[#D4551A] font-semibold'
                : isNightBackdrop
                ? 'text-neutral-400'
                : 'text-[#5B6472]'
            }`}
          >
            {locale === 'vi' ? 'CHÚ THÍCH' : 'PINS'}
          </button>
          <button
            type="button"
            onClick={() => apiRef.current?.resetView()}
            aria-label="Reset camera"
            className="p-1 hover:text-[#D4551A] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Toggle fullscreen"
            className="p-1 hover:text-[#D4551A] transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Interactive Ember Hotspot Pins */}
      {showHotspots &&
        pinCoords.map((pc) =>
          pc.visible ? (
            <button
              key={pc.id}
              type="button"
              onClick={() => setActivePin((prev) => (prev === pc.id ? null : pc.id))}
              aria-label={HOTSPOTS.find((h) => h.id === pc.id)?.title[locale]}
              style={{ left: `${pc.x}px`, top: `${pc.y}px` }}
              className="cubic-hotspot absolute z-20 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#D4551A] border-2 border-white hover:scale-125 transition-transform cursor-pointer"
            />
          ) : null,
        )}

      {/* High-Contrast Callout Card */}
      {showHotspots && activeHotspotDef && (
        <div className="absolute top-11 left-3 z-30 max-w-[240px] bg-white border border-[#0E1116]/15 p-3.5 text-[#0E1116] shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#D4551A] uppercase">
              {activeHotspotDef.title[locale]}
            </span>
            <button
              type="button"
              onClick={() => setActivePin(null)}
              className="text-neutral-400 hover:text-[#0E1116] text-sm leading-none cursor-pointer"
            >
              ×
            </button>
          </div>
          <p className="mt-1.5 text-xs text-[#4A5260] leading-relaxed">
            {activeHotspotDef.note[locale]}
          </p>
        </div>
      )}
    </div>
  );
}
