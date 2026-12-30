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
 * Generates a rounded rectangle chassis shape for the machined optical frame.
 */
export class HorologyScene {
  private ready = false;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;

  private monolithGroup: THREE.Group | null = null;
  private crownGroup: THREE.Group | null = null;
  private lStandGroup: THREE.Group | null = null;

  private keyLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private lampLight: THREE.PointLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private causticMesh: THREE.Mesh | null = null;
  private particles: THREE.Points | null = null;

  private chassisMat: THREE.MeshStandardMaterial | null = null;
  private trimBrassMat: THREE.MeshStandardMaterial | null = null;
  private rubyMat: THREE.MeshPhysicalMaterial | null = null;
  private standMat: THREE.MeshStandardMaterial | null = null;

  private dirty = true;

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
      this.dirty = true;
    } catch (err) {
      console.warn('Three.js WebGL unavailable, using CSS 3D + SVG horology fallback:', err);
      this.ready = false;
    }
  }

  private buildMonolith(scene: THREE.Scene): void {
    const group = new THREE.Group();
    scene.add(group);
    this.monolithGroup = group;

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
    if (this.dayPhase === phase) return;
    this.dayPhase = phase;
    this.dirty = true;
  }

  public setMinutesOfDay(mins: number): void {
    const next = ((mins % 1440) + 1440) % 1440;
    if (this.minutesOfDay === next) return;
    this.minutesOfDay = next;
    this.dirty = true;
  }

  public setThemeTarget(dark01: number): void {
    const clamped = Math.max(0, Math.min(1, dark01));
    if (this.themeTarget === clamped && this.themeCurrent === clamped) return;
    this.themeTarget = clamped;
    if (this.reducedMotion) {
      this.themeCurrent = this.themeTarget;
    }
    this.dirty = true;
  }

  public setFlipAngle(rad: number): void {
    if (this.flipAngleRad === rad) return;
    this.flipAngleRad = rad;
    this.dirty = true;
  }

  public setLift(z: number): void {
    if (this.liftZ === z) return;
    this.liftZ = z;
    this.dirty = true;
  }

  public setTilt(rx: number, ry: number): void {
    if (this.tiltX === rx && this.tiltY === ry) return;
    this.tiltX = rx;
    this.tiltY = ry;
    this.dirty = true;
  }

  public setCrownPull(_amount01: number): void {
    // Tactile crown pull is driven by the sole interactive brass crown DOM/CSS control.
  }

  public pulseHourChime(): void {
    this.hourChimePulse = 1.0;
    this.dirty = true;
  }

  public needsRender(): boolean {
    return (
      this.dirty ||
      Math.abs(this.themeTarget - this.themeCurrent) > 0.002 ||
      this.hourChimePulse > 0
    );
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
    this.dirty = true;
  }

  public render(nowMs: number, dtSec: number): void {
    if (!this.ready || !this.renderer || !this.scene || !this.camera || !this.monolithGroup) return;

    const t = (nowMs - this.clockStartMs) * 0.001;
    const lerpRate = 1 - Math.exp(-dtSec * 4.2);
    this.themeCurrent += (this.themeTarget - this.themeCurrent) * lerpRate;
    if (Math.abs(this.themeTarget - this.themeCurrent) <= 0.002) {
      this.themeCurrent = this.themeTarget;
    }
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

    // Animate subtle caustic beam & dust motes only during active renders (flip / chime / theme)
    const motionMul = this.reducedMotion ? 0 : 1;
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
    this.dirty = false;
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
