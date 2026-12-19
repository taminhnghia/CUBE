import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  Maximize2,
  Moon,
  RotateCcw,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Locale, ProjectItem } from '../types.ts';
import { exportProjectDxf, exportProjectSvgPlan } from '../utils/cadExport.ts';
import {
  createConcreteTexture,
  createGroundGridTexture,
  createTravertineTexture,
  createWalnutTexture,
} from '../utils/proceduralTextures.ts';
import {
  buildProject3DModel,
  type BuiltProject3D,
  type CameraViewSet,
  type Project3DMaterials,
} from '../utils/project3dBuilder.ts';

interface Studio3DViewerProps {
  activeProject: ProjectItem;
  projects: ProjectItem[];
  locale: Locale;
  isDarkTheme: boolean;
  onSelectProject: (p: ProjectItem) => void;
  onTrackEvent: (type: string, label: string) => void;
}

type FacadeFinish = 'travertine' | 'concrete' | 'stucco' | 'obsidian';
type LightingMood = 'day' | 'golden' | 'night';
type CameraPreset = 'hero' | 'courtyard' | 'interior' | 'aerial';

const FINISH_META: Record<FacadeFinish, { hex: string; label: Record<Locale, string>; roughness: number }> = {
  travertine: { hex: '#D8CEBF', label: { vi: 'Travertine', en: 'Travertine', ja: 'トラバーチン' }, roughness: 0.72 },
  concrete: { hex: '#9D9B95', label: { vi: 'Bê tông trần', en: 'Concrete', ja: '打放しコンクリート' }, roughness: 0.85 },
  stucco: { hex: '#ECEAE4', label: { vi: 'Vữa khoáng trắng', en: 'White Stucco', ja: '白スタッコ' }, roughness: 0.82 },
  obsidian: { hex: '#34373B', label: { vi: 'Đá Bazan đen', en: 'Dark Basalt', ja: '黒玄武岩' }, roughness: 0.58 },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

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

export function Studio3DViewer({
  activeProject,
  projects,
  locale,
  onSelectProject,
  onTrackEvent,
}: Studio3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const arStreamRef = useRef<MediaStream | null>(null);

  const [facade, setFacade] = useState<FacadeFinish>('travertine');
  const [mood, setMood] = useState<LightingMood>('day');
  const [explode, setExplode] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [arMode, setArMode] = useState(false);
  const [arStatus, setArStatus] = useState<string>('');
  const [arScale, setArScale] = useState(1);
  const [webglLost, setWebglLost] = useState(false);
  const [snapshotToast, setSnapshotToast] = useState(false);
  const [loadedToast, setLoadedToast] = useState<string>('');

  const initialProjectRef = useRef<ProjectItem>(activeProject);
  const facadeRef = useRef<FacadeFinish>(facade);
  const moodRef = useRef<LightingMood>(mood);
  const explodeRef = useRef<number>(explode);
  const arModeRef = useRef<boolean>(arMode);
  const arScaleRef = useRef<number>(arScale);

  const sceneApiRef = useRef<{
    loadProject: (project: ProjectItem, smooth?: boolean) => FacadeFinish;
    setCameraPreset: (preset: CameraPreset) => void;
    applyFacade: (finish: FacadeFinish) => void;
    applyMood: (m: LightingMood) => void;
    setArTransparency: (on: boolean) => void;
    setScale: (s: number) => void;
    setExplode: (v: number) => void;
    capturePng: () => string | null;
  } | null>(null);

  // Mount single WebGLRenderer & dynamically swap per-project 3D architectural models
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(360, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dfe6ec');
    scene.fog = new THREE.Fog('#dfe6ec', 36, 98);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 220);
    camera.position.set(17, 9.5, 19);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5;
    controls.maxDistance = 52;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 2.5, 0);
    controls.update();

    // Architectural lighting rig
    const hemiLight = new THREE.HemisphereLight('#dceaff', '#7a6e5e', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 2.35);
    keyLight.position.set(18, 24, 15);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#a8c4e0', 0.78);
    rimLight.position.set(-16, 12, -16);
    scene.add(rimLight);

    const interiorLight = new THREE.PointLight('#ffcb88', 16, 18, 1.7);
    interiorLight.position.set(0.5, 3.2, 1.2);
    scene.add(interiorLight);

    const upperLight = new THREE.PointLight('#ffc880', 12, 16, 1.7);
    upperLight.position.set(-2.5, 6.2, -0.5);
    scene.add(upperLight);

    // Procedural PBR textures
    const aniso = renderer.capabilities.getMaxAnisotropy();
    const texTravertine = createTravertineTexture(aniso);
    const texConcrete = createConcreteTexture(aniso);
    const texWalnut = createWalnutTexture(aniso);
    const texGrid = createGroundGridTexture(aniso);

    // Shared materials pool (persists across project swaps for instant load)
    const groundMat = new THREE.MeshStandardMaterial({ map: texGrid, roughness: 0.92, metalness: 0.0 });
    const mats: Project3DMaterials = {
      facadeMat: new THREE.MeshStandardMaterial({
        map: texTravertine,
        color: '#d8cebf',
        roughness: 0.72,
        metalness: 0.02,
      }),
      slabMat: new THREE.MeshStandardMaterial({
        map: texConcrete,
        color: '#c9c6be',
        roughness: 0.8,
        metalness: 0.04,
      }),
      darkMetalMat: new THREE.MeshStandardMaterial({
        color: '#1b1e23',
        roughness: 0.34,
        metalness: 0.86,
      }),
      brassMat: new THREE.MeshPhysicalMaterial({
        color: '#b8935a',
        roughness: 0.24,
        metalness: 0.94,
      }),
      walnutMat: new THREE.MeshStandardMaterial({
        map: texWalnut,
        roughness: 0.56,
        metalness: 0.02,
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: '#8db4c4',
        roughness: 0.06,
        metalness: 0.08,
        transmission: isSoftwareGl ? 0 : 0.65,
        transparent: true,
        opacity: isSoftwareGl ? 0.36 : 0.84,
        ior: 1.52,
        thickness: 0.2,
        depthWrite: false,
      }),
      waterMat: new THREE.MeshPhysicalMaterial({
        color: '#1c6370',
        roughness: 0.05,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      }),
      fabricMat: new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.94, metalness: 0 }),
      rugMat: new THREE.MeshStandardMaterial({ color: '#c4b8a6', roughness: 0.96, metalness: 0 }),
      foliageMat: new THREE.MeshStandardMaterial({ color: '#455f42', roughness: 0.88, metalness: 0 }),
      trunkMat: new THREE.MeshStandardMaterial({ color: '#4d3e31', roughness: 0.92, metalness: 0 }),
      emissiveStripMat: new THREE.MeshStandardMaterial({
        color: '#ffe3b3',
        emissive: '#ffbf70',
        emissiveIntensity: 1.4,
        roughness: 0.3,
      }),
      basaltMat: new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.58, metalness: 0.08 }),
      emberMat: new THREE.MeshStandardMaterial({ color: '#d4551a', roughness: 0.38, metalness: 0.55 }),
    };

    // Ground plane (hidden in AR mode)
    const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -0.02;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    // Master Pavilion Container (holds active project's unique procedural model)
    const pavilion = new THREE.Group();
    scene.add(pavilion);

    let currentBuilt: BuiltProject3D | null = null;
    let activePresets: CameraViewSet = {
      hero: { pos: [17, 9.5, 19], target: [0, 2.5, 0] },
      courtyard: { pos: [-14, 5.2, 13], target: [1, 2.1, -1] },
      interior: { pos: [3.2, 2.2, 8.8], target: [-0.8, 1.8, -1.5] },
      aerial: { pos: [0.1, 27, 15], target: [0, 1.0, 0] },
    };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let transitioningCam = false;
    let currentExplode = explodeRef.current;
    let lastTime = performance.now();

    function applyFacade(finish: FacadeFinish) {
      facadeRef.current = finish;
      const meta = FINISH_META[finish];
      mats.facadeMat.color.set(meta.hex);
      mats.facadeMat.roughness = meta.roughness;
      if (finish === 'concrete') {
        mats.facadeMat.map = texConcrete;
      } else if (finish === 'travertine') {
        mats.facadeMat.map = texTravertine;
      } else {
        mats.facadeMat.map = null;
      }
      mats.facadeMat.needsUpdate = true;
      requestRender();
    }

    function applyMood(m: LightingMood) {
      moodRef.current = m;
      if (m === 'day') {
        if (!arModeRef.current) {
          scene.background = new THREE.Color('#e3e9ee');
          scene.fog = new THREE.Fog('#e3e9ee', 38, 102);
        }
        keyLight.color.set('#fff9ee');
        keyLight.intensity = 2.4;
        keyLight.position.set(16, 26, 16);
        hemiLight.color.set('#dceaff');
        hemiLight.groundColor.set('#807464');
        hemiLight.intensity = 0.98;
        interiorLight.intensity = 9;
        upperLight.intensity = 6;
        mats.emissiveStripMat.emissiveIntensity = 0.7;
        renderer.toneMappingExposure = 1.05;
      } else if (m === 'golden') {
        if (!arModeRef.current) {
          scene.background = new THREE.Color('#dcd4cb');
          scene.fog = new THREE.Fog('#dcd4cb', 34, 96);
        }
        keyLight.color.set('#ffd7a1');
        keyLight.intensity = 2.35;
        keyLight.position.set(-22, 11, 14);
        hemiLight.color.set('#c9d5e8');
        hemiLight.groundColor.set('#755f4a');
        hemiLight.intensity = 0.82;
        interiorLight.intensity = 24;
        upperLight.intensity = 16;
        mats.emissiveStripMat.emissiveIntensity = 1.85;
        renderer.toneMappingExposure = 1.1;
      } else {
        if (!arModeRef.current) {
          scene.background = new THREE.Color('#111722');
          scene.fog = new THREE.Fog('#111722', 30, 88);
        }
        keyLight.color.set('#9ab9df');
        keyLight.intensity = 1.05;
        keyLight.position.set(-12, 19, -12);
        hemiLight.color.set('#445b7d');
        hemiLight.groundColor.set('#221e1a');
        hemiLight.intensity = 0.68;
        interiorLight.intensity = 46;
        upperLight.intensity = 30;
        mats.emissiveStripMat.emissiveIntensity = 2.6;
        renderer.toneMappingExposure = 1.16;
      }
      requestRender();
    }

    function loadProject(project: ProjectItem, smooth = true): FacadeFinish {
      if (currentBuilt) {
        pavilion.remove(currentBuilt.root);
        currentBuilt.dispose();
        currentBuilt = null;
      }
      const next = buildProject3DModel(project, mats);
      currentBuilt = next;
      activePresets = next.cameraPresets;
      explodeRef.current = 0;
      currentExplode = 0;
      pavilion.add(next.root);
      applyFacade(next.defaultFacade);

      if (smooth) {
        _targetPos.set(...next.cameraPresets.hero.pos);
        _targetLook.set(...next.cameraPresets.hero.target);
        transitioningCam = true;
      } else {
        camera.position.set(...next.cameraPresets.hero.pos);
        controls.target.set(...next.cameraPresets.hero.target);
        controls.update();
      }
      requestRender();
      return next.defaultFacade;
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMore = false;

        if (transitioningCam) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.5, dt);
          if (
            camera.position.distanceTo(_targetPos) < 0.08 &&
            controls.target.distanceTo(_targetLook) < 0.05
          ) {
            transitioningCam = false;
          } else {
            needsMore = true;
          }
        }

        if (Math.abs(currentExplode - explodeRef.current) > 0.004) {
          currentExplode = THREE.MathUtils.damp(currentExplode, explodeRef.current, 7, dt);
          needsMore = true;
        }
        if (currentBuilt) {
          const m = currentBuilt.explodeMultipliers;
          currentBuilt.layers.groundFloor.position.y = currentExplode * m.groundFloor;
          currentBuilt.layers.interior.position.y = currentExplode * m.interior;
          currentBuilt.layers.upperVolume.position.y = currentExplode * m.upperVolume;
          currentBuilt.layers.roof.position.y = currentExplode * m.roof;
        }

        const s = arScaleRef.current;
        pavilion.scale.set(s, s, s);

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('start', () => {
      transitioningCam = false;
    });
    controls.addEventListener('change', requestRender);

    const onResize = () => {
      const nw = Math.max(300, container.clientWidth);
      const nh = Math.max(320, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    sceneApiRef.current = {
      loadProject,
      setCameraPreset: (preset) => {
        const p = activePresets[preset];
        _targetPos.set(...p.pos);
        _targetLook.set(...p.target);
        transitioningCam = true;
        requestRender();
      },
      applyFacade,
      applyMood,
      setArTransparency: (on) => {
        arModeRef.current = on;
        groundPlane.visible = !on;
        if (on) {
          scene.background = null;
          scene.fog = null;
          renderer.setClearAlpha(0);
        } else {
          renderer.setClearAlpha(1);
          applyMood(moodRef.current);
        }
        requestRender();
      },
      setScale: (s) => {
        arScaleRef.current = s;
        requestRender();
      },
      setExplode: (v) => {
        explodeRef.current = v;
        requestRender();
      },
      capturePng: () => {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
    };

    // Load initial project & mood
    const initFacade = loadProject(initialProjectRef.current, false);
    setFacade(initFacade);
    applyMood(moodRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (currentBuilt) {
        currentBuilt.dispose();
        currentBuilt = null;
      }
      controls.dispose();
      texTravertine.dispose();
      texConcrete.dispose();
      texWalnut.dispose();
      texGrid.dispose();
      Object.values(mats).forEach((mat) => mat.dispose());
      groundMat.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  // Dynamically swap 3D model whenever activeProject changes!
  const isFirstMountRef = useRef(true);
  useEffect(() => {
    onTrackEvent('3d_open', activeProject.title.en);
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    if (!sceneApiRef.current) return;
    const nextFacade = sceneApiRef.current.loadProject(activeProject, true);
    setFacade(nextFacade);
    setExplode(0);
    setLoadedToast(`${activeProject.cadCode} · ${activeProject.title[locale]}`);
    const timer = window.setTimeout(() => setLoadedToast(''), 2400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject.id]);

  // Keyboard shortcut H to collapse/expand HUD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Stop AR camera cleanly on unmount
  useEffect(() => {
    return () => {
      arStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleFacadeChange = (next: FacadeFinish) => {
    setFacade(next);
    sceneApiRef.current?.applyFacade(next);
  };

  const handleMoodChange = (next: LightingMood) => {
    setMood(next);
    sceneApiRef.current?.applyMood(next);
  };

  const handleExplodeChange = (val: number) => {
    setExplode(val);
    sceneApiRef.current?.setExplode(val);
  };

  const handleCaptureRender = () => {
    const dataUrl = sceneApiRef.current?.capturePng();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${activeProject.cadCode}_3D_render.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setSnapshotToast(true);
    setTimeout(() => setSnapshotToast(false), 2600);
    onTrackEvent('cad_export', `${activeProject.cadCode} 3D Render PNG`);
  };

  const toggleArMode = async () => {
    if (arMode) {
      arStreamRef.current?.getTracks().forEach((t) => t.stop());
      arStreamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setArMode(false);
      setArStatus('');
      sceneApiRef.current?.setArTransparency(false);
      sceneApiRef.current?.setScale(1);
      setArScale(1);
      return;
    }

    onTrackEvent('ar_open', activeProject.title.en);
    setArMode(true);
    sceneApiRef.current?.setArTransparency(true);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        arStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setArStatus(locale === 'vi' ? 'Camera AR trực tiếp đang hoạt động' : 'Live AR camera active');
      } else {
        setArStatus(
          locale === 'vi'
            ? 'Chế độ mô phỏng AR trên trình duyệt máy tính'
            : 'Simulated AR staging grid (no rear camera detected)',
        );
      }
    } catch {
      setArStatus(
        locale === 'vi'
          ? 'Không truy cập được camera — Đang hiển thị lưới đặt AR mô phỏng'
          : 'Camera permission unavailable — Displaying AR placement grid',
      );
    }
  };

  const cadSpec = {
    code: activeProject.cadCode,
    title: activeProject.title.en,
    width: activeProject.dimensions.width,
    depth: activeProject.dimensions.depth,
    height: activeProject.dimensions.height,
    floors: activeProject.floors,
  };

  return (
    <div className="space-y-4">
      {/* Studio Command Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-black/10 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#D4551A] uppercase">
              04 / WEBGL &amp; WEB AR LAB
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0E1116] dark:text-[#F4F1EB] leading-tight">
              {locale === 'vi' ? 'Phòng thí nghiệm 3D & AR' : locale === 'ja' ? '3D・ARスタジオ' : '3D & Web AR Studio'}
            </h1>
          </div>
          <select
            value={activeProject.id}
            onChange={(e) => {
              const p = projects.find((x) => x.id === e.target.value);
              if (p) onSelectProject(p);
            }}
            aria-label="Select 3D project"
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#14171E] border border-black/15 dark:border-white/15 text-[#0E1116] dark:text-[#F4F1EB] focus:outline-none focus:border-[#D4551A] cursor-pointer"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.cadCode} — {p.title[locale]} ({p.floors}F)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleArMode}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[10.5px] font-semibold tracking-wider uppercase border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              arMode
                ? 'bg-[#D4551A] text-white border-[#D4551A]'
                : 'bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-[#F4F1EB] border-black/15 dark:border-white/15 hover:border-[#D4551A] hover:text-[#D4551A]'
            }`}
          >
            {arMode ? <X className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{arMode ? (locale === 'vi' ? 'Thoát AR' : 'Exit AR') : locale === 'vi' ? 'Xem AR thực tế' : 'Launch Web AR'}</span>
          </button>
          <button
            type="button"
            onClick={handleCaptureRender}
            className="hinge-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[10.5px] font-semibold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Render PNG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportProjectDxf(cadSpec);
              onTrackEvent('cad_export', `${activeProject.cadCode} DXF`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 font-mono text-[10.5px] font-semibold border border-black/15 dark:border-white/15 bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-[#F4F1EB] hover:border-[#D4551A] hover:text-[#D4551A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>DXF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportProjectSvgPlan(cadSpec);
              onTrackEvent('cad_export', `${activeProject.cadCode} SVG`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 font-mono text-[10.5px] font-semibold border border-black/15 dark:border-white/15 bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-[#F4F1EB] hover:border-[#D4551A] hover:text-[#D4551A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>SVG</span>
          </button>
        </div>
      </div>

      {/* Interactive Project Quick-Switcher Strip (All Projects Load Unique 3D Models!) */}
      <div className="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar">
        {projects.map((p) => {
          const isCurrent = p.id === activeProject.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProject(p)}
              className={`shrink-0 flex items-center gap-2.5 p-1.5 pr-3 border text-left transition-all cursor-pointer ${
                isCurrent
                  ? 'border-[#D4551A] bg-white dark:bg-[#181C24] shadow-sm'
                  : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#12151C] hover:border-[#D4551A]/50'
              }`}
            >
              <img
                src={p.image}
                alt={p.title[locale]}
                className="w-11 h-8 object-cover border border-black/10 shrink-0"
              />
              <div className="min-w-0">
                <div className={`font-mono text-[9.5px] leading-none font-semibold ${isCurrent ? 'text-[#D4551A]' : 'text-[#5B6472] dark:text-neutral-400'}`}>
                  {p.cadCode} · {p.floors}F
                </div>
                <div className="text-[11.5px] font-semibold leading-tight mt-0.5 truncate max-w-[140px]">
                  {p.title[locale]}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Unobstructed 3D Viewport */}
      <div className="relative w-full h-[60vh] min-h-[450px] max-h-[680px] border border-black/12 dark:border-white/12 overflow-hidden bg-[#e3e9ee] dark:bg-[#111722]">
        {/* AR Rear Camera or Staging Grid Backdrop */}
        {arMode && (
          <div className="absolute inset-0 z-0">
            <div
              className="w-full h-full"
              style={{
                background:
                  'linear-gradient(180deg, #171a20 0%, #242934 62%, #13161b 100%), repeating-linear-gradient(90deg, rgba(212,85,26,0.14) 0 1px, transparent 1px 44px)',
              }}
            />
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover opacity-90"
            />
          </div>
        )}

        {/* Dedicated isolated WebGL canvas container (no backdrop-filter overlays) */}
        <div ref={mountRef} className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing" />

        {webglLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0E1116]/90 text-white p-6 text-center">
            <div>
              <p className="font-serif text-xl">WebGL Context Suspended</p>
              <p className="text-xs text-neutral-300 mt-1">Reload viewport to restore 3D visualization.</p>
            </div>
          </div>
        )}

        {/* Minimal Top-Left Spec Card */}
        <div className="absolute top-3.5 left-3.5 z-20 pointer-events-none px-3.5 py-2 bg-[#0E1116]/85 text-white border border-white/15">
          <div className="font-mono text-[10px] tracking-[0.12em] text-[#D4551A] font-semibold">
            {activeProject.cadCode} · {activeProject.dimensions.width} × {activeProject.dimensions.depth} × {activeProject.dimensions.height} m
          </div>
          <div className="text-xs font-medium mt-0.5">{activeProject.title[locale]}</div>
          {arMode && arStatus && <div className="text-[10.5px] text-neutral-300 mt-0.5">{arStatus}</div>}
        </div>

        {/* Project Switched / Snapshot Toasts */}
        {(snapshotToast || loadedToast) && (
          <div className="absolute top-3.5 right-3.5 z-20 px-3.5 py-2 bg-[#D4551A] text-white font-mono text-[10.5px] font-semibold tracking-wider shadow-lg">
            {snapshotToast
              ? locale === 'vi'
                ? 'Đã xuất ảnh Render 3D (PNG)'
                : '3D Render PNG exported'
              : locale === 'vi'
              ? `Đã tải mô hình ${loadedToast}`
              : `Loaded ${loadedToast}`}
          </div>
        )}

        {/* Unified Collapsible Bottom Control Dock */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 bottom-3.5 z-20 w-[min(920px,95%)] transition-transform duration-200 ${
            dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-32px)]'
          }`}
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-1 text-[10.5px] font-mono bg-[#0E1116]/90 text-white border border-b-0 border-white/15 cursor-pointer"
            >
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{dockOpen ? (locale === 'vi' ? 'Ẩn điều khiển (H)' : 'Hide Controls (H)') : locale === 'vi' ? 'Hiện điều khiển (H)' : 'Show Controls (H)'}</span>
            </button>
          </div>

          <div className="bg-[#0E1116]/92 text-white border border-white/15 px-4 py-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Facade Finish Swatches */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-[10px] text-neutral-400 mr-1 uppercase">
                  {locale === 'vi' ? 'Mặt đứng' : 'Facade'}
                </span>
                {(Object.keys(FINISH_META) as FacadeFinish[]).map((key) => {
                  const meta = FINISH_META[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleFacadeChange(key)}
                      title={meta.label[locale]}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        facade === key
                          ? 'border-[#D4551A] text-white bg-white/10'
                          : 'border-white/15 text-neutral-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 border border-white/30" style={{ backgroundColor: meta.hex }} />
                      <span className="hidden sm:inline">{meta.label[locale]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Lighting Moods */}
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'day' as const, label: locale === 'vi' ? 'Ngày' : 'Day', Icon: Sun },
                  { id: 'golden' as const, label: locale === 'vi' ? 'Hoàng hôn' : 'Golden', Icon: Sunset },
                  { id: 'night' as const, label: locale === 'vi' ? 'Đêm' : 'Night', Icon: Moon },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleMoodChange(id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      mood === id
                        ? 'border-[#D4551A] bg-[#D4551A] text-white'
                        : 'border-white/15 text-neutral-300 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
              {/* Camera Views */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['hero', 'courtyard', 'interior', 'aerial'] as CameraPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => sceneApiRef.current?.setCameraPreset(preset)}
                    className="px-2.5 py-1 text-[11px] border border-white/15 text-neutral-200 hover:border-[#D4551A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {preset === 'hero'
                      ? locale === 'vi' ? 'Tổng thể' : 'Hero'
                      : preset === 'courtyard'
                      ? locale === 'vi' ? 'Sân / Góc bên' : 'Side View'
                      : preset === 'interior'
                      ? locale === 'vi' ? 'Nội thất' : 'Interior'
                      : locale === 'vi' ? 'Trên cao' : 'Aerial'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    handleExplodeChange(0);
                    sceneApiRef.current?.setCameraPreset('hero');
                  }}
                  title="Reset"
                  className="p-1.5 border border-white/15 text-neutral-200 hover:border-[#D4551A] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Exploded Architectural Layer Slider + AR Scale */}
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-[11px] text-neutral-300">
                  <span className="whitespace-nowrap">{locale === 'vi' ? 'Tách lớp' : 'Explode'}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={explode}
                    onChange={(e) => handleExplodeChange(Number(e.target.value))}
                    className="w-24 sm:w-32 accent-[#D4551A] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums w-8 text-right">{Math.round(explode * 100)}%</span>
                </label>

                {arMode && (
                  <label className="flex items-center gap-2 text-[11px] text-neutral-300">
                    <span className="whitespace-nowrap">AR Scale</span>
                    <input
                      type="range"
                      min={0.35}
                      max={1.6}
                      step={0.05}
                      value={arScale}
                      onChange={(e) => {
                        const s = Number(e.target.value);
                        setArScale(s);
                        sceneApiRef.current?.setScale(s);
                      }}
                      className="w-20 accent-[#D4551A] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums">{arScale.toFixed(1)}×</span>
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-[#4A5260] dark:text-neutral-400">
        {locale === 'vi'
          ? 'Chọn bất kỳ dự án nào ở dải ảnh phía trên để nạp mô hình 3D kiến trúc riêng (biệt thự, nhà phố thông tầng, penthouse, nội thất cutaway, showroom, café gỗ). Kéo chuột xoay 360°, cuộn thu phóng, kéo thanh Tách lớp để xem từng tầng kết cấu.'
          : 'Click any project card above to load its unique multi-layer 3D architectural model. Drag to orbit 360°, scroll to zoom, and use Explode to inspect structural floors, interiors, and roofs.'}
      </p>
    </div>
  );
}
