/**
 * FirstPersonViewmodel.ts
 * Upgrades #11, #14, #20:
 * - First-person held hand/tool rig attached to camera (Flashlight, Zippo, Polaroid Camera, Bottle, Bandage)
 * - Volumetric additive flashlight cone + drifting beam dust motes
 * - Cold breath condensation particles in chilly subterranean zones (B1, Act II)
 * - Smooth damped inertia sway, sprint bob, and flash/throw recoil
 */
import * as THREE from 'three';
import type { QuickToolSlot } from './GameState';

export class FirstPersonViewmodel {
  public readonly root: THREE.Group;
  private readonly flashlightGroup: THREE.Group;
  private readonly zippoGroup: THREE.Group;
  private readonly cameraGroup: THREE.Group;
  private readonly bottleGroup: THREE.Group;
  private readonly medicalGroup: THREE.Group;

  private readonly volumetricCone: THREE.Mesh;
  private readonly volumetricMat: THREE.MeshBasicMaterial;
  private readonly dustPoints: THREE.Points;
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly zippoFlame: THREE.Mesh;
  private readonly breathPoints: THREE.Points;
  private readonly breathMat: THREE.PointsMaterial;
  private readonly breathPositions: Float32Array;
  private readonly breathAges: Float32Array;

  private swayX = 0;
  private swayY = 0;
  private bobPhase = 0;
  private recoilZ = 0;
  private activeSlot: QuickToolSlot = 1;
  private breathTimer = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.root = new THREE.Group();
    this.root.name = 'FirstPersonViewmodel';
    camera.add(this.root);

    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x222428, metalness: 0.8, roughness: 0.35 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb88b4a, metalness: 0.85, roughness: 0.25 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x151517, metalness: 0.15, roughness: 0.92 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2a211b, metalness: 0.05, roughness: 0.88 });

    // --- Slot 1: 1970s Heavy D-Cell Flashlight + Volumetric Beam Cone (#11, #14) ---
    this.flashlightGroup = new THREE.Group();
    this.flashlightGroup.position.set(0.32, -0.26, -0.48);

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.28, 12), darkSteel);
    tube.rotation.x = Math.PI / 2;
    this.flashlightGroup.add(tube);

    const gripRing = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.12, 12), gripMat);
    gripRing.rotation.x = Math.PI / 2;
    gripRing.position.z = 0.03;
    this.flashlightGroup.add(gripRing);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.034, 0.06, 14), brassMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.z = -0.15;
    this.flashlightGroup.add(bezel);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.042, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
    );
    lens.position.z = -0.181;
    lens.rotation.y = Math.PI;
    this.flashlightGroup.add(lens);

    const handSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.22, 8), gloveMat);
    handSleeve.rotation.x = Math.PI / 2.2;
    handSleeve.position.set(0.03, -0.05, 0.14);
    this.flashlightGroup.add(handSleeve);

    // Volumetric cone (#11)
    const coneGeo = new THREE.ConeGeometry(1.45, 7.5, 18, 1, true);
    coneGeo.translate(0, -3.75, 0);
    coneGeo.rotateX(Math.PI / 2);
    this.volumetricMat = new THREE.MeshBasicMaterial({
      color: 0xffdeb0,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.volumetricCone = new THREE.Mesh(coneGeo, this.volumetricMat);
    this.volumetricCone.position.set(0, 0, -0.19);
    this.volumetricCone.visible = false;
    this.flashlightGroup.add(this.volumetricCone);

    // Floating dust motes inside flashlight beam (#11)
    const dustCount = 42;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const z = -(0.6 + Math.random() * 6.0);
      const spread = 0.18 + Math.abs(z) * 0.16;
      dustPos[i * 3] = (Math.random() - 0.5) * spread;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * spread;
      dustPos[i * 3 + 2] = z;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xffebd2,
      size: 0.032,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, dustMat);
    this.dustPoints.visible = false;
    this.flashlightGroup.add(this.dustPoints);

    this.root.add(this.flashlightGroup);

    // --- Slot 2: Hinged Brass Zippo Lighter (#14) ---
    this.zippoGroup = new THREE.Group();
    this.zippoGroup.position.set(-0.28, -0.26, -0.44);

    const zippoCase = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.078, 0.022), brassMat);
    this.zippoGroup.add(zippoCase);

    const zippoLid = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.022), brassMat);
    zippoLid.position.set(-0.038, 0.048, 0);
    zippoLid.rotation.z = 1.2;
    this.zippoGroup.add(zippoLid);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.018), darkSteel);
    chimney.position.set(0.004, 0.048, 0);
    this.zippoGroup.add(chimney);

    this.zippoFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.012, 0.045, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffaa33,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.zippoFlame.position.set(0.004, 0.082, 0);
    this.zippoGroup.add(this.zippoFlame);
    this.zippoGroup.visible = false;
    this.root.add(this.zippoGroup);

    // --- Slot 3: 1970s Polaroid Instant Camera (#14) ---
    this.cameraGroup = new THREE.Group();
    this.cameraGroup.position.set(0.28, -0.25, -0.46);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.09), gripMat);
    this.cameraGroup.add(camBody);
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.04, 12), darkSteel);
    camLens.rotation.x = Math.PI / 2;
    camLens.position.z = -0.055;
    this.cameraGroup.add(camLens);
    const flashBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.028, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe8e4dc, emissive: 0x332a18, roughness: 0.25 })
    );
    flashBar.position.set(0, 0.064, -0.02);
    this.cameraGroup.add(flashBar);
    this.cameraGroup.visible = false;
    this.root.add(this.cameraGroup);

    // --- Slot 4: Green Glass Bottle (#14) ---
    this.bottleGroup = new THREE.Group();
    this.bottleGroup.position.set(0.3, -0.26, -0.46);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2d5a36,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    const bottleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.14, 10), glassMat);
    this.bottleGroup.add(bottleBase);
    const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.09, 10), glassMat);
    bottleNeck.position.y = 0.1;
    this.bottleGroup.add(bottleNeck);
    this.bottleGroup.rotation.z = 0.18;
    this.bottleGroup.visible = false;
    this.root.add(this.bottleGroup);

    // --- Slot 5: Medical Roll & Laudanum Apothecary Vial (#14) ---
    this.medicalGroup = new THREE.Group();
    this.medicalGroup.position.set(0.28, -0.28, -0.44);
    const bandage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.075, 12),
      new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.92 })
    );
    bandage.rotation.z = Math.PI / 2;
    this.medicalGroup.add(bandage);
    const vial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.07, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b2814, roughness: 0.25, metalness: 0.1 })
    );
    vial.position.set(-0.055, 0.02, -0.02);
    this.medicalGroup.add(vial);
    this.medicalGroup.visible = false;
    this.root.add(this.medicalGroup);

    // --- Cold Breath Condensation Particles (#20) ---
    const breathCount = 16;
    this.breathPositions = new Float32Array(breathCount * 3);
    this.breathAges = new Float32Array(breathCount);
    for (let i = 0; i < breathCount; i++) {
      this.breathAges[i] = Math.random() * 2.4;
      this.breathPositions[i * 3 + 2] = -99;
    }
    const breathGeo = new THREE.BufferGeometry();
    breathGeo.setAttribute('position', new THREE.BufferAttribute(this.breathPositions, 3));
    this.breathMat = new THREE.PointsMaterial({
      color: 0xcbd8e6,
      size: 0.085,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    this.breathPoints = new THREE.Points(breathGeo, this.breathMat);
    this.root.add(this.breathPoints);
  }

  public triggerRecoil(amount = 0.12): void {
    this.recoilZ = Math.min(0.24, this.recoilZ + amount);
  }

  public setActiveSlot(slot: QuickToolSlot): void {
    this.activeSlot = slot;
  }

  public update(params: {
    dt: number;
    time: number;
    lookDeltaX: number;
    lookDeltaY: number;
    isMoving: boolean;
    isSprinting: boolean;
    isCrouching: boolean;
    isHiding: boolean;
    isFlashlightOn: boolean;
    isZippoOn: boolean;
    isBlueLantern: boolean;
    batteryRatio: number;
    isColdZone: boolean;
    isHoldingBreath: boolean;
    qualityLow: boolean;
  }): void {
    const {
      dt,
      time,
      lookDeltaX,
      lookDeltaY,
      isMoving,
      isSprinting,
      isCrouching,
      isHiding,
      isFlashlightOn,
      isZippoOn,
      isBlueLantern,
      batteryRatio,
      isColdZone,
      isHoldingBreath,
      qualityLow,
    } = params;

    // Damped inertia sway
    const targetSwayX = THREE.MathUtils.clamp(-lookDeltaX * 1.4, -0.055, 0.055);
    const targetSwayY = THREE.MathUtils.clamp(-lookDeltaY * 1.4, -0.045, 0.045);
    this.swayX = THREE.MathUtils.damp(this.swayX, targetSwayX, 10, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, targetSwayY, 10, dt);
    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 11, dt);

    if (isMoving && !isHiding) {
      const rate = isSprinting ? 12.5 : isCrouching ? 5.2 : 8.2;
      this.bobPhase += dt * rate;
    } else {
      this.bobPhase += dt * 1.4;
    }

    const bobAmp = isMoving && !isHiding ? (isSprinting ? 0.022 : 0.011) : 0.003;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = Math.sin(this.bobPhase) * bobAmp;

    this.root.position.set(this.swayX + bobX, this.swayY + bobY, this.recoilZ);

    // Visibility of equipped tools
    this.flashlightGroup.visible = !isHiding && (this.activeSlot === 1 || isFlashlightOn);
    this.zippoGroup.visible = !isHiding && (this.activeSlot === 2 || isZippoOn);
    this.cameraGroup.visible = !isHiding && this.activeSlot === 3;
    this.bottleGroup.visible = !isHiding && this.activeSlot === 4;
    this.medicalGroup.visible = !isHiding && this.activeSlot === 5;

    // Volumetric cone + dust motes
    const showVolumetric = isFlashlightOn && !isHiding && !qualityLow && batteryRatio > 0.01;
    this.volumetricCone.visible = showVolumetric;
    this.dustPoints.visible = showVolumetric;
    if (showVolumetric) {
      this.volumetricMat.color.setHex(isBlueLantern ? 0x8fd8ff : 0xffdeb0);
      this.volumetricMat.opacity = (0.028 + 0.032 * batteryRatio) * (0.94 + Math.sin(time * 9) * 0.06);

      const posAttr = this.dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * 0.09;
        let x = posAttr.getX(i) + Math.sin(time + i) * dt * 0.04;
        if (y > 0.9) y = -0.9;
        if (x > 0.9) x = -0.9;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    }

    // Animated Zippo flame
    if (this.zippoGroup.visible) {
      this.zippoFlame.visible = isZippoOn;
      if (isZippoOn) {
        const flicker = 0.85 + Math.sin(time * 24) * 0.14 + Math.cos(time * 37) * 0.08;
        this.zippoFlame.scale.set(1, flicker, 1);
        this.zippoFlame.rotation.z = Math.sin(time * 15) * 0.12 - this.swayX * 4;
      }
    }

    // Cold breath condensation in B1/Act II (#20)
    this.breathPoints.visible = isColdZone && !qualityLow;
    if (this.breathPoints.visible) {
      this.breathTimer += dt;
      const emit = !isHoldingBreath && this.breathTimer > 2.6;
      if (emit) this.breathTimer = 0;

      const attr = this.breathPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.breathAges.length; i++) {
        this.breathAges[i] += dt;
        if (emit && i % 2 === 0 && this.breathAges[i] > 1.8) {
          this.breathAges[i] = 0;
          this.breathPositions[i * 3] = (Math.random() - 0.5) * 0.08;
          this.breathPositions[i * 3 + 1] = -0.14 + (Math.random() - 0.5) * 0.04;
          this.breathPositions[i * 3 + 2] = -0.25;
        }
        if (this.breathAges[i] < 1.5) {
          this.breathPositions[i * 3] += (Math.random() - 0.5) * dt * 0.04;
          this.breathPositions[i * 3 + 1] += dt * 0.06;
          this.breathPositions[i * 3 + 2] -= dt * 0.38;
        } else {
          this.breathPositions[i * 3 + 2] = -99;
        }
      }
      attr.needsUpdate = true;
      this.breathMat.opacity = isHoldingBreath ? 0.04 : 0.18;
    }
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.root.parent?.remove(this.root);
  }
}
