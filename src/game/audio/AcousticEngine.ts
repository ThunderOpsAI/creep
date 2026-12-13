/**
 * AcousticEngine.ts
 * Upgrades #41–#50:
 * - #41 Zone-based procedural convolution reverb (crawlspace, estate, crypt, mine)
 * - #42 Floor-to-floor acoustic low-pass occlusion + overhead ceiling creak synthesis
 * - #43 Surface-specific footstep synthesis (wood, carpet, stone, puddle, gravel)
 * - #44 Dedicated 3D HRTF PannerNode pool for spatialized one-shots
 * - #45 Realistic double-thump lub-dub heartbeat + close-chase tinnitus ring
 * - #46 Hold-breath inhale/exhale + audible oxygen-depletion gasp
 * - #47 Analog radio/static telegraph when Stalker enters player's floor
 * - #48 Procedural wooden house ambience (wind drafts, timber groans, clock ticks)
 * - #49 3-stem adaptive music crossfader (exploration / search / chase)
 * - #50 Closed-caption accessibility event emitter
 */
import type { SoundCaptionItem } from '../systems/GameState';
import type { StalkerBehaviorState } from '../systems/StalkerStateMachine';

export type AcousticZone = 'crawlspace' | 'estate' | 'crypt' | 'mine';
export type FootstepSurface = 'wood' | 'carpet' | 'stone' | 'puddle' | 'gravel';
export type DoorMaterialKind = 'oak' | 'metal' | 'hatch' | 'drawer';

