import * as THREE from 'three';

// Animated 16mm Celluloid Film Grain & Dynamic Horror Vignette Shader
export const FilmGrain16mmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uGrainIntensity: { value: 0.065 },
    uVignette: { value: 0.36 },
    uMonochrome: { value: 0.0 },
    uJitter: { value: 0.0 },
    uProximity: { value: 0.0 },
    uPulse: { value: 0.0 },
    uSanityGlitch: { value: 0.0 },
    uSanityVignette: { value: 0.0 },
    uHeartIntensity: { value: 0.0 },
    uHeartPulse: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uGrainIntensity;
    uniform float uVignette;
    uniform float uMonochrome;
    uniform float uJitter;
    uniform float uProximity;
    uniform float uPulse;
    uniform float uSanityGlitch;
    uniform float uSanityVignette;
    uniform float uHeartIntensity;
    uniform float uHeartPulse;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    void main() {
      // 24fps 16mm celluloid frame cadence
      float frameStep = floor(uTime * 24.0) / 24.0;

      vec2 uv = vUv;
      // Subtle VHS horizontal tracking micro-jitter under stress
      if (uJitter > 0.001) {
        float lineNoise = hash12(vec2(floor(uv.y * 180.0), frameStep * 13.7));
        float band = smoothstep(0.88, 1.0, sin(uv.y * 18.0 + uTime * 9.0) * 0.5 + 0.5);
        uv.x += (lineNoise - 0.5) * 0.0045 * uJitter * (0.4 + band);
      }

      // Sanity Glitch: VHS horizontal tape-shear bars & scanline displacement
      float sanityTearMask = 0.0;
      if (uSanityGlitch > 0.01) {
        float sliceY = floor(uv.y * 28.0);
        float sliceRand = hash12(vec2(sliceY, frameStep * 31.3));
        if (sliceRand > (0.86 - uSanityGlitch * 0.42)) {
          float dir = hash11(sliceY + frameStep * 7.1) - 0.5;
          uv.x += dir * 0.095 * uSanityGlitch;
          sanityTearMask = 1.0;
        }
        float waveTear = sin(uv.y * 42.0 + uTime * 26.0);
        uv.x += waveTear * 0.006 * uSanityGlitch;
      }

      vec4 texel = texture2D(tDiffuse, clamp(uv, 0.001, 0.999));
      vec3 color = texel.rgb;

      // Subtle chromatic bleed when panicked / grabbed
      if (uJitter > 0.01) {
        float shift = 0.0022 * uJitter;
        float r = texture2D(tDiffuse, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;
        float b = texture2D(tDiffuse, clamp(uv - vec2(shift, 0.0), 0.001, 0.999)).b;
        color.r = mix(color.r, r, 0.65);
        color.b = mix(color.b, b, 0.65);
      }

      // Sanity Glitch: Double-vision ghost echo, spectral cyan/magenta split & tape snow streaks
      if (uSanityGlitch > 0.01) {
        float ghostOffset = 0.014 * uSanityGlitch;
        vec3 echoSample = texture2D(tDiffuse, clamp(uv + vec2(ghostOffset, -ghostOffset * 0.35), 0.001, 0.999)).rgb;
        float rGlitch = texture2D(tDiffuse, clamp(uv - vec2(ghostOffset * 0.85, 0.0), 0.001, 0.999)).r;
        color = mix(color, echoSample, 0.34 * uSanityGlitch);
        color.r = mix(color.r, rGlitch, 0.6 * uSanityGlitch);
        color.b = mix(color.b, echoSample.b * 1.15, 0.45 * uSanityGlitch);

        if (sanityTearMask > 0.5) {
          float staticBand = hash12(vec2(uv.x * 240.0, frameStep * 19.7));
          color = mix(color, vec3(staticBand * 0.85), 0.28 * uSanityGlitch);
        }
      }

      // Proximity Radar: pulsing red chromatic aberration along viewport edges before fully spotted
      if (uProximity > 0.01) {
        vec2 centered = uv - 0.5;
        float radialDist = length(centered) * 1.4142;
        float edgeMask = smoothstep(0.38, 0.95, radialDist);
        float pulseWave = 0.42 + 0.58 * uPulse;
        float caStrength = edgeMask * uProximity * pulseWave;

        vec2 radialDir = radialDist > 0.0001 ? normalize(centered) : vec2(0.0);
        float redShift = 0.014 * caStrength;
        float rSample = texture2D(tDiffuse, clamp(uv + radialDir * redShift, 0.001, 0.999)).r;
        float bSample = texture2D(tDiffuse, clamp(uv - radialDir * (redShift * 0.45), 0.001, 0.999)).b;

        color.r = mix(color.r, max(color.r, rSample) + 0.24 * caStrength, edgeMask * 0.85);
        color.g *= 1.0 - caStrength * 0.22;
        color.b = mix(color.b, bSample * (1.0 - caStrength * 0.28), edgeMask * 0.75);
      }

      // Optional 1970s Monochrome VHS mutator
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      if (uMonochrome > 0.5) {
        color = vec3(luma * 0.96, luma * 1.0, luma * 0.93);
      }

      // Two-octave organic 16mm silver-halide film grain
      vec2 pixelCoord = uv * uResolution;
      vec2 coarseCoord = floor(pixelCoord / 1.45);
      float gCoarse = hash12(coarseCoord + vec2(frameStep * 137.3, frameStep * 293.1));
      float gFine = hash12(pixelCoord + vec2(uTime * 71.7, uTime * 19.3));
      float grainSample = (gCoarse * 0.68 + gFine * 0.32) - 0.5;

      // Photographic emulsion response: slightly stronger in shadows/midtones, softer in highlights
      float shadowWeight = 1.0 - smoothstep(0.45, 1.0, luma) * 0.55;
      color += grainSample * uGrainIntensity * shadowWeight;

      // Subtle 16mm projector gate-weave exposure flicker
      float gateFlicker = (hash11(frameStep * 17.3) - 0.5) * 0.022;
      color *= (1.0 + gateFlicker);

      // Rare tiny 16mm celluloid emulsion dust speck
      float dustCell = hash12(floor(pixelCoord / 3.0) + vec2(frameStep * 53.1, frameStep * 97.7));
      if (dustCell > 0.99978) {
        color *= 0.55;
      }

      // Dynamic Horror Vignette: edge darkness + hypothermic blue corner tint scaling with Sanity loss & Heart Rate
      vec2 vigUv = uv - 0.5;
      float cornerDist = length(vigUv) * 1.4142;
      float vigDist = dot(vigUv, vigUv);
      float cornerMask = smoothstep(0.28, 0.96, cornerDist);
      float edgeMask = smoothstep(0.18, 0.74, vigDist);

      float heartBeatBoost = uHeartIntensity * (0.35 + 0.42 * uHeartPulse);
      float vigDarkness = clamp(
        uVignette + uSanityVignette * (0.42 + heartBeatBoost * 0.65) + heartBeatBoost * 0.22,
        0.0,
        0.95
      );
      color *= (1.0 - edgeMask * vigDarkness);

      // Cold bruised blue-ish tint creeping into the corners as Sanity falls & pulse rises
      float blueStrength = clamp(
        uSanityVignette * (0.58 + 0.42 * uHeartIntensity) * (0.82 + 0.18 * uHeartPulse),
        0.0,
        0.85
      );
      if (blueStrength > 0.005) {
        vec3 cornerBlue = vec3(0.035, 0.115, 0.31);
        color = mix(color, color * vec3(0.68, 0.82, 1.18) + cornerBlue * 0.36, cornerMask * blueStrength * 0.75);
      }

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), texel.a);
    }
  `,
};

// 1970s Celluloid Film Degradation Post-Processing Pass (Scratches, Dust, Gate Hair, Flash Frames)
export const FilmDegradationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uScratchBurst: { value: 0.0 },
    uScratchSeed: { value: 0.37 },
    uDustBurst: { value: 0.0 },
    uHairArtifact: { value: 0.0 },
    uHairPos: { value: new THREE.Vector2(0.12, 0.84) },
    uHairSeed: { value: 1.4 },
    uFlashFrame: { value: 0.0 },
    uDamageLevel: { value: 0.25 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uScratchBurst;
    uniform float uScratchSeed;
    uniform float uDustBurst;
    uniform float uHairArtifact;
    uniform vec2 uHairPos;
    uniform float uHairSeed;
    uniform float uFlashFrame;
    uniform float uDamageLevel;
    varying vec2 vUv;

    float degHash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float degHash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    void main() {
      vec2 uv = vUv;
      vec4 texel = texture2D(tDiffuse, uv);
      vec3 color = texel.rgb;

      float aspect = max(1.0, uResolution.x / max(1.0, uResolution.y));
      vec2 aspectUv = vec2(uv.x * aspect, uv.y);
      float frameStep = floor(uTime * 24.0) / 24.0;

      // 1. Vertical 16mm Emulsion Scratches (jittering thin streaks)
      float scratchActive = max(uScratchBurst, uDamageLevel * 0.14);
      if (scratchActive > 0.02) {
        for (int s = 0; s < 3; s++) {
          float idx = float(s);
          float baseX = fract(uScratchSeed * (1.7 + idx * 2.31) + idx * 0.29);
          float jitterX = (degHash11(frameStep * 19.3 + idx * 11.7) - 0.5) * 0.0032;
          float sx = baseX + jitterX;
          float pxDist = abs(uv.x - sx) * uResolution.x;
          float lineMask = 1.0 - smoothstep(0.6, 1.85, pxDist);

          // Intermittent vertical emulsion breaks
          float segNoise = degHash12(vec2(floor(uv.y * 7.5 + frameStep * 3.0), idx + uScratchSeed * 13.0));
          float vis = smoothstep(0.28, 0.55, segNoise);
          float isDarkScratch = step(0.45, degHash11(uScratchSeed * 9.1 + idx));
          float strength = lineMask * vis * scratchActive * (idx < 1.5 ? 0.55 : 0.34);

          color = mix(color, isDarkScratch > 0.5 ? color * 0.28 : color + vec3(0.32, 0.30, 0.27), strength);
        }
      }

      // 2. Organic Dust Specks & Emulsion Pinholes (24fps dirt flecks)
      float dustDensity = 0.0012 + uDustBurst * 0.009 + uDamageLevel * 0.0022;
      vec2 dustGrid = floor(aspectUv * 125.0);
      vec2 dustLocal = fract(aspectUv * 125.0) - 0.5;
      float dustCell = degHash12(dustGrid + vec2(frameStep * 41.7, frameStep * 73.9));
      if (dustCell > (1.0 - dustDensity)) {
        float speckRadius = 0.16 + degHash12(dustGrid * 2.3) * 0.28;
        float speckMask = 1.0 - smoothstep(speckRadius * 0.45, speckRadius, length(dustLocal));
        float speckPolarity = degHash11(dustCell * 97.3);
        vec3 speckColor = speckPolarity > 0.36 ? color * 0.18 : vec3(0.86, 0.83, 0.76);
        color = mix(color, speckColor, speckMask * (0.45 + uDustBurst * 0.4));
      }

      // 3. Curved Projector Gate Hair / Lint Fiber Artifact
      if (uHairArtifact > 0.02) {
        vec2 hp = vec2(uHairPos.x * aspect, uHairPos.y);
        float trem = (degHash11(frameStep * 29.1) - 0.5) * 0.0022;
        vec2 rel = aspectUv - (hp + vec2(trem, -trem * 0.6));
        float rot = uHairSeed * 2.4;
        float cs = cos(rot);
        float sn = sin(rot);
        vec2 rUv = vec2(rel.x * cs - rel.y * sn, rel.x * sn + rel.y * cs);

        // Curved strand arc (~0.11 length) with fine 1.6px thickness
        float arcSpan = 0.065;
        float clampedX = clamp(rUv.x, -arcSpan, arcSpan);
        float curveY = sin(clampedX * 28.0 + uHairSeed * 3.1) * 0.016 + (clampedX * clampedX) * 2.1;
        float distToHair = length(rUv - vec2(clampedX, curveY));
        float thickness = 2.0 / max(400.0, uResolution.y);
        float hairMask = 1.0 - smoothstep(thickness * 0.5, thickness * 1.45, distToHair);

        color *= (1.0 - hairMask * 0.78 * uHairArtifact);
      }

      // 4. Optical Flash Frames & Tape-Splice Overexposure
      if (uFlashFrame > 0.01) {
        float edgeFlare = smoothstep(0.25, 0.95, length(uv - 0.5) * 1.4142);
        vec3 flareTint = vec3(0.98, 0.86, 0.64);
        color = mix(color, flareTint, clamp(uFlashFrame * (0.38 + edgeFlare * 0.32), 0.0, 0.72));

        // Subtle dark physical splice line sweeping near lower gate edge
        float spliceY = 0.08 + fract(uScratchSeed) * 0.08;
        float spliceLine = 1.0 - smoothstep(0.002, 0.008, abs(uv.y - spliceY));
        color *= (1.0 - spliceLine * uFlashFrame * 0.55);
      }

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), texel.a);
    }
  `,
};

// Reusable math scratchpads (Zero-GC discipline)
const _forward = new THREE.Vector3();
const _side = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
