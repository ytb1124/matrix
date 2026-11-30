// MATRIX 소개 페이지의 3D 장면.
// React와 분리된 순수 three.js 클래스입니다. StageCanvas.tsx가 생성·연결합니다.
//
// 조형 원리: 격자의 한 칸 = 확인된 정보 하나.
//   흩어진 64개 조각 → 8×8 격자(정렬) → 뒤집히며 MATRIX 로고(구조) → 격자선을 따라 신호(연결)
//   → 확인 안 된 칸은 비워짐(태도) → 격자가 눕혀져 무대 바닥이 되고 프레임과 조명이 올라옴(완성)

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ensureFonts, makeFragmentAtlas, makeLogoAtlas, cellUV } from './atlas';
import { palette } from './palette';
import { phases, p, groupAt, cameraAt, restPoint, stageLayout } from './timeline';
import { clamp01, lerp, mulberry32, smooth, easeBack, easeOut, range } from './math';
import { fragments } from '../content/fragments';
import { statusCells, type TileStatus } from './status';
import { mobileWorldScale } from './framing';

export type Quality = 'high' | 'low';

export interface LabelFrame {
  key: 'people' | 'space' | 'tech' | 'hub';
  x: number;
  y: number;
  opacity: number;
}

export interface SceneOptions {
  quality: Quality;
  reducedMotion: boolean;
  onLabels?: (labels: LabelFrame[]) => void;
  onQualityDrop?: (q: Quality) => void;
  onPerformance?: (sample: { fps: number; maxFrameMs: number; drawCalls: number; pixelRatio: number }) => void;
}

const TILE = 0.94;
const DEPTH = 0.1;

interface Tile {
  i: number;
  col: number;
  row: number;
  root: THREE.Group;
  translucentBody: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> | null;
  faceA: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  faceB: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  dashed: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineDashedMaterial>;
  solid: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  cloud: THREE.Vector3;
  cloudRot: THREE.Vector3;
  scatter: THREE.Vector3;
  scatterRot: THREE.Vector3;
  grid: THREE.Vector3;
  alignDelay: number;
  flipDelay: number;
  phase: number;
  status: TileStatus;
  hl: number;
  lift: number;
}

interface SignalPath {
  core: THREE.Mesh<THREE.TubeGeometry, THREE.ShaderMaterial>;
  glow: THREE.Mesh<THREE.TubeGeometry, THREE.ShaderMaterial>;
  delay: number;
}

const signalVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const signalFrag = /* glsl */ `
  uniform float uReveal;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOffset;
  uniform float uOpacity;
  uniform float uBase;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float x = vUv.x;
    float drawn = step(x, uReveal);
    float head = fract(uTime * uSpeed + uOffset);
    float d = head - x;
    d = d < 0.0 ? d + 1.0 : d;
    float trail = exp(-d * 9.0) * step(0.999, uReveal);
    float front = exp(-abs(x - uReveal) * 30.0) * step(uReveal, 0.999) * step(0.001, uReveal);
    float a = clamp((uBase + trail * 1.2) * drawn + front, 0.0, 1.0);
    vec3 col = mix(uColor, vec3(1.0, 0.72, 0.45), clamp(trail * 0.6 + front * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(col, a * uOpacity);
  }
`;

const coneVert = /* glsl */ `
  varying float vH;
  varying vec3 vN;
  varying vec3 vV;
  uniform float uHeight;
  void main() {
    vH = (position.y / uHeight) + 0.5;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const coneFrag = /* glsl */ `
  varying float vH;
  varying vec3 vN;
  varying vec3 vV;
  uniform float uIntensity;
  uniform vec3 uColor;
  void main() {
    float edge = pow(abs(dot(vN, vV)), 1.6);
    float fall = pow(vH, 1.4);
    gl_FragColor = vec4(uColor, edge * fall * uIntensity * 0.28);
  }
