import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { DayPhase } from './types';

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

/**
 * Generates an involute-inspired spoked horology gear geometry procedurally.
 */
function createInvoluteGearGeometry(
  teeth: number,
  outerR: number,
  rootR: number,
  thickness: number,
  innerHoleR: number,
  spokes = 5
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.72;
    const midR = rootR + (outerR - rootR) * 0.55;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * midR, Math.sin(a1) * midR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * midR, Math.sin(a4) * midR);
    shape.lineTo(Math.cos(a0 + step * 0.9) * rootR, Math.sin(a0 + step * 0.9) * rootR);
  }
  shape.closePath();

  // Spoked weight-reduction cutouts
  if (spokes > 0 && innerHoleR > 0.05) {
    const spokeOuter = rootR * 0.8;
    const spokeInner = Math.max(innerHoleR * 1.45, rootR * 0.28);
    if (spokeOuter - spokeInner > 0.08) {
      const gapAngle = (Math.PI * 2) / spokes;
      const pad = 0.2;
      for (let s = 0; s < spokes; s++) {
        const startA = s * gapAngle + pad;
        const endA = (s + 1) * gapAngle - pad;
        if (endA <= startA + 0.15) continue;
        const hole = new THREE.Path();
        const segs = 10;
        for (let k = 0; k <= segs; k++) {
          const a = startA + ((endA - startA) * k) / segs;
          const x = Math.cos(a) * spokeOuter;
          const y = Math.sin(a) * spokeOuter;
          if (k === 0) hole.moveTo(x, y);
          else hole.lineTo(x, y);
        }
        for (let k = segs; k >= 0; k--) {
          const a = startA + ((endA - startA) * k) / segs;
          hole.lineTo(Math.cos(a) * spokeInner, Math.sin(a) * spokeInner);
        }
        hole.closePath();
        shape.holes.push(hole);
      }
    }
  }

  if (innerHoleR > 0.01) {
    const centerHole = new THREE.Path();
    centerHole.absarc(0, 0, innerHoleR, 0, Math.PI * 2, true);
    shape.holes.push(centerHole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.014, thickness * 0.2),
    bevelSize: Math.min(0.012, thickness * 0.16),
    bevelSegments: 2,
    curveSegments: 12
  });
  geo.center();
  return geo;
}

/**
 * Generates procedural Côtes de Genève (Geneva stripe) bump & color canvas texture.
 */
function createCotesDeGeneveTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c4a669';
    ctx.fillRect(0, 0, size, size);
    const stripeW = 42;
    for (let x = -stripeW; x < size + stripeW; x += stripeW) {
      const grad = ctx.createLinearGradient(x, 0, x + stripeW, 0);
      grad.addColorStop(0, '#967841');
      grad.addColorStop(0.28, '#dfc68c');
      grad.addColorStop(0.5, '#f0dca8');
      grad.addColorStop(0.75, '#b89758');
      grad.addColorStop(1, '#8c6e38');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, stripeW, size);

      // Fine curved brushing arcs inside each stripe
      ctx.strokeStyle = 'rgba(255, 250, 232, 0.14)';
      ctx.lineWidth = 1;
      for (let y = 0; y < size + 40; y += 7) {
        ctx.beginPath();
        ctx.arc(x + stripeW * 0.5, y, stripeW * 0.52, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpiralHairspring(turns = 4.2, innerR = 0.08, outerR = 0.36): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const totalSteps = 120;
  for (let i = 0; i <= totalSteps; i++) {
    const u = i / totalSteps;
    const angle = u * turns * Math.PI * 2;
    const r = innerR + (outerR - innerR) * u;
    pts.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 128, 0.0085, 6, false);
}

export class HorologyScene {
  private ready = false;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;

  private monolithGroup: THREE.Group | null = null;
  private crownGroup: THREE.Group | null = null;
  private lStandGroup: THREE.Group | null = null;

  private gears: Array<{ mesh: THREE.Mesh; speed: number }> = [];
  private balanceWheel: THREE.Group | null = null;

  private keyLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private lampLight: THREE.PointLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private causticMesh: THREE.Mesh | null = null;
  private particles: THREE.Points | null = null;

  private chassisMat: THREE.MeshStandardMaterial | null = null;
  private trimBrassMat: THREE.MeshStandardMaterial | null = null;
  private bridgeMat: THREE.MeshStandardMaterial | null = null;
  private rubyMat: THREE.MeshPhysicalMaterial | null = null;
  private standMat: THREE.MeshStandardMaterial | null = null;

  private width = 1440;
  private height = 900;
  private isPortrait = false;
  private cardPxW = 600;
  private cardPxH = 420;
  private fovDeg = 32;

  private flipAngleRad = 0;
  private liftZ = 0;
  private tiltX = 0;
  private tiltY = 0;
  private themeCurrent = 0;
  private themeTarget = 0;
  private dayPhase: DayPhase = 'day';
  private minutesOfDay = 870; // 14:30 default
  private hourChimePulse = 0;
  private perspPx = 2292;
  private reducedMotion = false;
  private clockStartMs = performance.now();

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.init();
  }

  private init(): void {
    try {
      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = renderer;

      const scene = new THREE.Scene();
      this.scene = scene;

      const pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem = pmrem;
      const roomEnv = new RoomEnvironment();
      scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();

      const camera = new THREE.PerspectiveCamera(this.fovDeg, 16 / 9, 0.1, 80);
      camera.position.set(0, 0, 12);
      this.camera = camera;

      // Studio lighting rig: 5200K daylight ↔ 2700K tungsten bench lamp
      const hemi = new THREE.HemisphereLight(0xfefbf3, 0xb8a991, 0.9);
      scene.add(hemi);
      this.hemiLight = hemi;

      const key = new THREE.DirectionalLight(0xfffaf0, 1.85);
      key.position.set(-4.5, 5.8, 7.2);
      scene.add(key);
      this.keyLight = key;

      const fill = new THREE.DirectionalLight(0xefe6d5, 0.72);
      fill.position.set(5.2, 1.6, 5.5);
      scene.add(fill);
      this.fillLight = fill;

      const rim = new THREE.DirectionalLight(0xffebc2, 0.95);
      rim.position.set(2.5, 4.2, -5.5);
      scene.add(rim);
      this.rimLight = rim;

      const lamp = new THREE.PointLight(0xffc978, 0.0, 26, 1.5);
      lamp.position.set(-3.2, 3.6, 6.4);
      scene.add(lamp);
      this.lampLight = lamp;

      this.buildMonolith(scene);
      this.buildCausticBeam(scene);
      this.buildDustParticles(scene);

      this.canvas.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
        this.ready = false;
      });

      this.ready = true;
    } catch (err) {
      console.warn('Three.js WebGL unavailable, using CSS 3D + SVG horology fallback:', err);
      this.ready = false;
    }
  }

  private buildMonolith(scene: THREE.Scene): void {
    const group = new THREE.Group();
    scene.add(group);
    this.monolithGroup = group;

    const cotesTex = createCotesDeGeneveTexture();

    // Machined satin champagne brass (shifts smoothly toward darkened gunmetal-bronze at night)
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0xc8aa6d,
      metalness: 0.9,
      roughness: 0.27
    });
    this.chassisMat = chassisMat;

    const trimBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd9b86c,
      metalness: 0.94,
      roughness: 0.22
    });
    this.trimBrassMat = trimBrassMat;

    const bridgeMat = new THREE.MeshStandardMaterial({
      color: 0xd2b577,
      map: cotesTex,
      metalness: 0.84,
      roughness: 0.34
    });
    this.bridgeMat = bridgeMat;

    const bluedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x203b60,
      metalness: 0.88,
      roughness: 0.22
    });

    const rubyMat = new THREE.MeshPhysicalMaterial({
      color: 0x9b1b30,
      emissive: 0x450610,
      emissiveIntensity: 0.35,
      metalness: 0.1,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05
    });
    this.rubyMat = rubyMat;

    const standMat = new THREE.MeshStandardMaterial({
      color: 0xb6985e,
      metalness: 0.88,
      roughness: 0.32
    });
    this.standMat = standMat;

    // 1. Machined 14mm optical chassis shell (exact 1.48:1 ratio matching monumental desktop frame)
    const frameW = 5.328;
    const frameH = 3.6;
    const depth = 0.28; // ~14mm crisp machined edge profile visible at 90°!
    const outerShape = createRoundedRectShape(frameW, frameH, 0.34);
    const bodyGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.042,
      bevelSegments: 4,
      curveSegments: 20
    });
    bodyGeo.center();
    const chassis = new THREE.Mesh(bodyGeo, chassisMat);
    chassis.name = 'monolithChassis';
    group.add(chassis);

    // Subtle fluted perimeter collar groove visible during the 90° flip
    const grooveShape = createRoundedRectShape(frameW + 0.025, frameH + 0.025, 0.35);
    const grooveHole = createRoundedRectShape(frameW - 0.16, frameH - 0.16, 0.26);
    grooveShape.holes.push(grooveHole);
    const grooveGeo = new THREE.ExtrudeGeometry(grooveShape, {
      depth: 0.08,
      bevelEnabled: false,
      curveSegments: 16
    });
    grooveGeo.center();
    const grooveMesh = new THREE.Mesh(grooveGeo, trimBrassMat);
    group.add(grooveMesh);

    // Subtle chamfered sapphire edge accent strips inset behind rounded HTML bezel
    const stripGeo = new THREE.BoxGeometry(frameW * 0.64, 0.022, depth + 0.06);
    const topStrip = new THREE.Mesh(stripGeo, trimBrassMat);
    topStrip.position.set(0, frameH / 2 - 0.015, 0);
    group.add(topStrip);

    const botStrip = new THREE.Mesh(stripGeo, trimBrassMat);
    botStrip.position.set(0, -(frameH / 2 - 0.015), 0);
    group.add(botStrip);

    // 2. Cantilevered Atmos-inspired brass L-stand behind the monolith (desktop visual anchor)
    const lStand = new THREE.Group();
    const armGeo = new THREE.BoxGeometry(0.14, 0.14, 0.9);
    const arm = new THREE.Mesh(armGeo, standMat);
    arm.position.set(1.25, -frameH * 0.5 - 0.24, -0.52);
    lStand.add(arm);

    const footGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.08, 28);
    const foot = new THREE.Mesh(footGeo, standMat);
    foot.position.set(1.25, -frameH * 0.5 - 0.32, -0.92);
    lStand.add(foot);
    lStand.visible = false; // Kept subtle behind the frame in portrait
    scene.add(lStand);
    this.lStandGroup = lStand;

    // 3. Fluted Reverso winding crown protruding cleanly from the chassis right edge
    const crownGroup = new THREE.Group();
    const stemGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.18, 20);
    stemGeo.rotateZ(Math.PI / 2);
    const stem = new THREE.Mesh(stemGeo, trimBrassMat);
    crownGroup.add(stem);

    const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.18, 32);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheel = new THREE.Mesh(wheelGeo, trimBrassMat);
    wheel.position.set(0.14, 0, 0);
    crownGroup.add(wheel);

    // Ruby security ring revealed when crown pulls out
    const ringGeo = new THREE.TorusGeometry(0.095, 0.022, 10, 24);
    ringGeo.rotateY(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, rubyMat);
    ring.position.set(0.03, 0, 0);
    crownGroup.add(ring);

    // Hide duplicate WebGL crown (the tactile interactive HTML/CSS crown is the sole physical crown!)
    crownGroup.visible = false;
    crownGroup.position.set(frameW / 2 + 0.06, 0, 0);
    group.add(crownGroup);
    this.crownGroup = crownGroup;

    // 4. Cal. 1440 Backplate Exhibition Horology Movement (faces -Z -> visible when flipped 180°!)
    const movement = new THREE.Group();
    movement.position.set(0, 0, -(depth / 2 + 0.048));
    movement.rotation.y = Math.PI; // Faces viewer at flipAngle = PI
    group.add(movement);

    // Recessed matte dark movement mainplate behind gears
    const plateGeo = new THREE.PlaneGeometry(frameW * 0.86, frameH * 0.44);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      metalness: 0.72,
      roughness: 0.48
    });
    const mainplate = new THREE.Mesh(plateGeo, plateMat);
    mainplate.position.set(0, frameH * 0.2, 0.004);
    movement.add(mainplate);

    // Côtes de Genève side bridge plates
    const bridgeLeftGeo = new THREE.BoxGeometry(1.45, 1.38, 0.035);
    const bridgeLeft = new THREE.Mesh(bridgeLeftGeo, bridgeMat);
    bridgeLeft.position.set(-1.38, frameH * 0.2, 0.045);
    movement.add(bridgeLeft);

    const bridgeRight = new THREE.Mesh(bridgeLeftGeo, bridgeMat);
    bridgeRight.position.set(1.38, frameH * 0.2, 0.045);
    movement.add(bridgeRight);

    // Interlocking involute gears
    const gearSpecs = [
      { teeth: 28, out: 0.74, root: 0.64, thick: 0.042, hole: 0.09, spokes: 6, x: -0.92, y: 0.76, z: 0.025, speed: 0.16, mat: trimBrassMat },
      { teeth: 18, out: 0.49, root: 0.41, thick: 0.042, hole: 0.07, spokes: 5, x: 0.14, y: 0.94, z: 0.032, speed: -0.25, mat: chassisMat },
      { teeth: 24, out: 0.62, root: 0.53, thick: 0.042, hole: 0.08, spokes: 5, x: 1.04, y: 0.68, z: 0.028, speed: 0.19, mat: trimBrassMat },
      { teeth: 15, out: 0.36, root: 0.29, thick: 0.038, hole: 0.055, spokes: 0, x: -0.18, y: 0.36, z: 0.038, speed: -0.38, mat: bluedSteelMat }
    ];

    for (const g of gearSpecs) {
      const geo = createInvoluteGearGeometry(g.teeth, g.out, g.root, g.thick, g.hole, g.spokes);
      const mesh = new THREE.Mesh(geo, g.mat);
      mesh.position.set(g.x, g.y, g.z);
      movement.add(mesh);
      this.gears.push({ mesh, speed: g.speed });

      // Ruby jewel bearing at every gear pivot
      const jewel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.058, 18), rubyMat);
      jewel.rotation.x = Math.PI / 2;
      jewel.position.set(g.x, g.y, g.z + 0.022);
      movement.add(jewel);
    }

    // Tempered blued-steel bridge screws
    const screwGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.028, 16);
    screwGeo.rotateX(Math.PI / 2);
    const screwCoords = [
      [-1.88, 1.18], [-0.95, 1.18], [-1.88, 0.22],
      [1.88, 1.18], [0.95, 1.18], [1.88, 0.22]
    ];
    for (const [sx, sy] of screwCoords) {
      const s = new THREE.Mesh(screwGeo, bluedSteelMat);
      s.position.set(sx, sy, 0.068);
      movement.add(s);
    }

    // 2.5 Hz oscillating Balance Wheel + spiral Hairspring
    const balance = new THREE.Group();
    balance.position.set(0.0, 0.72, 0.065);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 12, 42), trimBrassMat);
    balance.add(rim);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.046, 0.024), trimBrassMat);
    balance.add(crossbar);
    const hairspring = new THREE.Mesh(createSpiralHairspring(4.2, 0.075, 0.36), bluedSteelMat);
    hairspring.position.z = 0.015;
    balance.add(hairspring);
    const centerRuby = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 20), rubyMat);
    centerRuby.rotation.x = Math.PI / 2;
    balance.add(centerRuby);

    movement.add(balance);
    this.balanceWheel = balance;
  }

  private buildCausticBeam(scene: THREE.Scene): void {
    const geo = new THREE.PlaneGeometry(18, 10);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xfff4dc) },
        uIntensity: { value: 0.14 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float diag = vUv.x * 0.72 + vUv.y * 0.68;
          float wave1 = sin(diag * 7.5 - uTime * 0.25) * 0.5 + 0.5;
          float wave2 = sin(diag * 13.0 + vUv.y * 4.0 + uTime * 0.18) * 0.5 + 0.5;
          float band = smoothstep(0.22, 0.56, diag) * (1.0 - smoothstep(0.68, 1.0, diag));
          float alpha = band * (wave1 * 0.65 + wave2 * 0.35) * uIntensity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-1.5, 1.4, -3.5);
    mesh.rotation.z = -0.18;
    scene.add(mesh);
    this.causticMesh = mesh;
  }

  private buildDustParticles(scene: THREE.Scene): void {
    const count = 42;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = -2.2 + Math.random() * 5.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff6e0,
      size: 0.055,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    this.particles = points;
  }

  public isWebGLReady(): boolean {
    return this.ready;
  }

  public setDayPhase(phase: DayPhase): void {
    this.dayPhase = phase;
  }

  public setMinutesOfDay(mins: number): void {
    this.minutesOfDay = ((mins % 1440) + 1440) % 1440;
  }

  public setThemeTarget(dark01: number): void {
    this.themeTarget = Math.max(0, Math.min(1, dark01));
    if (this.reducedMotion) {
      this.themeCurrent = this.themeTarget;
    }
  }

  public setFlipAngle(rad: number): void {
    this.flipAngleRad = rad;
  }

  public setLift(z: number): void {
    this.liftZ = z;
  }

  public setTilt(rx: number, ry: number): void {
    this.tiltX = rx;
    this.tiltY = ry;
  }

  public setCrownPull(_amount01: number): void {
    // Tactile crown pull is driven by the sole interactive brass crown DOM/CSS control.
  }

  public pulseHourChime(): void {
    this.hourChimePulse = 1.0;
  }

  public syncLayout(width: number, height: number, cardPxW: number, cardPxH: number, isPortrait: boolean, perspPxOverride?: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.cardPxW = Math.max(1, cardPxW);
    this.cardPxH = Math.max(1, cardPxH);
    this.isPortrait = isPortrait;
    this.perspPx = perspPxOverride ?? Math.max(1150, this.cardPxW * 2.15);
    this.fovDeg = THREE.MathUtils.radToDeg(2 * Math.atan((this.height / 2) / this.perspPx));

    if (!this.renderer || !this.camera || !this.monolithGroup) return;

    this.renderer.setSize(this.width, this.height, false);
    this.camera.fov = this.fovDeg;
    this.camera.aspect = this.width / this.height;

    const camZ = 10.5;
    this.camera.position.set(0, 0, camZ);
    this.camera.updateProjectionMatrix();

    const visibleHeightWorld = 2 * camZ * Math.tan(THREE.MathUtils.degToRad(this.fovDeg) / 2);
    const pxToWorld = visibleHeightWorld / this.height;

    const targetW = this.cardPxW * pxToWorld;
    const targetH = this.cardPxH * pxToWorld;

    this.monolithGroup.scale.set((targetW / 5.328) * 0.985, (targetH / 3.6) * 0.985, 1.0);
    if (this.crownGroup) {
      this.crownGroup.visible = false;
    }
    if (this.lStandGroup) {
      this.lStandGroup.visible = false;
    }
  }

  public render(nowMs: number, dtSec: number): void {
    if (!this.ready || !this.renderer || !this.scene || !this.camera || !this.monolithGroup) return;

    const t = (nowMs - this.clockStartMs) * 0.001;
    const lerpRate = 1 - Math.exp(-dtSec * 4.2);
    this.themeCurrent += (this.themeTarget - this.themeCurrent) * lerpRate;
    const d = this.themeCurrent;

    if (this.hourChimePulse > 0) {
      this.hourChimePulse = Math.max(0, this.hourChimePulse - dtSec * 0.72);
    }

    // Transform physical lighting & alloy colors smoothly between Daylight Edition & Night Bench Edition
    const dayKeyColor =
      this.dayPhase === 'golden'
        ? 0xffd79e
        : this.dayPhase === 'dawn'
          ? 0xffe4d6
          : this.dayPhase === 'night'
            ? 0xffe6ba
            : 0xfffaf0;
    const keyCol = new THREE.Color(dayKeyColor).lerp(new THREE.Color(0x9cb4d6), d);
    if (this.keyLight) {
      this.keyLight.color.copy(keyCol);
      this.keyLight.intensity = THREE.MathUtils.lerp(1.9, 0.25, d) + this.hourChimePulse * 0.35;
      // Continuous HH:MM solar azimuth (dawn east -> noon overhead -> golden west)
      const dayFrac = Math.max(0, Math.min(1, (this.minutesOfDay - 300) / 900));
      const sunX = -6.0 + dayFrac * 12.0;
      const sunY = 2.6 + Math.sin(dayFrac * Math.PI) * 4.2;
      this.keyLight.position.x = THREE.MathUtils.lerp(sunX, 1.0, d);
      this.keyLight.position.y = THREE.MathUtils.lerp(sunY, -1.2, d);
    }

    if (this.hemiLight) {
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.32, d);
      this.hemiLight.color.copy(new THREE.Color(0xfefbf3).lerp(new THREE.Color(0x2d323b), d));
    }

    if (this.fillLight) {
      this.fillLight.intensity = THREE.MathUtils.lerp(0.75, 0.22, d);
    }

    if (this.rimLight) {
      this.rimLight.color.copy(new THREE.Color(0xffe9be).lerp(new THREE.Color(0xe6b467), d));
      this.rimLight.intensity = THREE.MathUtils.lerp(0.85, 1.4, d);
    }

    if (this.lampLight) {
      this.lampLight.intensity = THREE.MathUtils.lerp(0.0, 22.0, d) + this.hourChimePulse * 5.0;
    }

    // Alloy shift: satin champagne brass (day) ↔ darkened gunmetal-titanium & aged bronze (night)
    if (this.chassisMat) {
      this.chassisMat.color.copy(new THREE.Color(0xc8aa6d).lerp(new THREE.Color(0x3a3b3f), d));
      this.chassisMat.roughness = THREE.MathUtils.lerp(0.27, 0.33, d);
    }
    if (this.trimBrassMat) {
      this.trimBrassMat.color.copy(new THREE.Color(0xdcb96b).lerp(new THREE.Color(0xa6834e), d));
    }
    if (this.bridgeMat) {
      this.bridgeMat.color.copy(new THREE.Color(0xd6ba7c).lerp(new THREE.Color(0x7c6848), d));
    }
    if (this.standMat) {
      this.standMat.color.copy(new THREE.Color(0xb6985e).lerp(new THREE.Color(0x4b4740), d));
    }
    if (this.rubyMat) {
      this.rubyMat.emissiveIntensity = THREE.MathUtils.lerp(0.28, 0.85, d);
    }

    // Update monolith 3D orientation (synchronized with DOM card telephoto pullback)
    const sinHalf = Math.abs(Math.sin(this.flipAngleRad));
    const nearPlaneCompensation = (this.isPortrait ? -0.25 : -0.24) * sinHalf * 5.328;
    this.monolithGroup.rotation.set(this.tiltX, this.flipAngleRad + this.tiltY, 0);
    this.monolithGroup.position.set(0, 0, this.liftZ * 0.012 + nearPlaneCompensation);

    if (this.crownGroup) {
      this.crownGroup.visible = false;
    }

    // Drive Cal. 1440 horology movement continuously
    const motionMul = this.reducedMotion ? 0 : 1;
    for (const g of this.gears) {
      g.mesh.rotation.z = t * g.speed * motionMul;
    }
    if (this.balanceWheel) {
      // 2.5 Hz (18,000 vph pocket chronometer rhythm)
      this.balanceWheel.rotation.z = Math.sin(t * Math.PI * 5) * 1.15 * motionMul;
    }

    // Animate subtle caustic beam & dust motes
    if (this.causticMesh) {
      const mat = this.causticMesh.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = t * motionMul;
      mat.uniforms.uColor.value.copy(
        new THREE.Color(this.dayPhase === 'golden' ? 0xffe0a8 : 0xfff7e4).lerp(new THREE.Color(0xe6ba6e), d)
      );
      mat.uniforms.uIntensity.value =
        THREE.MathUtils.lerp(0.14, 0.06, d) + this.hourChimePulse * 0.09;
    }

    if (this.particles && motionMul > 0) {
      this.particles.rotation.y = Math.sin(t * 0.04) * 0.08;
      this.particles.position.y = Math.sin(t * 0.12) * 0.16;
      const pMat = this.particles.material as THREE.PointsMaterial;
      pMat.color.copy(new THREE.Color(0xfff6e0).lerp(new THREE.Color(0xe8bd74), d));
      pMat.opacity = THREE.MathUtils.lerp(0.32, 0.18, d);
    }

    this.renderer.render(this.scene, this.camera);
  }

  public getPerspectivePx(): number {
    return this.perspPx;
  }

  public dispose(): void {
    this.pmrem?.dispose();
    this.renderer?.dispose();
    this.ready = false;
  }
}