export class AcousticEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private hidingCavityFilter: BiquadFilterNode | null = null; // #108
  private nightCompressor: DynamicsCompressorNode | null = null; // #110
  private batteryWhineGain: GainNode | null = null; // #109
  private rainProximityGain: GainNode | null = null; // #103
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private currentZone: AcousticZone = 'estate';
  private nightModeEnabled = false;
  private isMuffledInsideFurniture = false;

  // 3-stem adaptive music crossfade gains (#49)
  private stemExploreGain: GainNode | null = null;
  private stemSearchGain: GainNode | null = null;
  private stemChaseGain: GainNode | null = null;

  // Tinnitus & same-floor radio static (#45, #47)
  private tinnitusGain: GainNode | null = null;
  private floorStaticGain: GainNode | null = null;

  // Timers
  private houseAmbienceTimer = 4.0;
  private clockTickTimer = 1.0;
  private overheadCreakTimer = 2.5;
  private breathPhaseTimer = 0;
  private pendingThunderTimers: number[] = [];

  // Captions queue (#50)
  private captions: SoundCaptionItem[] = [];
  private captionSeq = 0;

  public init(ctx: AudioContext, destination?: AudioNode): void {
    if (this.ctx) return;
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.72;

    // #108 Furniture Interior Cavity Filter (transparent when open, 620Hz muffled when hiding)
    this.hidingCavityFilter = ctx.createBiquadFilter();
    this.hidingCavityFilter.type = 'lowpass';
    this.hidingCavityFilter.frequency.value = 18000;

    // #110 Night Mode Dynamic Range Compressor
    if (typeof ctx.createDynamicsCompressor === 'function') {
      this.nightCompressor = ctx.createDynamicsCompressor();
      this.nightCompressor.threshold.value = -6;
      this.nightCompressor.ratio.value = 2;
      this.masterGain.connect(this.hidingCavityFilter);
      this.hidingCavityFilter.connect(this.nightCompressor);
      this.nightCompressor.connect(destination ?? ctx.destination);
    } else {
      this.masterGain.connect(this.hidingCavityFilter);
      this.hidingCavityFilter.connect(destination ?? ctx.destination);
    }

    // #109 Low-Battery Capacitor Whine (high-frequency subtle hum < 15% battery)
    const whineOsc = ctx.createOscillator();
    whineOsc.type = 'sine';
    whineOsc.frequency.value = 4680;
    this.batteryWhineGain = ctx.createGain();
    this.batteryWhineGain.gain.value = 0;
    whineOsc.connect(this.batteryWhineGain);
    this.batteryWhineGain.connect(this.masterGain);
    whineOsc.start();

    // #103 Window/Roof Dynamic Rain Proximity Layer
    const rainNoise = ctx.createBufferSource();
    rainNoise.buffer = this.createNoiseBuffer(ctx, 2.0);
    rainNoise.loop = true;
    const rainBp = ctx.createBiquadFilter();
    rainBp.type = 'bandpass';
    rainBp.frequency.value = 2200;
    rainBp.Q.value = 0.85;
    this.rainProximityGain = ctx.createGain();
    this.rainProximityGain.gain.value = 0;
    rainNoise.connect(rainBp);
    rainBp.connect(this.rainProximityGain);
    this.rainProximityGain.connect(this.masterGain);
    rainNoise.start();

    // #41 Zone Convolution Reverb
    if (typeof ctx.createConvolver === 'function') {
      this.convolver = ctx.createConvolver();
      this.wetGain = ctx.createGain();
      this.wetGain.gain.value = 0.22;
      this.convolver.buffer = this.buildImpulseResponse(ctx, 1.35, 2.4);
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(this.masterGain);
    }

    // #49 3-Stem Adaptive Music Bed (Exploration / Search / Chase)
    this.initAdaptiveStems(ctx);

    // #45 Close-Chase Tinnitus Ring
    const tinOsc = ctx.createOscillator();
    tinOsc.type = 'sine';
    tinOsc.frequency.value = 3950;
    this.tinnitusGain = ctx.createGain();
    this.tinnitusGain.gain.value = 0;
    tinOsc.connect(this.tinnitusGain);
    this.tinnitusGain.connect(this.masterGain);
    tinOsc.start();

    // #47 Analog Shortwave Floor Static Bed
    const buf = this.createNoiseBuffer(ctx, 1.5);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1750;
    bp.Q.value = 2.4;
    this.floorStaticGain = ctx.createGain();
    this.floorStaticGain.gain.value = 0;
    noiseSrc.connect(bp);
    bp.connect(this.floorStaticGain);
    this.floorStaticGain.connect(this.masterGain);
    noiseSrc.start();
  }

  private initAdaptiveStems(ctx: AudioContext): void {
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    // Exploration drone (warm hollow fifth)
    this.stemExploreGain = ctx.createGain();
    this.stemExploreGain.gain.setValueAtTime(0.05, now);
    this.stemExploreGain.connect(this.masterGain);
    for (const freq of [55, 82.41]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      o.connect(lp);
      lp.connect(this.stemExploreGain);
      o.start();
    }

    // Search tension pulse (dissonant minor second)
    this.stemSearchGain = ctx.createGain();
    this.stemSearchGain.gain.setValueAtTime(0, now);
    this.stemSearchGain.connect(this.masterGain);
    for (const freq of [110, 116.54]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      o.connect(lp);
      lp.connect(this.stemSearchGain);
      o.start();
    }

    // Chase industrial percussion sub-saw
    this.stemChaseGain = ctx.createGain();
    this.stemChaseGain.gain.setValueAtTime(0, now);
    this.stemChaseGain.connect(this.masterGain);
    const chaseOsc = ctx.createOscillator();
    chaseOsc.type = 'sawtooth';
    chaseOsc.frequency.value = 73.42;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 4.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 28;
    const chaseFilter = ctx.createBiquadFilter();
    chaseFilter.type = 'bandpass';
    chaseFilter.frequency.value = 240;
    lfo.connect(lfoGain);
    lfoGain.connect(chaseFilter.frequency);
    chaseOsc.connect(chaseFilter);
    chaseFilter.connect(this.stemChaseGain);
    chaseOsc.start();
    lfo.start();
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private buildImpulseResponse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const len = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return buf;
  }

  public setMasterVolume(volume: number): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)), this.ctx.currentTime, 0.05);
    }
  }

  /**
   * #41 Switch room convolution reverb profile when changing zones
   */
  public setAcousticZone(zone: AcousticZone): void {
    if (zone === this.currentZone) return;
    this.currentZone = zone;
    if (!this.ctx || !this.convolver || !this.wetGain) return;

    const presets: Record<AcousticZone, { dur: number; decay: number; wet: number }> = {
      crawlspace: { dur: 0.35, decay: 4.5, wet: 0.14 },
      estate: { dur: 1.25, decay: 2.6, wet: 0.22 },
      crypt: { dur: 2.6, decay: 1.7, wet: 0.38 },
      mine: { dur: 3.1, decay: 1.5, wet: 0.42 },
    };
    const p = presets[zone];
    this.convolver.buffer = this.buildImpulseResponse(this.ctx, p.dur, p.decay);
    this.wetGain.gain.setTargetAtTime(p.wet, this.ctx.currentTime, 0.25);
  }

  /**
   * #42 Computes floor-to-floor acoustic low-pass cutoff frequency & attenuation
   */
  public static computeFloorOcclusion(floorDelta: number, doorClosed: boolean): {
    lowpassHz: number;
    gainScale: number;
  } {
    const absDelta = Math.abs(floorDelta);
    let lowpassHz = 6500;
    let gainScale = 1.0;
    if (absDelta === 1) {
      lowpassHz = 480;
      gainScale = 0.55;
    } else if (absDelta >= 2) {
      lowpassHz = 220;
      gainScale = 0.22;
    }
    if (doorClosed) {
      lowpassHz = Math.min(lowpassHz, 850);
      gainScale *= 0.72;
    }
    return { lowpassHz, gainScale };
  }

  /**
   * #44 Play a 3D HRTF spatialized one-shot with floor occlusion filtering
   */
  public playSpatialOneShot(params: {
    x: number;
    y: number;
    z: number;
    freqStart: number;
    freqEnd: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    floorDelta?: number;
    doorClosed?: boolean;
  }): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const occ = AcousticEngine.computeFloorOcclusion(params.floorDelta ?? 0, params.doorClosed ?? false);

    const osc = this.ctx.createOscillator();
    osc.type = params.type ?? 'triangle';
    osc.frequency.setValueAtTime(params.freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, params.freqEnd), now + params.duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = occ.lowpassHz;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, params.gain * occ.gainScale), now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + params.duration);

    osc.connect(filter);
    filter.connect(g);

    if (typeof this.ctx.createPanner === 'function') {
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 2.0;
      panner.maxDistance = 32;
      panner.positionX.value = params.x;
      panner.positionY.value = params.y;
      panner.positionZ.value = params.z;
      g.connect(panner);
      panner.connect(this.masterGain);
      if (this.convolver) panner.connect(this.convolver);
    } else {
      g.connect(this.masterGain);
    }

    osc.start(now);
    osc.stop(now + params.duration + 0.03);
  }

  /**
   * #43 Surface-specific footstep synthesis returning emitted dB level
   */
  public playSurfaceFootstep(surface: FootstepSurface, isSprinting: boolean, isCrouching: boolean): number {
    const baseDb: Record<FootstepSurface, number> = {
      carpet: 22,
      wood: 38,
      stone: 44,
      gravel: 50,
      puddle: 56,
    };
    const mult = isSprinting ? 1.55 : isCrouching ? 0.45 : 1.0;
    const emittedDb = Math.round(baseDb[surface] * mult);

    if (!this.ctx || !this.masterGain) return emittedDb;
    const now = this.ctx.currentTime;
    const gainLvl = isSprinting ? 0.16 : isCrouching ? 0.045 : 0.095;

    if (surface === 'puddle' || surface === 'gravel') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(this.ctx, 0.14);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = surface === 'puddle' ? 1450 : 2600;
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainLvl, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      if (this.convolver) g.connect(this.convolver);
      src.start(now);
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = surface === 'wood' ? 'triangle' : 'sine';
      const f = surface === 'stone' ? 140 : surface === 'wood' ? 92 : 68;
      osc.frequency.setValueAtTime(f + Math.random() * 14, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainLvl, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g);
      g.connect(this.masterGain);
      if (this.convolver) g.connect(this.convolver);
      osc.start(now);
      osc.stop(now + 0.1);
    }
    return emittedDb;
  }

  /**
   * #45 Realistic double-thump lub-dub heartbeat
   */
  public playLubDubHeartbeat(intensity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const triggerPulse = (offset: number, freq: number, gain: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.12);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.exponentialRampToValueAtTime(gain, now + offset + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    };
    const peak = 0.12 + intensity * 0.34;
    triggerPulse(0, 62, peak);
    triggerPulse(0.16, 48, peak * 0.72);
  }

  /**
   * #46 Audible oxygen-depletion gasp (alerts Stalker)
   */
  public playOxygenGasp(): void {
    this.pushCaption('Sharp gasp for air', undefined, 'danger');
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(this.ctx, 0.38);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(2100, now + 0.22);
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.24, now + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /**
   * #33 Tactile brass tumbler click for padlock dial
   */
  public playTumblerClick(jammed = false): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = jammed ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(jammed ? 160 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(jammed ? 75 : 320, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(jammed ? 0.16 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * #102 Material-Aware Door & Drawer Acoustics (oak, metal grate, attic hatch, wooden drawer)
   */
  public playMaterialDoorAudio(material: DoorMaterialKind): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (material === 'oak') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    } else if (material === 'metal') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.32);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    } else if (material === 'hatch') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.18);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.2);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    }
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  /**
   * #103 Dynamic Rain Occlusion Near Windows & F3 Attic Roof
   */
  public setRainProximityGain(proximity01: number): void {
    if (!this.ctx || !this.rainProximityGain) return;
    const target = Math.max(0, Math.min(1, proximity01)) * 0.085;
    this.rainProximityGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  /**
   * #104 Distance-Based Thunder Delay (0.6s to 2.4s after lightning flash)
   */
  public scheduleDelayedThunder(distanceNormalized: number): number {
    const clamped = Math.max(0, Math.min(1, distanceNormalized));
    const delaySec = Number((0.6 + clamped * 1.8).toFixed(2));
    this.pendingThunderTimers.push(delaySec);
    return delaySec;
  }

  private fireThunderRumble(): void {
    this.pushCaption('Distant rolling thunderclap', 'Above', 'info');
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(this.ctx, 1.8);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + 1.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.28, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /**
   * #105 Interactive Rotary Phone Eerie Callback Ring
   */
  public playRotaryPhoneRing(): void {
    this.pushCaption('Old rotary telephone ringing insistently', undefined, 'warning');
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let burst = 0; burst < 2; burst++) {
      const start = now + burst * 0.55;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(840, start);
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 20;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      lfo.start(start);
      osc.stop(start + 0.44);
      lfo.stop(start + 0.44);
    }
  }

  /**
   * #106 Distinct Stalker Vocalization Vocabulary per AI State
   */
  public playStalkerVocalization(state: string, x: number, y: number, z: number): void {
    if (state === 'Chase') {
      this.pushCaption('Sharp predatory inhale', undefined, 'danger');
      this.playSpatialOneShot({ x, y, z, freqStart: 420, freqEnd: 1120, duration: 0.34, gain: 0.24, type: 'sawtooth' });
    } else if (state === 'Stunned') {
      this.pushCaption('Hollow Stalker recoils with a dry shriek', undefined, 'info');
      this.playSpatialOneShot({ x, y, z, freqStart: 1350, freqEnd: 320, duration: 0.55, gain: 0.26, type: 'sawtooth' });
    } else if (state === 'SearchLastKnown') {
      this.pushCaption('Rhythmic iron hook tapping wood', undefined, 'warning');
      this.playSpatialOneShot({ x, y, z, freqStart: 310, freqEnd: 120, duration: 0.16, gain: 0.18, type: 'square' });
    } else {
      this.playSpatialOneShot({ x, y, z, freqStart: 140, freqEnd: 78, duration: 0.42, gain: 0.13, type: 'triangle' });
    }
  }

  /**
   * #107 Act III Mine Timber Stress Groans
   */
  public playMineTimberGroan(intensity = 0.7): void {
    this.pushCaption('Mine shaft timbers groaning under weight', 'Above', 'warning');
    this.playSpatialOneShot({
      x: (Math.random() - 0.5) * 10,
      y: 3.5,
      z: -6,
      freqStart: 78,
      freqEnd: 36,
      duration: 1.15,
      gain: 0.22 * Math.max(0.3, intensity),
      type: 'sawtooth',
    });
  }

  /**
   * #108 Muffled Furniture Interior Cavity Acoustics when hiding
   */
  public setHidingInteriorMuffle(isHiding: boolean): void {
    if (this.isMuffledInsideFurniture === isHiding) return;
    this.isMuffledInsideFurniture = isHiding;
    if (!this.ctx || !this.hidingCavityFilter) return;
    this.hidingCavityFilter.frequency.setTargetAtTime(isHiding ? 640 : 18000, this.ctx.currentTime, 0.18);
  }

  /**
   * #109 Flashlight Low-Battery Capacitor Whine & D-Cell Spring Reload Click
   */
  public updateBatteryWhine(batteryPct: number, isFlashlightOn: boolean): void {
    if (!this.ctx || !this.batteryWhineGain) return;
    const active = isFlashlightOn && batteryPct > 0 && batteryPct < 15;
    const target = active ? ((15 - batteryPct) / 15) * 0.018 : 0;
    this.batteryWhineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  public playBatteryReloadClick(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * #101 Binaural Low-Sanity Directional Whisper Pan
   */
  public playBinauralSanityWhisper(sanity: number): void {
    if (sanity > 45 || !this.ctx || !this.masterGain) return;
    const panSide = Math.random() > 0.5 ? 2.4 : -2.4;
    this.playSpatialOneShot({
      x: panSide,
      y: 1.5,
      z: -0.6,
      freqStart: 980,
      freqEnd: 520,
      duration: 0.45,
      gain: 0.08 * ((45 - sanity) / 45),
      type: 'sine',
    });
  }

  /**
   * #110 Night Mode Dynamic Range Compression + Left/Right/Behind Spatial Audio Calibration
   */
  public setNightMode(enabled: boolean): void {
    this.nightModeEnabled = enabled;
    if (!this.ctx || !this.nightCompressor) return;
    const now = this.ctx.currentTime;
    this.nightCompressor.threshold.setTargetAtTime(enabled ? -24 : -6, now, 0.1);
    this.nightCompressor.ratio.setTargetAtTime(enabled ? 8 : 2, now, 0.1);
  }

  public isNightModeEnabled(): boolean {
    return this.nightModeEnabled;
  }

  public playSpatialCalibrationTest(direction: 'left' | 'right' | 'behind'): void {
    const coords =
      direction === 'left'
        ? { x: -4, y: 1.6, z: 0 }
        : direction === 'right'
        ? { x: 4, y: 1.6, z: 0 }
        : { x: 0, y: 1.6, z: 4 };
    this.pushCaption(`Spatial calibration pulse (${direction.toUpperCase()})`, direction === 'left' ? 'Left' : direction === 'right' ? 'Right' : 'Behind', 'info');
    this.playSpatialOneShot({
      ...coords,
      freqStart: 440,
      freqEnd: 660,
      duration: 0.35,
      gain: 0.22,
      type: 'sine',
    });
  }

  /**
   * #50 Push a directional closed-caption item for accessibility
   */
  public pushCaption(
    text: string,
    direction?: SoundCaptionItem['direction'],
    severity: SoundCaptionItem['severity'] = 'info'
  ): void {
    const now = Date.now();
    // Deduplicate identical recent captions
    if (this.captions.some((c) => c.text === text && c.direction === direction && c.expiresAt > now + 1200)) {
      return;
    }
    this.captions.push({
      id: `cap_${++this.captionSeq}`,
      text,
      direction,
      severity,
      expiresAt: now + 3200,
    });
    if (this.captions.length > 4) {
      this.captions.shift();
    }
  }

  public getActiveCaptions(): SoundCaptionItem[] {
    const now = Date.now();
    this.captions = this.captions.filter((c) => c.expiresAt > now);
    return [...this.captions];
  }

  /**
   * Per-frame update for adaptive music stems (#49), floor static (#47), tinnitus (#45),
   * overhead Stalker ceiling creaks (#42), breath cadence (#46), and wooden house ambience (#48).
   */
  public update(params: {
    dt: number;
    stalkerState: StalkerBehaviorState;
    stalkerDistance: number;
    stalkerFloorDelta: number;
    stalkerPan: number;
    isHoldingBreath: boolean;
    oxygenRatio: number;
    inEstate: boolean;
  }): void {
    const {
      dt,
      stalkerState,
      stalkerDistance,
      stalkerFloorDelta,
      stalkerPan,
      isHoldingBreath,
      oxygenRatio,
      inEstate,
    } = params;

    if (this.ctx) {
      const now = this.ctx.currentTime;

      // #49 3-stem adaptive music crossfade
      const targetExplore = stalkerState === 'patrol' ? 0.065 : 0.015;
      const targetSearch = stalkerState === 'search' || stalkerState === 'lose-track' ? 0.08 : 0.0;
      const targetChase = stalkerState === 'hunt' ? 0.12 : 0.0;
      this.stemExploreGain?.gain.setTargetAtTime(targetExplore, now, 0.6);
      this.stemSearchGain?.gain.setTargetAtTime(targetSearch, now, 0.35);
      this.stemChaseGain?.gain.setTargetAtTime(targetChase, now, 0.2);

      // #45 Close-chase tinnitus ring
      const tinnitusLevel =
        stalkerState === 'hunt' && stalkerDistance < 9
          ? Math.max(0, (1 - stalkerDistance / 9) * 0.045)
          : 0;
      this.tinnitusGain?.gain.setTargetAtTime(tinnitusLevel, now, 0.2);

      // #47 Analog shortwave static when Stalker is on the same floor within 24m
      const sameFloorStatic =
        stalkerFloorDelta === 0 && stalkerDistance < 24
          ? Math.max(0, (1 - stalkerDistance / 24) * 0.065)
          : 0;
      this.floorStaticGain?.gain.setTargetAtTime(sameFloorStatic, now, 0.25);
    }

    // #42 Overhead Stalker ceiling creak when walking directly above player
    if (stalkerFloorDelta === 1 && stalkerDistance < 14) {
      this.overheadCreakTimer -= dt;
      if (this.overheadCreakTimer <= 0) {
        this.overheadCreakTimer = 2.4 + Math.random() * 1.8;
        this.playSpatialOneShot({
          x: stalkerPan * 3,
          y: 3.5,
          z: 0,
          freqStart: 130,
          freqEnd: 58,
          duration: 0.35,
          gain: 0.16,
          floorDelta: 1,
        });
        this.pushCaption('Heavy footsteps creaking overhead', 'Above', 'warning');
      }
    }

    // #46 Soft breath cadence
    if (isHoldingBreath && oxygenRatio < 0.35) {
      this.breathPhaseTimer -= dt;
      if (this.breathPhaseTimer <= 0) {
        this.breathPhaseTimer = 1.1;
        this.pushCaption('Strained held breath', undefined, 'warning');
      }
    }

    // #104 Tick delayed thunder queue
    for (let i = this.pendingThunderTimers.length - 1; i >= 0; i--) {
      this.pendingThunderTimers[i] -= dt;
      if (this.pendingThunderTimers[i] <= 0) {
        this.pendingThunderTimers.splice(i, 1);
        this.fireThunderRumble();
      }
    }

    // #48 Procedural wooden house ambience (settling timber groans & grandfather clock ticks)
    if (inEstate) {
      this.houseAmbienceTimer -= dt;
      if (this.houseAmbienceTimer <= 0) {
        this.houseAmbienceTimer = 9 + Math.random() * 11;
        this.playSpatialOneShot({
          x: (Math.random() - 0.5) * 14,
          y: 2.5,
          z: (Math.random() - 0.5) * 14,
          freqStart: 95 + Math.random() * 40,
          freqEnd: 46,
          duration: 0.55,
          gain: 0.055,
        });
      }

      this.clockTickTimer -= dt;
      if (this.clockTickTimer <= 0) {
        this.clockTickTimer = 1.0;
        if (this.ctx && this.masterGain) {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = 1180;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.012, now);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 0.025);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.03);
        }
      }
    }
  }
}
