import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Layers, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';

export interface VaultHotspot {
  id: string;
  label: string;
  subtitle: string;
  detail: string;
}

const DEFAULT_HOTSPOTS: VaultHotspot[] = [
  {
    id: 'core',
    label: 'Licensed Core Kernel',
    subtitle: 'SHA-256 & Key Protected',
    detail:
      'Every digital product includes server-verified licensing, clean modular source code, and versioned deliverables.',
  },
  {
    id: 'plugins',
    label: 'PluginXpert Modules',
    subtitle: 'Hot-Swappable Extensions',
    detail:
      'Pre-engineered hooks, REST adapters, and automation bridges built for rapid deployment without vendor lock-in.',
  },
  {
    id: 'economic',
    label: 'Economic Architecture',
    subtitle: 'Low-Overhead Stack',
    detail:
      'Optimized to run fast on affordable single-node VPS or standard hosting without bloated cloud bills.',
  },
  {
    id: 'security',
    label: 'Security Shield',
    subtitle: 'RBAC + CSRF + Audit',
    detail:
      'Built-in scrypt hashing, parameterized queries, strict permission checks, and private asset storage.',
  },
];

const ACCENT_PALETTE = [
  { name: 'Sky Electric', hex: '#77BEFF' },
  { name: 'Cobalt Core', hex: '#3663D8' },
  { name: 'Neon Cyan', hex: '#00D1FF' },
  { name: 'Emerald Ops', hex: '#10B981' },
];

