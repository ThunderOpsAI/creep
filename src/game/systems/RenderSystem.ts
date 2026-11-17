/**
 * RenderSystem.ts
 * Manages Three.js WebGLRenderer, PerspectiveCamera, quality presets, and resize handling.
 */
import * as THREE from 'three';

export type QualityPreset = 'low' | 'medium' | 'high';

export class RenderSystem {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly camera: THREE.PerspectiveCamera;
  private quality: QualityPreset = 'high';
  private ownsCanvas: boolean;

  constructor(container: HTMLElement, fov = 75, existingCanvas?: HTMLCanvasElement) {
    this.ownsCanvas = !existingCanvas;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 150);
    this.renderer = new THREE.WebGLRenderer({
      canvas: existingCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    if (!existingCanvas) {
      container.appendChild(this.renderer.domElement);
    }
  }

  public setQuality(preset: QualityPreset): void {
    this.quality = preset;
    if (preset === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (preset === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
    }
  }

  public getQuality(): QualityPreset {
    return this.quality;
  }

  public setFov(fov: number): void {
    this.camera.fov = THREE.MathUtils.clamp(fov, 55, 110);
    this.camera.updateProjectionMatrix();
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public render(scene: THREE.Scene): void {
    this.renderer.render(scene, this.camera);
  }

  public dispose(): void {
    this.renderer.dispose();
    if (this.ownsCanvas && this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
