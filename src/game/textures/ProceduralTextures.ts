import * as THREE from 'three';

/**
 * Procedural Canvas Textures for CRAWLSPACE
 * Zero external file dependencies - 100% generated in HTML5 Canvas
 */
export class ProceduralTextures {
  private static cache: Map<string, THREE.CanvasTexture> = new Map();

  public static getWoodPlanks(): THREE.CanvasTexture {
    if (this.cache.has('wood')) return this.cache.get('wood')!;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Base dark wood grain
    ctx.fillStyle = '#3a2718';
    ctx.fillRect(0, 0, 512, 512);

    // Plank seams
    const plankHeight = 64;
    for (let y = 0; y < 512; y += plankHeight) {
      // Varying plank tints
      const shade = Math.floor(Math.random() * 20 - 10);
      ctx.fillStyle = `rgba(${58 + shade}, ${39 + shade}, ${24 + shade}, 0.9)`;
      ctx.fillRect(0, y, 512, plankHeight - 2);

      // Dark joint line
      ctx.fillStyle = '#18100a';
      ctx.fillRect(0, y + plankHeight - 3, 512, 3);

      // Wood fiber streaks
      for (let s = 0; s < 45; s++) {
        ctx.fillStyle = `rgba(${30 + Math.random() * 20}, ${20 + Math.random() * 15}, ${10 + Math.random() * 10}, 0.25)`;
        const streakX = Math.random() * 512;
        const streakW = 40 + Math.random() * 90;
        ctx.fillRect(streakX, y + Math.random() * plankHeight, streakW, 1.5);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set('wood', tex);
    return tex;
  }

  public static getDecayingWallpaper(): THREE.CanvasTexture {
    if (this.cache.has('wallpaper')) return this.cache.get('wallpaper')!;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Aged yellowed 1970s plaster
    ctx.fillStyle = '#4a4435';
    ctx.fillRect(0, 0, 512, 512);

    // Peeling damask pattern
    ctx.strokeStyle = 'rgba(65, 55, 38, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 30; y < 512; y += 60) {
      for (let x = 30; x < 512; x += 60) {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Mold & moisture water stains
    for (let i = 0; i < 18; i++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 512;
      const rad = 25 + Math.random() * 55;
      const grad = ctx.createRadialGradient(rx, ry, 5, rx, ry, rad);
      grad.addColorStop(0, 'rgba(22, 26, 18, 0.7)');
      grad.addColorStop(1, 'rgba(22, 26, 18, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set('wallpaper', tex);
    return tex;
  }

  public static getGothicCobblestone(): THREE.CanvasTexture {
    if (this.cache.has('stone')) return this.cache.get('stone')!;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Dark damp stone
    ctx.fillStyle = '#222329';
    ctx.fillRect(0, 0, 512, 512);

    // Stone blocks with mortar joints
    const rowH = 40;
    const colW = 75;
    for (let r = 0; r < 512; r += rowH) {
      const offset = (Math.floor(r / rowH) % 2) * (colW / 2);
      for (let c = -colW; c < 512; c += colW) {
        const val = Math.floor(Math.random() * 25);
        ctx.fillStyle = `rgb(${30 + val}, ${32 + val}, ${38 + val})`;
        ctx.fillRect(c + offset + 2, r + 2, colW - 4, rowH - 4);

        // Mortar joint
        ctx.strokeStyle = '#121216';
        ctx.lineWidth = 3;
        ctx.strokeRect(c + offset + 2, r + 2, colW - 4, rowH - 4);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set('stone', tex);
    return tex;
  }

  public static getRustedMetal(): THREE.CanvasTexture {
    if (this.cache.has('metal')) return this.cache.get('metal')!;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#3f4247';
    ctx.fillRect(0, 0, 256, 256);

    // Rust oxidation patches
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(${110 + Math.random() * 40}, ${50 + Math.random() * 20}, ${25 + Math.random() * 15}, 0.45)`;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 25, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set('metal', tex);
    return tex;
  }

  public static getShatteredGlass(): THREE.CanvasTexture {
    if (this.cache.has('glass')) return this.cache.get('glass')!;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(20, 24, 28, 0.4)';
    ctx.fillRect(0, 0, 256, 256);

    // Angular shards
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 35; i++) {
      const x1 = Math.random() * 256;
      const y1 = Math.random() * 256;
      const x2 = x1 + (Math.random() - 0.5) * 60;
      const y2 = y1 + (Math.random() - 0.5) * 60;
      const x3 = x1 + (Math.random() - 0.5) * 60;
      const y3 = y1 + (Math.random() - 0.5) * 60;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fillStyle = 'rgba(180, 210, 230, 0.25)';
      ctx.fill();
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set('glass', tex);
    return tex;
  }

  public static getCRTStatic(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Black & white static noise
    const imgData = ctx.createImageData(256, 256);
    for (let i = 0; i < imgData.data.length; i += 4) {
      const v = Math.random() > 0.5 ? 240 : 20;
      imgData.data[i] = v;
      imgData.data[i + 1] = v;
      imgData.data[i + 2] = v;
      imgData.data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    // Horizontal scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    for (let y = 0; y < 256; y += 4) {
      ctx.fillRect(0, y, 256, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static getPersianRunner(): THREE.CanvasTexture {
    if (this.cache.has('runner')) return this.cache.get('runner')!;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Deep crimson background
    ctx.fillStyle = '#4a0e12';
    ctx.fillRect(0, 0, 256, 512);

    // Ornate gold border
    ctx.strokeStyle = '#b08a32';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 492);

    ctx.strokeStyle = '#6b181e';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 216, 472);

    // Diamond medallions
    for (let y = 60; y < 512; y += 120) {
      ctx.fillStyle = '#b08a32';
      ctx.beginPath();
      ctx.moveTo(128, y - 40);
      ctx.lineTo(190, y);
      ctx.lineTo(128, y + 40);
      ctx.lineTo(66, y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#22080a';
      ctx.beginPath();
      ctx.arc(128, y, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set('runner', tex);
    return tex;
  }

  public static getNotePaper(text: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Yellowed parchment
    ctx.fillStyle = '#dfd6b8';
    ctx.fillRect(0, 0, 512, 512);

    // Dark burnt edges
    ctx.strokeStyle = '#6e5a3c';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 512, 512);

    // Handwritten text
    ctx.fillStyle = '#2a2018';
    ctx.font = 'bold 22px serif';
    ctx.fillText('ENTRY 1974', 40, 60);

    ctx.font = '19px monospace';
    const words = text.split(' ');
    let line = '';
    let y = 110;
    for (const w of words) {
      if (ctx.measureText(line + w).width > 420) {
        ctx.fillText(line, 40, y);
        line = w + ' ';
        y += 32;
      } else {
        line += w + ' ';
      }
    }
    if (line) ctx.fillText(line, 40, y);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