export function ThreeProductVault({
  title = 'Interactive 3D Digital Product Vault',
  initialColor = '#77BEFF',
  compact = false,
}: {
  title?: string;
  initialColor?: string;
  compact?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported, setWebglSupported] = useState(true);
  const [accentColor, setAccentColor] = useState(initialColor);
  const [exploded, setExploded] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });
  const [activeHotspot, setActiveHotspot] = useState<VaultHotspot>(DEFAULT_HOTSPOTS[0]);

  const stateRef = useRef({
    accentColor,
    exploded,
    wireframe,
    autoRotate,
  });
  stateRef.current = { accentColor, exploded, wireframe, autoRotate };

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    setAccentColor(initialColor);
  }, [initialColor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // WebGL feature detection
    let renderer: THREE.WebGLRenderer;
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
      if (!gl) {
        setWebglSupported(false);
        return;
      }
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglSupported(false);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || (compact ? 320 : 440);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.2, 2.7, 5.1);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.minDistance = 2.8;
    controls.maxDistance = 9.5;
    controls.autoRotate = stateRef.current.autoRotate;
    controls.autoRotateSpeed = 1.1;
    controlsRef.current = controls;

    // Studio Lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(5, 7, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(new THREE.Color(stateRef.current.accentColor), 4.5, 18);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x6366f1, 2.2, 14);
    fillLight.position.set(3, -3, 3);
    scene.add(fillLight);

    // Base Precision Pedestal Ring
    const ringGeo = new THREE.TorusGeometry(2.05, 0.035, 16, 80);
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(stateRef.current.accentColor),
      emissive: new THREE.Color(stateRef.current.accentColor),
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    const baseRing = new THREE.Mesh(ringGeo, ringMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -1.45;
    scene.add(baseRing);

    // Subtle Grid Disc
    const gridHelper = new THREE.GridHelper(6.5, 16, 0x334155, 0x1e293b);
    gridHelper.position.y = -1.48;
    scene.add(gridHelper);

    // Group: Digital Product Vault Chassis
    const vaultGroup = new THREE.Group();
    scene.add(vaultGroup);

    // Inner Holographic Kernel
    const coreGeo = new THREE.OctahedronGeometry(0.72, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(stateRef.current.accentColor),
      emissive: new THREE.Color(stateRef.current.accentColor),
      emissiveIntensity: 0.65,
      metalness: 0.4,
      roughness: 0.15,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.userData = { hotspotId: 'core' };
    vaultGroup.add(coreMesh);

    // Outer Split Protective Plates (move apart in Exploded View)
    const plateMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.65,
      roughness: 0.22,
      transmission: 0.35,
      transparent: true,
      opacity: 0.82,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.75), plateMat);
    topPlate.position.y = 0.82;
    topPlate.userData = { hotspotId: 'economic' };
    vaultGroup.add(topPlate);

    const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.75), plateMat);
    bottomPlate.position.y = -0.82;
    bottomPlate.userData = { hotspotId: 'economic' };
    vaultGroup.add(bottomPlate);

    // Glass Frame Cage + Glowing Wireframe Edges
    const cageGeo = new THREE.BoxGeometry(1.62, 1.4, 1.62);
    const cageEdges = new THREE.EdgesGeometry(cageGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(stateRef.current.accentColor),
      transparent: true,
      opacity: 0.85,
    });
    const cageWire = new THREE.LineSegments(cageEdges, edgeMat);
    vaultGroup.add(cageWire);

    // 4 Orbiting Interactive Plugin Nodes
    const satelliteSpecs: Array<{
      hotspotId: string;
      geo: THREE.BufferGeometry;
      angle: number;
      yOffset: number;
    }> = [
      { hotspotId: 'core', geo: new THREE.IcosahedronGeometry(0.28, 0), angle: 0, yOffset: 0.25 },
      { hotspotId: 'plugins', geo: new THREE.TorusKnotGeometry(0.2, 0.065, 64, 12), angle: Math.PI / 2, yOffset: -0.15 },
      { hotspotId: 'economic', geo: new THREE.DodecahedronGeometry(0.27, 0), angle: Math.PI, yOffset: 0.3 },
      { hotspotId: 'security', geo: new THREE.OctahedronGeometry(0.3, 0), angle: (3 * Math.PI) / 2, yOffset: -0.2 },
    ];

    const satellites = satelliteSpecs.map((spec) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: new THREE.Color(stateRef.current.accentColor),
        emissiveIntensity: 0.3,
        metalness: 0.75,
        roughness: 0.22,
      });
      const mesh = new THREE.Mesh(spec.geo, mat);
      mesh.userData = { hotspotId: spec.hotspotId, baseAngle: spec.angle, yOffset: spec.yOffset };
      scene.add(mesh);
      return mesh;
    });

    // Raycasting for genuine 3D click inspection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const clickableMeshes: THREE.Object3D[] = [coreMesh, topPlate, bottomPlate, ...satellites];

    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hid = hits[0].object.userData?.hotspotId;
        const found = DEFAULT_HOTSPOTS.find((h) => h.id === hid);
        if (found) setActiveHotspot(found);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // Responsive ResizeObserver
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let explodeFactor = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const { accentColor: curColor, exploded: isExploded, wireframe: isWire, autoRotate: spin } =
        stateRef.current;

      controls.autoRotate = spin;
      controls.update();

      const targetColor = new THREE.Color(curColor);
      rimLight.color.lerp(targetColor, 0.1);
      ringMat.color.lerp(targetColor, 0.1);
      ringMat.emissive.lerp(targetColor, 0.1);
      coreMat.color.lerp(targetColor, 0.1);
      coreMat.emissive.lerp(targetColor, 0.1);
      edgeMat.color.lerp(targetColor, 0.1);

      coreMat.wireframe = isWire;
      plateMat.wireframe = isWire;
      satellites.forEach((s) => {
        const m = s.material as THREE.MeshStandardMaterial;
        m.wireframe = isWire;
        m.emissive.lerp(targetColor, 0.1);
      });

      // Smooth Exploded Inspection interpolation
      explodeFactor += ((isExploded ? 1 : 0) - explodeFactor) * 0.08;
      topPlate.position.y = 0.82 + explodeFactor * 0.72;
      bottomPlate.position.y = -0.82 - explodeFactor * 0.72;
      cageWire.scale.setScalar(1 + explodeFactor * 0.25);

      if (spin) {
        coreMesh.rotation.y = t * 0.85;
        coreMesh.rotation.x = Math.sin(t * 0.5) * 0.2;
      }

      const orbitRadius = 1.95 + explodeFactor * 0.65;
      satellites.forEach((sat, idx) => {
        const angle = sat.userData.baseAngle + (spin ? t * 0.45 : 0);
        sat.position.x = Math.cos(angle) * orbitRadius;
        sat.position.z = Math.sin(angle) * orbitRadius;
        sat.position.y = sat.userData.yOffset + (spin ? Math.sin(t * 1.4 + idx) * 0.12 : 0);
        if (spin) {
          sat.rotation.x += 0.01;
          sat.rotation.y += 0.012;
        }
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      plateMat.dispose();
      cageGeo.dispose();
      cageEdges.dispose();
      edgeMat.dispose();
      satellites.forEach((s) => {
        s.geometry.dispose();
        (s.material as THREE.Material).dispose();
      });
      renderer.dispose();
    };
  }, [compact]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(4.2, 2.7, 5.1);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="rounded-[10px] border border-white/10 bg-black shadow-2xl overflow-hidden">
      {/* Header Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-[#0c0c0c]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            {title}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExploded((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 border transition ${
              exploded
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {exploded ? 'Assembled' : 'Explode'}
          </button>
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 border transition ${
              wireframe
                ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            Blueprint
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-label={autoRotate ? 'Pause 3D rotation' : 'Play 3D rotation'}
            className="p-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleResetCamera}
            aria-label="Reset 3D camera view"
            className="p-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Canvas Viewport */}
      <div className={`relative w-full ${compact ? 'h-[300px]' : 'h-[390px] sm:h-[440px]'} bg-[radial-gradient(circle_at_center,rgba(54,99,216,0.22),rgba(0,0,0,0.98))]`}>
        {webglSupported ? (
          <div
            ref={containerRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            aria-label="Interactive 3D Digital Product Vault — drag to rotate, scroll to zoom, click 3D nodes to inspect"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <Box className="w-12 h-12 text-sky-400 mb-3" />
            <p className="text-sm font-semibold text-white">3D WebGL Fallback Preview</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              WebGL hardware rendering is unavailable on this browser context. Use the hotspot selector below to inspect the architecture layers.
            </p>
          </div>
        )}

        {/* Accent Color Customizer Overlay */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 backdrop-blur-md">
          <span className="text-[11px] text-slate-400 mr-1">Finish:</span>
          {ACCENT_PALETTE.map((c) => (
            <button
              key={c.hex}
              type="button"
              title={c.name}
              onClick={() => setAccentColor(c.hex)}
              className={`w-4 h-4 rounded-full border transition-transform ${
                accentColor.toLowerCase() === c.hex.toLowerCase()
                  ? 'scale-125 border-white'
                  : 'border-slate-600 opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>

        <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800/80 text-[11px] text-slate-400 pointer-events-none">
          Drag to rotate • Scroll to zoom • Click 3D nodes
        </div>
      </div>

      {/* Interactive Hotspot Inspector */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-900/40">
        <div className="flex flex-wrap gap-1.5 mb-3">
          {DEFAULT_HOTSPOTS.map((hs) => (
            <button
              key={hs.id}
              type="button"
              onClick={() => setActiveHotspot(hs)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition border ${
                activeHotspot.id === hs.id
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {hs.label}
            </button>
          ))}
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">
              {activeHotspot.label}{' '}
              <span className="text-xs font-normal text-sky-400 ml-1">
                — {activeHotspot.subtitle}
              </span>
            </p>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">{activeHotspot.detail}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