`;

export class MatrixScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120);
  private world = new THREE.Group();
  private grid = new THREE.Group();
  private signals = new THREE.Group();
  private frame = new THREE.Group();
  private tiles: Tile[] = [];
  private paths: SignalPath[] = [];
  private bodyInstances!: THREE.InstancedMesh;
  private instanceTransform = new THREE.Matrix4();
  private instanceScale = new THREE.Vector3();
  private pixelRatioLimit = 2;
  private nodes: { key: LabelFrame['key']; pos: THREE.Vector3; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }[] = [];
  private pillars: THREE.Object3D[] = [];
  private topBar!: THREE.Object3D;
  private spots: THREE.SpotLight[] = [];
  private cones: THREE.Mesh<THREE.ConeGeometry, THREE.ShaderMaterial>[] = [];
  private key!: THREE.DirectionalLight;
  private rim!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private floor!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private bgBase = new THREE.Color(palette.bg);
  private bgDim = new THREE.Color(palette.bgDim);
  private bgColor = new THREE.Color(palette.bg);
  private dust!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private disposables: { dispose(): void }[] = [];

  private targetT = 0;
  private t = 0;
  private time = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  private width = 1;
  private height = 1;
  private mobile = false;
  private respScale = 1;
  private dpr = 1;
  private frameTimes: number[] = [];

  private pointer = new THREE.Vector2(0, 0);
  private pointerSmooth = new THREE.Vector2(0, 0);
  private pointerActive = 0;
  private pointerLocal = new THREE.Vector3(99, 99, 0);
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane();
  private ripples: { x: number; y: number; start: number }[] = [];

  private focus = new Set<number>();
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private lookAt = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, private opts: SceneOptions) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: opts.quality === 'high',
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(palette.bg);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = opts.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = this.bgColor;
    this.scene.fog = new THREE.Fog(palette.bg, 18, 48);
    this.scene.add(this.world);
    this.world.add(this.grid, this.frame);
    this.grid.add(this.signals);
  }

  async init() {
    await ensureFonts();
    const atlasSize = this.opts.quality === 'high' ? 2048 : 1024;
    const fragTex = makeFragmentAtlas(atlasSize);
    this.disposables.push(fragTex);
    const logoTex = await makeLogoAtlas(atlasSize);
    this.disposables.push(logoTex);

    if (this.opts.quality === 'high') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const room = new RoomEnvironment();
      const env = pmrem.fromScene(room, 0.04);
      this.scene.environment = env.texture;
      this.scene.environmentIntensity = 0.5;
      room.dispose();
      pmrem.dispose();
      this.disposables.push(env);
    }
    fragTex.anisotropy = logoTex.anisotropy = this.opts.quality === 'high' ? 8 : 2;

    this.buildLights();
    this.buildTiles(fragTex, logoTex);
    this.buildSignals();
    this.buildFrame();
    this.buildFloorAndDust();
    // Compile materials before revealing the canvas, including the later stage frame.
    this.frame.visible = true;
    await this.renderer.compileAsync(this.scene, this.camera);
    this.frame.visible = false;
  }

  // ───────────────────────────── 구성 ─────────────────────────────

  private buildLights() {
    this.hemi = new THREE.HemisphereLight('#ffffff', '#d8d1c4', 0.85);
    this.key = new THREE.DirectionalLight('#fffaf2', 1.8);
    this.key.position.set(-5, 9, 9);
    if (this.opts.quality === 'high') {
      // 바닥에 떨어지는 부드러운 그림자 — 흰 배경에서 오브젝트를 공간에 붙여 줍니다
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(2048, 2048);
      const sc = this.key.shadow.camera;
      sc.left = sc.bottom = -14;
      sc.right = sc.top = 14;
      sc.near = 1;
      sc.far = 40;
      this.key.shadow.bias = -0.0005;
      this.key.shadow.normalBias = 0.02;
      this.key.shadow.radius = 6;
    }
    this.rim = new THREE.DirectionalLight(palette.signal, 1.2);
    this.rim.position.set(6, 1.5, -7);
    this.scene.add(this.hemi, this.key, this.rim);

    const target = new THREE.Object3D();
    target.position.set(0, stageLayout.y, stageLayout.z);
    this.world.add(target);
    const coneGeo = new THREE.ConeGeometry(1, 1, this.opts.quality === 'high' ? 48 : 24, 1, true);
    this.disposables.push(coneGeo);
    [-2.4, 2.4].forEach((x) => {
      const s = new THREE.SpotLight(palette.tungsten, 0, 30, 0.36, 0.7, 1.1);
      s.position.set(x, 6.4, 2.8);
      s.target = target;
      if (this.opts.quality === 'high') {
        s.castShadow = true;
        s.shadow.mapSize.set(1024, 1024);
        s.shadow.bias = -0.0008;
        s.shadow.radius = 4;
      }
      this.world.add(s);
      this.spots.push(s);

      // 빛줄기(가짜 볼류메트릭)
      const len = s.position.distanceTo(target.position);
      const mat = new THREE.ShaderMaterial({
        vertexShader: coneVert,
        fragmentShader: coneFrag,
        uniforms: { uIntensity: { value: 0 }, uColor: { value: new THREE.Color(palette.tungsten) }, uHeight: { value: 1 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.disposables.push(mat);
      const cone = new THREE.Mesh(coneGeo, mat);
      const radius = Math.tan(0.36) * len;
      cone.scale.set(radius, len, radius);
      cone.position.copy(s.position).lerp(target.position, 0.5);
      cone.lookAt(target.position);
      cone.rotateX(-Math.PI / 2);
      cone.renderOrder = 10;
      this.world.add(cone);
      this.cones.push(cone);
    });
  }

  private buildTiles(fragTex: THREE.Texture, logoTex: THREE.Texture) {
    const rand = mulberry32(7);
    const bodyGeo = new THREE.BoxGeometry(TILE, TILE, DEPTH);
    const edgeGeo = new THREE.EdgesGeometry(bodyGeo);
    this.disposables.push(bodyGeo, edgeGeo);

    // 출처별 클러스터 중심(문제 장면) — 다섯 개의 '창'
    const clusters = [
      new THREE.Vector3(-2.3, 2.2, -1.2),
      new THREE.Vector3(1.0, 2.7, -2.6),
      new THREE.Vector3(2.9, -0.2, -1.2),
      new THREE.Vector3(-1.9, -2.3, -0.4),
      new THREE.Vector3(1.4, -2.7, -0.9),
    ];

    const unknown = new Set(statusCells.unknown);
    const provided = new Set(statusCells.provided);

    const high = this.opts.quality === 'high';
    const material = high
      ? new THREE.MeshPhysicalMaterial({ color: palette.body, roughness: 0.42, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.35 })
      : new THREE.MeshStandardMaterial({ color: palette.body, roughness: 0.5, metalness: 0.1 });
    this.bodyInstances = new THREE.InstancedMesh(bodyGeo, material, 64);
    this.bodyInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bodyInstances.frustumCulled = false;
    this.bodyInstances.castShadow = high;
    this.grid.add(this.bodyInstances);
    this.disposables.push(material, this.bodyInstances);

    // Only fading unknown tiles need separate bodies so transparency sorts correctly.
    const fadeMaterial = high ? material.clone() : null;
    if (fadeMaterial) {
      fadeMaterial.transparent = true;
      fadeMaterial.depthWrite = false;
      this.disposables.push(fadeMaterial);
    }

    for (let i = 0; i < 64; i++) {
      const col = i % 8;
      const row = Math.floor(i / 8);
      const root = new THREE.Group();

      const translucentBody = fadeMaterial && unknown.has(i) ? new THREE.Mesh(bodyGeo, fadeMaterial) : null;
      if (translucentBody) root.add(translucentBody);

      const geoA = new THREE.PlaneGeometry(TILE * 0.985, TILE * 0.985);
      cellUV(geoA, i);
      const matA = new THREE.MeshStandardMaterial({ map: fragTex, roughness: 0.62, metalness: 0, emissiveMap: fragTex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.0 });
      const faceA = new THREE.Mesh(geoA, matA);
      faceA.position.z = DEPTH / 2 + 0.002;

      const geoB = new THREE.PlaneGeometry(TILE * 0.985, TILE * 0.985);
      cellUV(geoB, i);
      const matB = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.55, metalness: 0, emissiveMap: logoTex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05 });
      const faceB = new THREE.Mesh(geoB, matB);
      faceB.position.z = -DEPTH / 2 - 0.002;
      faceB.rotation.y = Math.PI;
      faceB.receiveShadow = true;

      const dashedMat = new THREE.LineDashedMaterial({ color: palette.ink, dashSize: 0.07, gapSize: 0.05, transparent: true, opacity: 0 });
      const dashed = new THREE.LineSegments(edgeGeo, dashedMat);
      dashed.computeLineDistances();
      dashed.visible = false;
      const solidMat = new THREE.LineBasicMaterial({ color: palette.signal, transparent: true, opacity: 0 });
      const solid = new THREE.LineSegments(edgeGeo, solidMat);
      solid.scale.setScalar(1.03);
      solid.visible = false;

      root.add(faceA, faceB, dashed, solid);
      this.grid.add(root);
      this.disposables.push(geoA, matA, geoB, matB, dashedMat, solidMat);

      // 히어로: 깊이 방향으로 분해된 MATRIX 로고(무대 위의 얼굴). 스크롤하면 뒤돌아 '무대 뒤'의 조각을 보여 줍니다.
      const cloud = new THREE.Vector3((col - 3.5) * 1.2, (3.5 - row) * 1.2, (rand() - 0.5) * 3.4);
      const cloudRot = new THREE.Vector3((rand() - 0.5) * 0.3, (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.12);

      const c = clusters[fragments[i].sourceIndex];
      const scatter = new THREE.Vector3(c.x + (rand() - 0.5) * 2.6, c.y + (rand() - 0.5) * 2.0, c.z + (rand() - 0.5) * 2.2);
      const scatterRot = new THREE.Vector3((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.7, (rand() - 0.5) * 0.5);

      const grid = new THREE.Vector3((col - 3.5) * 1, (3.5 - row) * 1, 0);

      this.tiles.push({
        i, col, row, root, translucentBody, faceA, faceB, dashed, solid,
        cloud, cloudRot, scatter, scatterRot, grid,
        alignDelay: (row / 7) * 0.42 + rand() * 0.08,
        flipDelay: ((col + row) / 14) * 0.55,
        phase: rand() * Math.PI * 2,
        status: unknown.has(i) ? 'unknown' : provided.has(i) ? 'provided' : 'verified',
        hl: 0,
        lift: 0,
      });
    }
  }

  private buildSignals() {
    const Z = 0.085;
    const v = (x: number, y: number) => new THREE.Vector3(x, y, Z);
    const nodeDefs: { key: LabelFrame['key']; at: [number, number] }[] = [
      { key: 'people', at: [-3, 2] },
      { key: 'space', at: [3, 3] },
      { key: 'tech', at: [2, -3] },
      { key: 'hub', at: [0, 0] },
    ];
    const routes: [number, number][][] = [
      [[-3, 2], [-3, 1], [-1, 1], [-1, 0], [0, 0]],
      [[3, 3], [1, 3], [1, 0], [0, 0]],
      [[2, -3], [2, -1], [0, -1], [0, 0]],
      [[-3, 2], [-3, 3], [3, 3]],
      [[2, -3], [-2, -3], [-2, 2], [-3, 2]],
      [[3, 3], [4, 3], [4, -2], [2, -2], [2, -3]],
      // 로고의 굵은 중앙 십자 — 허브
      [[0, 4], [0, -4]],
      [[-4, 0], [4, 0]],
    ];
    routes.forEach((pts, idx) => {
      const path = new THREE.CurvePath<THREE.Vector3>();
      for (let k = 0; k < pts.length - 1; k++) path.add(new THREE.LineCurve3(v(...pts[k]), v(...pts[k + 1])));
      const segs = Math.max(8, pts.length * (this.opts.quality === 'high' ? 24 : 12));
      const coreGeo = new THREE.TubeGeometry(path, segs, 0.018, 6, false);
      const glowGeo = new THREE.TubeGeometry(path, segs, 0.07, 8, false);
      const isCross = idx >= 6;
      const mk = (base: number, opacity: number) =>
        new THREE.ShaderMaterial({
          vertexShader: signalVert,
          fragmentShader: signalFrag,
          uniforms: {
            uReveal: { value: 0 },
            uTime: { value: 0 },
            uSpeed: { value: isCross ? 0.18 : 0.32 + idx * 0.03 },
            uOffset: { value: idx * 0.23 },
            uOpacity: { value: opacity },
            uBase: { value: base },
            uColor: { value: new THREE.Color(palette.signal) },
          },
          transparent: true,
          depthWrite: false,
        });
      const core = new THREE.Mesh(coreGeo, mk(isCross ? 0.75 : 0.6, 1));
      const glow = new THREE.Mesh(glowGeo, mk(isCross ? 0.1 : 0.06, 0.45));
      core.renderOrder = glow.renderOrder = 5;
      this.signals.add(glow, core);
      this.paths.push({ core, glow, delay: isCross ? 0 : 0.1 + (idx % 6) * 0.08 });
      this.disposables.push(coreGeo, glowGeo, core.material, glow.material);
    });

    const ringGeo = new THREE.RingGeometry(0.11, 0.16, this.opts.quality === 'high' ? 40 : 24);
    this.disposables.push(ringGeo);
    nodeDefs.forEach((n) => {
      const mat = new THREE.MeshBasicMaterial({ color: palette.signal, transparent: true, opacity: 0, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(n.at[0], n.at[1], Z + 0.01);
      if (n.key === 'hub') ring.scale.setScalar(1.6);
      this.signals.add(ring);
      this.nodes.push({ key: n.key, pos: ring.position.clone(), ring });
      this.disposables.push(mat);
    });
  }

  /** 무대 프레임: 정사각 트러스(4개의 현 + 지그재그 사재). 로고의 굵은 외곽선이 서서 무대의 프레임이 됩니다. */
  private buildFrame() {
    const mat = new THREE.MeshStandardMaterial({ color: '#2a2826', metalness: 0.85, roughness: 0.32 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
    this.disposables.push(mat, cyl);
    const W = 0.34;
    const R = 0.026;

    const truss = (len: number) => {
      const bays = Math.round(len / W);
      const count = 4 + bays * 4;
      const mesh = new THREE.InstancedMesh(cyl, mat, count);
      mesh.castShadow = true;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      let n = 0;
      const member = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
        const dir = this.tmp.subVectors(b, a);
        const l = dir.length();
        q.setFromUnitVectors(up, dir.normalize());
        m.compose(this.tmp2.addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(r, l, r));
        mesh.setMatrixAt(n++, m);
      };
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [(x * W) / 2, (z * W) / 2]);
      corners.forEach(([x, z]) => member(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, len, z), R * 1.4));
      for (let b = 0; b < bays; b++) {
        const y0 = (b / bays) * len;
        const y1 = ((b + 1) / bays) * len;
        for (let s = 0; s < 4; s++) {
          const [x0, z0] = corners[s];
          const [x1, z1] = corners[(s + 1) % 4];
          const flip = (b + s) % 2 === 0;
          member(new THREE.Vector3(x0, flip ? y0 : y1, z0), new THREE.Vector3(x1, flip ? y1 : y0, z1), R * 0.7);
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      this.disposables.push(mesh);
      return mesh;
    };

    // 무대 바닥(눕힌 격자)의 앞쪽 가장자리에 맞춰 세웁니다
    const half = 4 * stageLayout.scale;
    const H = 6.2;
    const SPAN = half * 2 + 1.1;
    const floorY = stageLayout.y - DEPTH * stageLayout.scale * 0.5;
    const frontZ = stageLayout.z + half + 0.35;
    [-1, 1].forEach((s) => {
      const pivot = new THREE.Group();
      pivot.position.set((s * SPAN) / 2, floorY, frontZ);
      pivot.add(truss(H));
      pivot.scale.y = 0.0001;
      this.frame.add(pivot);
      this.pillars.push(pivot);
    });
    const top = new THREE.Group();
    const bar = truss(SPAN + W);
    bar.rotation.z = -Math.PI / 2;
    bar.position.x = -(SPAN + W) / 2;
    top.add(bar);
    top.position.set(0, floorY + H - W / 2, frontZ);
    top.scale.x = 0.0001;
    this.frame.add(top);
    this.topBar = top;
    this.frame.visible = false;
  }

  private buildFloorAndDust() {
    const geo = new THREE.PlaneGeometry(80, 80);
    const mat = new THREE.ShadowMaterial({ color: '#3a2f27', opacity: 0.14 });
    this.floor = new THREE.Mesh(geo, mat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -4.6;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    this.disposables.push(geo, mat);

    const count = this.opts.quality === 'high' ? 520 : 220;
    const rand = mulberry32(3);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 22;
      pos[i * 3 + 1] = rand() * 10 - 3;
      pos[i * 3 + 2] = (rand() - 0.5) * 16;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dm = new THREE.PointsMaterial({ color: '#8a7f73', size: 0.03, transparent: true, opacity: 0.2, depthWrite: false });
    this.dust = new THREE.Points(dg, dm);
    this.scene.add(this.dust);
    this.disposables.push(dg, dm);
  }

  // ───────────────────────────── 외부 API ─────────────────────────────

  /** 스크롤 타임라인 값(0–6) */
  setTarget(t: number) {
    this.targetT = this.opts.reducedMotion ? restPoint(t) : t;
    if (this.opts.reducedMotion) this.renderOnce();
  }

  /** 정규화된 포인터 좌표(-1..1). active=false면 호버 반응을 거둡니다 */
  setPointer(nx: number, ny: number, active: boolean) {
    this.pointer.set(nx, ny);
    this.pointerActive = active ? 1 : 0;
  }

  /** 탭/클릭 위치에서 격자에 파동 */
  ripple(nx: number, ny: number) {
    if (this.opts.reducedMotion) return;
    const hit = this.hitGrid(nx, ny);
    if (hit) this.ripples.push({ x: hit.x, y: hit.y, start: this.time });
    if (this.ripples.length > 4) this.ripples.shift();
  }

  /** 탐색 데모·태도 섹션에서 특정 칸 강조 */
  setFocus(cells: number[] | null) {
    this.focus = new Set(cells ?? []);
    if (this.opts.reducedMotion) this.renderOnce();
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.mobile = w < 760 && h > w;
    const aspect = w / h;
    this.respScale = this.mobile ? mobileWorldScale(w, h) : Math.min(1, Math.max(0.44, aspect / 1.3));
    this.dpr = Math.min(window.devicePixelRatio || 1, this.opts.quality === 'high' ? 1.5 : 1.25, this.pixelRatioLimit);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = aspect;
    this.camera.fov = this.mobile ? 38 : 35;
    this.camera.updateProjectionMatrix();
    if (this.opts.reducedMotion) this.renderOnce();
  }

  start() {
    if (this.opts.reducedMotion) {
      this.renderOnce();
      return;
    }
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const elapsed = (now - this.last) / 1000;
      const dt = Math.min(0.05, elapsed);
      this.last = now;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.watchPerformance(elapsed);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** 한 프레임만 그립니다(정지 이미지/썸네일용) */
  renderOnce() {
    this.update(0);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
  }

  // ───────────────────────────── 프레임 ─────────────────────────────

  private watchPerformance(dt: number) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.opts.onPerformance?.({
      fps: Math.round(1 / avg),
      maxFrameMs: Math.round(Math.max(...this.frameTimes) * 1000),
      drawCalls: this.renderer.info.render.calls,
      pixelRatio: this.dpr,
    });
    this.frameTimes = [];
    const minimum = this.opts.quality === 'low' ? 0.85 : 1;
    if (avg > 1 / 45 && this.dpr > minimum) {
      this.dpr = Math.max(minimum, this.dpr - 0.25);
      this.pixelRatioLimit = this.dpr;
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.width, this.height, false);
    } else if (avg > 1 / 30 && this.opts.quality === 'high') {
      this.renderer.shadowMap.enabled = false;
      this.opts.quality = 'low';
      this.opts.onQualityDrop?.('low');
    }
  }

  private hitGrid(nx: number, ny: number) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    this.grid.updateMatrixWorld();
    const n = this.tmp.set(0, 0, 1).transformDirection(this.grid.matrixWorld);
    const o = this.tmp2.setFromMatrixPosition(this.grid.matrixWorld);
    this.plane.setFromNormalAndCoplanarPoint(n, o);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, hit)) return null;
    return this.grid.worldToLocal(hit);
  }

  private update(dt: number) {
    const rm = this.opts.reducedMotion;
    this.time += rm ? 0 : dt;
    // 스크롤 값 자체는 브라우저 기본 스크롤을 따르고, 장면만 부드럽게 따라갑니다
    const follow = rm ? 1 : 1 - Math.exp(-dt * (this.mobile ? 14 : 5.5));
    this.t += (this.targetT - this.t) * (dt === 0 ? 1 : follow);
    const t = this.t;
    const time = this.time;

    // 포인터
    const pf = 1 - Math.exp(-dt * 4);
    this.pointerSmooth.lerp(this.pointer, dt === 0 ? 1 : pf);

    // 카메라
    const cam = cameraAt(t, this.mobile);
    const par = rm ? 0 : this.mobile ? 0.15 : 0.45;
    this.camera.position.set(cam.pos[0] + this.pointerSmooth.x * par, cam.pos[1] + this.pointerSmooth.y * par * 0.6, cam.pos[2]);
    this.lookAt.set(cam.look[0], cam.look[1], cam.look[2]);
    this.camera.lookAt(this.lookAt);

    // 격자 그룹
    const g = groupAt(t, this.mobile);
    this.world.scale.setScalar(this.respScale);
    this.world.position.y = this.mobile ? -2.2 * smooth(p(t, 'toStage')) : 0;
    this.grid.position.set(g.pos[0], g.pos[1], g.pos[2]);
    if (this.mobile && g.pos[1] > 0) this.grid.position.y *= 0.65 / this.respScale;
    this.grid.rotation.set(g.rotX, g.rotY, 0);
    this.grid.scale.setScalar(g.scale);

    const align = p(t, 'align');
    const flip = p(t, 'flip');
    const sig = p(t, 'signal');
    const scatterRaw = p(t, 'scatter');
    const scatter = smooth(scatterRaw);
    const hollow = smooth(p(t, 'hollow')) * (1 - smooth(range(t, phases.toStage[0], phases.toStage[0] + 0.25)));
    const stage = smooth(p(t, 'toStage'));
    const frameK = p(t, 'frame');
    const light = smooth(p(t, 'light'));

    // 포인터 위치(격자 평면)
    const hoverWeight = Math.max(clamp01(align * 1.4), 1 - scatterRaw) * (this.pointerActive ? 1 : 0) * (rm ? 0 : 1);
    if (hoverWeight > 0) {
      const hit = this.hitGrid(this.pointerSmooth.x, this.pointerSmooth.y);
      if (hit) this.pointerLocal.copy(hit);
    }
    this.ripples = this.ripples.filter((r) => time - r.start < 2.5);

    for (const tile of this.tiles) {
      const ka = easeBack(clamp01((align - tile.alignDelay) / 0.5));
      const kaLin = clamp01((align - tile.alignDelay) / 0.5);
      // 히어로에서는 로고 면(뒤집힌 상태)으로 시작해, 흩어지며 조각 면으로 돌아섭니다
      const heroK = 1 - smooth(clamp01((scatterRaw - tile.flipDelay * 0.6) / 0.55));
      const kf = Math.max(heroK, smooth(clamp01((flip - tile.flipDelay) / 0.45)));

      // 위치: 별자리 → 흩어짐 → 격자
      const px = lerp(lerp(tile.cloud.x, tile.scatter.x, scatter), tile.grid.x, ka);
      const py = lerp(lerp(tile.cloud.y, tile.scatter.y, scatter), tile.grid.y, ka);
      let pz = lerp(lerp(tile.cloud.z, tile.scatter.z, scatter), tile.grid.z, ka);

      const float = (1 - kaLin) * (rm ? 0 : 1);
      const fx = Math.sin(time * 0.5 + tile.phase) * 0.16 * float;
      const fy = Math.cos(time * 0.42 + tile.phase * 1.3) * 0.2 * float;
      // 문제 장면에서는 조각이 불안하게 떨립니다
      const jitter = scatter * (1 - kaLin) * (rm ? 0 : 1);
      const jx = Math.sin(time * 7.0 + tile.phase * 5) * 0.012 * jitter;

      // 뒤집힐 때 앞으로 튀어나왔다 돌아오는 팝
      pz += Math.sin(kf * Math.PI) * 0.55;

      // 호버·리플·강조로 떠오름
      let lift = 0;
      if (hoverWeight > 0) {
        const dx = lerp(tile.cloud.x, tile.grid.x, kaLin) - this.pointerLocal.x;
        const dy = lerp(tile.cloud.y, tile.grid.y, kaLin) - this.pointerLocal.y;
        lift += 0.32 * Math.exp(-(dx * dx + dy * dy) / 1.4) * hoverWeight;
      }
      for (const r of this.ripples) {
        const age = time - r.start;
        const d = Math.hypot(tile.grid.x - r.x, tile.grid.y - r.y);
        const w = d - age * 6;
        lift += 0.45 * Math.exp(-(w * w) / 0.6) * Math.exp(-age * 1.6) * Math.max(kaLin, 1 - scatterRaw);
      }
      const focused = this.focus.has(tile.i) ? 1 : 0;
      tile.hl += (focused - tile.hl) * (dt === 0 ? 1 : 1 - Math.exp(-dt * 8));
      lift += tile.hl * 0.38;
      tile.lift += (lift - tile.lift) * (dt === 0 ? 1 : 1 - Math.exp(-dt * 10));

      tile.root.position.set(px + fx + jx, py + fy, pz + tile.lift);

      const rx = lerp(lerp(tile.cloudRot.x, tile.scatterRot.x, scatter), 0, kaLin);
      const ry = lerp(lerp(tile.cloudRot.y, tile.scatterRot.y, scatter), 0, kaLin);
      const rz = lerp(lerp(tile.cloudRot.z, tile.scatterRot.z, scatter), 0, kaLin);
      const spin = (1 - kaLin) * (rm ? 0 : 1);
      tile.root.rotation.set(
        rx + Math.sin(time * 0.3 + tile.phase) * 0.08 * spin,
        ry + Math.PI * kf + Math.cos(time * 0.25 + tile.phase) * 0.1 * spin,
        rz,
      );

      // 미확인 칸은 비워 둡니다
      const empty = tile.status === 'unknown' ? hollow : 0;
      const solidAlpha = 1 - empty;
      const transparent = solidAlpha < 0.999;
      for (const m of [tile.faceA.material, tile.faceB.material]) {
        m.transparent = transparent;
        m.opacity = solidAlpha;
        m.depthWrite = !transparent;
      }
      const visible = solidAlpha > 0.01;
      if (tile.translucentBody) {
        tile.translucentBody.visible = visible && transparent;
        tile.translucentBody.material.opacity = solidAlpha;
      }
      tile.root.updateMatrix();
      this.instanceScale.setScalar(tile.translucentBody && transparent ? 0 : solidAlpha);
      this.instanceTransform.copy(tile.root.matrix).scale(this.instanceScale);
      this.bodyInstances.setMatrixAt(tile.i, this.instanceTransform);
      tile.faceA.visible = visible && kf < 0.999;
      tile.faceB.visible = visible && kf > 0.001;
      tile.dashed.material.opacity = empty * 0.8;
      tile.dashed.visible = empty > 0.01;

      tile.solid.material.opacity = tile.hl * 0.95;
      tile.solid.visible = tile.hl > 0.01;
      tile.faceB.material.emissive.set(tile.hl > 0.01 ? palette.signal : '#ffffff');
      tile.faceB.material.emissiveIntensity = tile.hl > 0.01 ? 0.05 + tile.hl * 0.25 : lerp(0.05, 0.0, light);
    }

    this.bodyInstances.instanceMatrix.needsUpdate = true;

    // 신호
    const sigOpacity = sig > 0 ? (t < 3.0 ? 1 : t < 4.8 ? 0.55 : lerp(0.55, 1, stage)) : 0;
    for (const path of this.paths) {
      const reveal = clamp01((sig - path.delay) / 0.6);
      for (const mesh of [path.core, path.glow]) {
        const u = mesh.material.uniforms;
        u.uReveal.value = rm ? (sig > 0.5 ? 1 : 0) : easeOut(reveal);
        u.uTime.value = time;
        mesh.material.uniforms.uOpacity.value = (mesh === path.glow ? 0.55 : 1) * sigOpacity;
      }
      path.core.visible = path.glow.visible = sig > 0;
    }
    const labelK = range(t, phases.labels[0], phases.labels[0] + 0.08) * (1 - range(t, phases.labels[1] - 0.06, phases.labels[1]));
    const labels: LabelFrame[] = [];
    for (const n of this.nodes) {
      const pulse = rm ? 1 : 1 + Math.sin(time * 3 + n.pos.x) * 0.12;
      n.ring.scale.setScalar((n.key === 'hub' ? 1.6 : 1) * pulse);
      n.ring.material.opacity = sig * sigOpacity * 0.9;
      this.tmp.copy(n.pos).applyMatrix4(this.signals.matrixWorld).project(this.camera);
      labels.push({ key: n.key, x: (this.tmp.x * 0.5 + 0.5) * this.width, y: (-this.tmp.y * 0.5 + 0.5) * this.height, opacity: labelK });
    }
    this.opts.onLabels?.(labels);

    // 무대: 프레임, 조명, 바닥
    this.frame.visible = frameK > 0;
    this.pillars.forEach((pl, i) => (pl.scale.y = Math.max(0.0001, easeOut(clamp01((frameK - i * 0.08) / 0.75)))));
    this.topBar.scale.x = Math.max(0.0001, easeOut(clamp01((frameK - 0.5) / 0.5)));
    const flicker = rm ? 1 : 1 - 0.04 * Math.max(0, Math.sin(time * 23)) * (1 - light);
    this.spots.forEach((s, i) => {
      const k = clamp01((light - i * 0.15) / 0.85);
      s.intensity = k * 85 * flicker;
      this.cones[i].material.uniforms.uIntensity.value = k * flicker;
      this.cones[i].visible = k > 0.001;
    });
    this.key.intensity = lerp(1.8, 0.7, light);
    this.hemi.intensity = lerp(0.85, 0.45, light);
    this.rim.intensity = lerp(1.2, 0.5, stage);
    this.scene.environmentIntensity = lerp(0.5, 0.25, light);
    // 공연 시작: 객석 조명이 살짝 어두워집니다
    this.bgColor.copy(this.bgBase).lerp(this.bgDim, light);
    (this.scene.fog as THREE.Fog).color.copy(this.bgColor);
    this.renderer.setClearColor(this.bgColor);
    this.floor.material.opacity = lerp(0.14, 0.22, stage);
    this.floor.position.y = lerp(-4.6, (stageLayout.y - 0.1) * this.respScale, stage);

    this.dust.material.opacity = lerp(0.12, 0.35, light);
    if (!rm) {
      this.dust.rotation.y = time * 0.01;
      this.dust.position.y = Math.sin(time * 0.1) * 0.2;
    }
  }
}
