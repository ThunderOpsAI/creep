/**
 * Procedural Web Audio API Sound Synthesizer for CRAWLSPACE
 * Layered Horror Audio Architecture:
 * - Ambient thunderstorm & rain loop
 * - Dynamic 3D spatialized whispers (panning & filtered vocal frequencies)
 * - Non-diegetic dissonant strings cluster (rising dissonance as sanity collapses)
 * - Biometric heartbeat loop tracking panic and proximity
 * - Material footsteps (wood, puddle, stone)
 * - Environmental hazards: glass crunch, metal chain rattle
 * - Sound decoys: running water sink, CRT television static drone, rotary phone ring
 * - Stalker tells: guttural breath, screech, stun recoil shriek, and jump scare stinger
 */

import { createNoiseBuffer } from './AudioUtils';

export class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private masterGain: GainNode | null = null;

  // Background ambience
  private rainNode: AudioNode | null = null;
  private droneGain: GainNode | null = null;

  // Layered Sanity Audio
  private sanityStringsGain: GainNode | null = null;
  private sanityWhisperGain: GainNode | null = null;
  private whisperPanner: StereoPannerNode | null = null;
  private whisperOsc: OscillatorNode | null = null;
  private stringOscs: OscillatorNode[] = [];

  // Heartbeat loop
  private heartbeatInterval: number | null = null;
  private currentBpm: number = 65;

  // Decoy loops
  private sinkGain: GainNode | null = null;
  private tvGain: GainNode | null = null;
  private phoneTimer: number | null = null;

  // Hunted 1970s Radio Static Bed
  private huntRadioBedGain: GainNode | null = null;
  private huntRadioBedFilter: BiquadFilterNode | null = null;
  private huntRadioBedPanner: StereoPannerNode | null = null;
  private huntRadioBedNoise: AudioBufferSourceNode | null = null;

  // Localized 3D Whisper Proximity System (HRTF PannerNode anchored to Stalker 3D coords)
  private whisperProxGain: GainNode | null = null;
  private whisperProxFilter: BiquadFilterNode | null = null;
  private whisperProxPanner: PannerNode | null = null;
  private whisperProxNoise: AudioBufferSourceNode | null = null;

  constructor() {}

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.startRainAndDrone();
      this.startLayeredSanitySystem();
      this.startHuntRadioBed();
      this.startWhisperProximityBed();
      this.startHeartbeatLoop();
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public activate() {
    this.initCtx();
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public setMasterVolume(volume: number) {
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), this.ctx.currentTime);
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.7, this.ctx.currentTime);
    }
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  // --- Rain & Sub-Bass Appalachian Wind Drone ---
  private startRainAndDrone() {
    if (!this.ctx || !this.masterGain) return;

    // Procedural rain noise via AudioUtils
    const noiseBuffer = createNoiseBuffer(this.ctx, 2, 'white');

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, this.ctx.currentTime);

    const rainGain = this.ctx.createGain();
    rainGain.gain.setValueAtTime(0.09, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(rainGain);
    rainGain.connect(this.masterGain);
    whiteNoise.start();
    this.rainNode = whiteNoise;

    // Deep sub-drone
    const droneOsc = this.ctx.createOscillator();
    droneOsc.type = 'sawtooth';
    droneOsc.frequency.setValueAtTime(50, this.ctx.currentTime);

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(110, this.ctx.currentTime);

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.12, this.ctx.currentTime);

    droneOsc.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);
    droneOsc.start();
  }

  // --- Layered Sanity Audio (Dissonant Strings & 3D Spatialized Whispers) ---
  private startLayeredSanitySystem() {
    if (!this.ctx || !this.masterGain) return;

    // 1. Dissonant Strings Cluster (Tritone & minor second frequencies)
    this.sanityStringsGain = this.ctx.createGain();
    this.sanityStringsGain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.sanityStringsGain.connect(this.masterGain);

    const chordFreqs = [220, 233.08, 311.13, 329.63]; // A3, Bb3, Eb4, E4
    this.stringOscs = chordFreqs.map((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, this.ctx!.currentTime);

      const fFilter = this.ctx!.createBiquadFilter();
      fFilter.type = 'bandpass';
      fFilter.frequency.setValueAtTime(f, this.ctx!.currentTime);
      fFilter.Q.setValueAtTime(4.0, this.ctx!.currentTime);

      osc.connect(fFilter);
      fFilter.connect(this.sanityStringsGain!);
      osc.start();
      return osc;
    });

    // 2. Spatialized Whispers Channel (Stereo panning)
    this.sanityWhisperGain = this.ctx.createGain();
    this.sanityWhisperGain.gain.setValueAtTime(0, this.ctx.currentTime);

    if ('createStereoPanner' in this.ctx) {
      this.whisperPanner = this.ctx.createStereoPanner();
      this.sanityWhisperGain.connect(this.whisperPanner);
      this.whisperPanner.connect(this.masterGain);
    } else {
      this.sanityWhisperGain.connect(this.masterGain);
    }

    // Whisper carrier oscillator with randomized formant modulation
    this.whisperOsc = this.ctx.createOscillator();
    this.whisperOsc.type = 'sine';
    this.whisperOsc.frequency.setValueAtTime(380, this.ctx.currentTime);

    const whisperFilter = this.ctx.createBiquadFilter();
    whisperFilter.type = 'bandpass';
    whisperFilter.frequency.setValueAtTime(1400, this.ctx.currentTime);
    whisperFilter.Q.setValueAtTime(6.0, this.ctx.currentTime);

    this.whisperOsc.connect(whisperFilter);
    whisperFilter.connect(this.sanityWhisperGain);
    this.whisperOsc.start();
  }

  public updateSanityAudio(sanity: number, monsterDist: number, delta: number) {
    if (!this.ctx || this.isMuted) return;

    // Sanity ranges from 100 (calm) down to 0 (psychotic panic)
    const insanityFactor = Math.max(0, (55 - sanity) / 55); // 0 at >55, 1 at 0
    const now = this.ctx.currentTime;

    // Dissonant strings rise as sanity deteriorates
    if (this.sanityStringsGain) {
      const targetGain = insanityFactor * 0.22;
      this.sanityStringsGain.gain.setTargetAtTime(targetGain, now, 0.5);
    }

    // Whispers creep in and pan erratically between left and right ears
    if (this.sanityWhisperGain) {
      const whisperTarget = insanityFactor > 0.3 ? (insanityFactor - 0.3) * 0.28 : 0;
      this.sanityWhisperGain.gain.setTargetAtTime(whisperTarget, now, 0.4);

      if (this.whisperPanner && whisperTarget > 0) {
        // Slowly oscillate panning left to right around the player's skull
        const panValue = Math.sin(now * 1.8);
        this.whisperPanner.pan.setValueAtTime(panValue, now);
      }
    }

    // Update biometric heartbeat
    this.updateHeartbeat(sanity, monsterDist);
  }

  // --- Dynamic Heartbeat Loop ---
  private startHeartbeatLoop() {
    const tick = () => {
      if (!this.isMuted && this.ctx && this.currentBpm > 70) {
        this.playSingleHeartbeat();
      }
      const intervalMs = (60 / Math.max(50, this.currentBpm)) * 1000;
      this.heartbeatInterval = window.setTimeout(tick, intervalMs);
    };
    tick();
  }

  private updateHeartbeat(sanity: number, monsterDist: number) {
    let targetBpm = 65;
    if (monsterDist < 25) {
      const danger = Math.max(0, (25 - monsterDist) / 25);
      targetBpm = Math.max(targetBpm, 80 + danger * 95);
    }
    if (sanity < 50) {
      const panic = (50 - sanity) / 50;
      targetBpm = Math.max(targetBpm, 80 + panic * 75);
    }
    this.currentBpm = targetBpm;
  }

  private playSingleHeartbeat() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(75, now);
    osc1.frequency.exponentialRampToValueAtTime(35, now + 0.12);
    gain1.gain.setValueAtTime(0.35, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc1.connect(gain1);
    gain1.connect(this.masterGain);
    osc1.start(now);
    osc1.stop(now + 0.13);

    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(65, now + 0.14);
    osc2.frequency.exponentialRampToValueAtTime(30, now + 0.24);
    gain2.gain.setValueAtTime(0.28, now + 0.14);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc2.connect(gain2);
    gain2.connect(this.masterGain);
    osc2.start(now + 0.14);
    osc2.stop(now + 0.25);
  }

  // --- Footsteps (Wood, Puddle, Crouch Silent) ---
  public playFootstep(isWood: boolean = true, isCrouching: boolean = false) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isWood ? 'triangle' : 'sine';
    const baseFreq = isWood ? (120 + Math.random() * 40) : (80 + Math.random() * 20);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.08);

    const vol = isCrouching ? 0.04 : 0.18; // Crouch is very quiet
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // --- Environmental Hazards (Glass Crunch & Chain Rattle) ---
  public playGlassCrunch() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = 2400 + Math.random() * 1800;
      osc.frequency.setValueAtTime(f, now + i * 0.02);
      osc.frequency.exponentialRampToValueAtTime(800, now + i * 0.02 + 0.06);

      gain.gain.setValueAtTime(0.25, now + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.02 + 0.06);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.02);
      osc.stop(now + i * 0.02 + 0.07);
    }
  }

  public playChainRattle() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const freqs = [780, 1120, 1450, 1900];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.6, now + 0.22);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  }

  // --- Sound Decoys (Running Sink & CRT TV) ---
  public setSinkRunning(active: boolean) {
    if (!this.ctx || !this.masterGain) return;

    if (active) {
      if (!this.sinkGain) {
        const bufferSize = this.ctx.sampleRate;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const out = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;

        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1200, this.ctx.currentTime);
        filter.Q.setValueAtTime(2.0, this.ctx.currentTime);

        this.sinkGain = this.ctx.createGain();
        this.sinkGain.gain.setValueAtTime(0.24, this.ctx.currentTime);

        noise.connect(filter);
        filter.connect(this.sinkGain);
        this.sinkGain.connect(this.masterGain);
        noise.start();
      }
    } else {
      if (this.sinkGain) {
        this.sinkGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        setTimeout(() => {
          this.sinkGain = null;
        }, 300);
      }
    }
  }

  public setTVStatic(active: boolean) {
    if (!this.ctx || !this.masterGain) return;

    if (active) {
      if (!this.tvGain) {
        const bufferSize = this.ctx.sampleRate;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const out = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;

        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(3200, this.ctx.currentTime);

        this.tvGain = this.ctx.createGain();
        this.tvGain.gain.setValueAtTime(0.22, this.ctx.currentTime);

        noise.connect(filter);
        filter.connect(this.tvGain);
        this.tvGain.connect(this.masterGain);
        noise.start();
      }
    } else {
      if (this.tvGain) {
        this.tvGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        setTimeout(() => {
          this.tvGain = null;
        }, 300);
      }
    }
  }

  // --- Rotary Phone Ring ---
  public playPhoneRing() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(480, now);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.setValueAtTime(0, now + 1.2);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.3);
    osc2.stop(now + 1.3);
  }

  // --- Stalker Tells & Stun Audio ---
  public playStalkerStunRecoil() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // High shrieking recoil sound
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.6);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playStalkerStunShriek() {
    this.playStalkerStunRecoil();
  }

  public playDoorCreak() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(260, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.65);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  public playLockedRattle() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(420 + i * 80, now + i * 0.06);
      osc.frequency.exponentialRampToValueAtTime(160, now + i * 0.06 + 0.05);

      gain.gain.setValueAtTime(0.25, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.05);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.06);
    }
  }

  // Standard SFX
  public playFlashlightClick(isOn: boolean) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isOn ? 1400 : 950, now);
    osc.frequency.setValueAtTime(isOn ? 1800 : 700, now + 0.015);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playThunder() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 2.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.8));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.linearRampToValueAtTime(60, now + 2.0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 2.5);
  }

  public playBreakerClunk() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.25);
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playFlareIgnite() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(3.0, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 1.5);
  }

  public playStalkerScreech() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.4);
    osc.frequency.linearRampToValueAtTime(260, now + 0.7);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.85);
  }

  public playJumpscareStinger() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [185, 261.6, 369.9, 523.2];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.8, now + 0.9);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.92);
    }
  }

  // --- Phase 6–10 Sound Synthesis Audio Cues ---
  public playWoodCreak() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.35);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playVentKick() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Low thud + metallic reverberating clang
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(95, now);
    osc1.frequency.exponentialRampToValueAtTime(35, now + 0.4);
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(480, now);
    osc2.frequency.exponentialRampToValueAtTime(210, now + 0.6);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.66);
    osc2.stop(now + 0.66);
  }

  public playVentQuiet() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(650, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPipeSteam() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.4;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.Q.setValueAtTime(1.5, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.4);
  }

  public playPipeClang() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.3);
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.33);
  }

  public playWaterSplash() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.25;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = (Math.random() * 2 - 1) * 0.8;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.25);
  }

  public playBarricadeThud() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.3);
    gain.gain.setValueAtTime(0.48, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playDynamoCrank() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.linearRampToValueAtTime(840, now + 0.18);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playCameraFlash() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // High-pitched electrical pop
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playBottleShatter() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = 1600 + Math.random() * 1200;
      osc.frequency.setValueAtTime(f, now + i * 0.02);
      osc.frequency.exponentialRampToValueAtTime(f * 0.4, now + 0.25);
      gain.gain.setValueAtTime(0.25, now + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.38);
    }
  }

  public playZippoClick() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(350, now + 0.06);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // --- 1970s Hunted Radio Static Bed & Distorted Snippets/Whispers ---
  private createDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    const drive = Math.max(1, amount);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * (1 + drive * 0.08));
    }
    return curve;
  }

  private startHuntRadioBed() {
    if (!this.ctx || !this.masterGain) return;

    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Pinkish crackle with occasional AM static spikes
      const spike = Math.random() > 0.996 ? (Math.random() * 2 - 1) * 1.4 : 0;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = Math.max(-1, Math.min(1, lastOut * 2.4 + white * 0.35 + spike));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    this.huntRadioBedFilter = this.ctx.createBiquadFilter();
    this.huntRadioBedFilter.type = 'bandpass';
    this.huntRadioBedFilter.frequency.setValueAtTime(1350, this.ctx.currentTime);
    this.huntRadioBedFilter.Q.setValueAtTime(1.6, this.ctx.currentTime);

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createDistortionCurve(24);
    shaper.oversample = '2x';

    this.huntRadioBedGain = this.ctx.createGain();
    this.huntRadioBedGain.gain.setValueAtTime(0, this.ctx.currentTime);

    noise.connect(this.huntRadioBedFilter);
    this.huntRadioBedFilter.connect(shaper);
    shaper.connect(this.huntRadioBedGain);

    if ('createStereoPanner' in this.ctx) {
      this.huntRadioBedPanner = this.ctx.createStereoPanner();
      this.huntRadioBedGain.connect(this.huntRadioBedPanner);
      this.huntRadioBedPanner.connect(this.masterGain);
    } else {
      this.huntRadioBedGain.connect(this.masterGain);
    }

    noise.start();
    this.huntRadioBedNoise = noise;
  }

  public updateHuntRadioBed(isHunted: boolean, proximityIntensity: number, pan: number = 0) {
    if (!this.ctx || !this.huntRadioBedGain) return;
    const now = this.ctx.currentTime;
    const clampedIntensity = Math.max(0, Math.min(1, proximityIntensity));

    if (this.isMuted || !isHunted) {
      this.huntRadioBedGain.gain.setTargetAtTime(0, now, 0.22);
      return;
    }

    const targetGain = 0.012 + Math.pow(clampedIntensity, 1.3) * 0.075;
    this.huntRadioBedGain.gain.setTargetAtTime(targetGain, now, 0.18);

    if (this.huntRadioBedFilter) {
      const targetFreq = 950 + clampedIntensity * 1350;
      this.huntRadioBedFilter.frequency.setTargetAtTime(targetFreq, now, 0.2);
    }

    if (this.huntRadioBedPanner) {
      this.huntRadioBedPanner.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, pan)), now, 0.12);
    }
  }

  // --- Localized 3D Whisper Proximity System (HRTF Panner + Listener Sync) ---
  public updateSpatialListener(
    posX: number,
    posY: number,
    posZ: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number,
    upX: number = 0,
    upY: number = 1,
    upZ: number = 0
  ) {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;

    if ('positionX' in listener && listener.positionX) {
      listener.positionX.setTargetAtTime(posX, now, 0.03);
      listener.positionY.setTargetAtTime(posY, now, 0.03);
      listener.positionZ.setTargetAtTime(posZ, now, 0.03);
      listener.forwardX.setTargetAtTime(fwdX, now, 0.03);
      listener.forwardY.setTargetAtTime(fwdY, now, 0.03);
      listener.forwardZ.setTargetAtTime(fwdZ, now, 0.03);
      listener.upX.setTargetAtTime(upX, now, 0.03);
      listener.upY.setTargetAtTime(upY, now, 0.03);
      listener.upZ.setTargetAtTime(upZ, now, 0.03);
    } else if (typeof (listener as AudioListener).setPosition === 'function') {
      (listener as AudioListener).setPosition(posX, posY, posZ);
      (listener as AudioListener).setOrientation(fwdX, fwdY, fwdZ, upX, upY, upZ);
    }
  }

  private createPanner3D(x: number, y: number, z: number): PannerNode | null {
    if (!this.ctx || typeof this.ctx.createPanner !== 'function') return null;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3.2;
    panner.maxDistance = 34;
    panner.rolloffFactor = 1.35;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;
    panner.coneOuterGain = 1;

    const now = this.ctx.currentTime;
    if ('positionX' in panner && panner.positionX) {
      panner.positionX.setValueAtTime(x, now);
      panner.positionY.setValueAtTime(y, now);
      panner.positionZ.setValueAtTime(z, now);
    } else if (typeof (panner as PannerNode).setPosition === 'function') {
      (panner as PannerNode).setPosition(x, y, z);
    }
    return panner;
  }

  private startWhisperProximityBed() {
    if (!this.ctx || !this.masterGain) return;

    const bufferSize = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < bufferSize; i++) {
      const w = Math.random() * 2 - 1;
      smooth = (smooth + 0.14 * w) / 1.14;
      const crackle = Math.random() > 0.994 ? (Math.random() * 2 - 1) * 1.25 : 0;
      data[i] = Math.max(-1, Math.min(1, smooth * 2.1 + w * 0.25 + crackle));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    this.whisperProxFilter = this.ctx.createBiquadFilter();
    this.whisperProxFilter.type = 'bandpass';
    this.whisperProxFilter.frequency.setValueAtTime(1100, this.ctx.currentTime);
    this.whisperProxFilter.Q.setValueAtTime(2.6, this.ctx.currentTime);

    this.whisperProxGain = this.ctx.createGain();
    this.whisperProxGain.gain.setValueAtTime(0, this.ctx.currentTime);

    this.whisperProxPanner = this.createPanner3D(0, 2, -20);

    src.connect(this.whisperProxFilter);
    this.whisperProxFilter.connect(this.whisperProxGain);
    if (this.whisperProxPanner) {
      this.whisperProxGain.connect(this.whisperProxPanner);
      this.whisperProxPanner.connect(this.masterGain);
    } else {
      this.whisperProxGain.connect(this.masterGain);
    }

    src.start();
    this.whisperProxNoise = src;
  }

  public updateWhisperProximity(
    active: boolean,
    stalkerX: number,
    stalkerY: number,
    stalkerZ: number,
    proximityIntensity: number
  ) {
    if (!this.ctx || !this.whisperProxGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, proximityIntensity));

    if (this.whisperProxPanner) {
      const headY = stalkerY + 3.2;
      if ('positionX' in this.whisperProxPanner && this.whisperProxPanner.positionX) {
        this.whisperProxPanner.positionX.setTargetAtTime(stalkerX, now, 0.04);
        this.whisperProxPanner.positionY.setTargetAtTime(headY, now, 0.04);
        this.whisperProxPanner.positionZ.setTargetAtTime(stalkerZ, now, 0.04);
      } else if (typeof (this.whisperProxPanner as PannerNode).setPosition === 'function') {
        (this.whisperProxPanner as PannerNode).setPosition(stalkerX, headY, stalkerZ);
      }
    }

    if (this.isMuted || !active || clamped <= 0.01) {
      this.whisperProxGain.gain.setTargetAtTime(0, now, 0.25);
      return;
    }

    // Continuous creepy 1970s radio carrier interference & breathy whisper static bed
    const targetGain = 0.015 + Math.pow(clamped, 1.35) * 0.14;
    this.whisperProxGain.gain.setTargetAtTime(targetGain, now, 0.16);

    if (this.whisperProxFilter) {
      // Closer = brighter, more intimate whisper presence
      this.whisperProxFilter.frequency.setTargetAtTime(750 + clamped * 1650, now, 0.18);
    }
  }

  public playWhisperProximityClip(
    stalkerX: number,
    stalkerY: number,
    stalkerZ: number,
    proximityIntensity: number
  ) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const intensity = Math.max(0.06, Math.min(1, proximityIntensity));
    const headY = stalkerY + 3.2;

    // 3D HRTF Spatialized Panner placed directly at Stalker's skull
    const panner = this.createPanner3D(stalkerX, headY, stalkerZ);

    // Distance-scaled 1970s AM Radio Bandpass + Tape Saturation
    const amFilter = ctx.createBiquadFilter();
    amFilter.type = 'bandpass';
    amFilter.frequency.setValueAtTime(880 + intensity * 1220, now);
    amFilter.Q.setValueAtTime(1.8 - intensity * 0.45, now);

    const saturation = ctx.createWaveShaper();
    saturation.curve = this.createDistortionCurve(14 + intensity * 78);
    saturation.oversample = '2x';

    const clipOut = ctx.createGain();
    const outLevel = 0.12 + Math.pow(intensity, 1.15) * 0.48;
    clipOut.gain.setValueAtTime(outLevel, now);

    amFilter.connect(saturation);
    saturation.connect(clipOut);
    if (panner) {
      clipOut.connect(panner);
      panner.connect(this.masterGain);
    } else {
      clipOut.connect(this.masterGain);
    }

    const duration = 1.2 + Math.random() * 0.85;

    // 1970s Shortwave interference crackle underlying the localized whisper clip
    const staticLen = Math.floor(ctx.sampleRate * duration);
    const staticBuf = ctx.createBuffer(1, staticLen, ctx.sampleRate);
    const sData = staticBuf.getChannelData(0);
    for (let i = 0; i < staticLen; i++) {
      const pop = Math.random() > 0.991 ? (Math.random() * 2 - 1) * 1.55 : 0;
      sData[i] = Math.max(-1, Math.min(1, (Math.random() * 2 - 1) * 0.28 + pop));
    }
    const staticSrc = ctx.createBufferSource();
    staticSrc.buffer = staticBuf;
    const staticGain = ctx.createGain();
    staticGain.gain.setValueAtTime(0.001, now);
    staticGain.gain.linearRampToValueAtTime(0.18 + intensity * 0.28, now + 0.06);
    staticGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    staticSrc.connect(staticGain);
    staticGain.connect(amFilter);
    staticSrc.start(now);
    staticSrc.stop(now + duration);

    const clipType = Math.floor(Math.random() * 4);

    if (clipType === 0) {
      // Sibilant Whisper Syllables + 1970s AM Heterodyne Whistle
      const wLen = Math.floor(ctx.sampleRate * duration);
      const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
      const wData = wBuf.getChannelData(0);
      for (let i = 0; i < wLen; i++) wData[i] = Math.random() * 2 - 1;
      const wSrc = ctx.createBufferSource();
      wSrc.buffer = wBuf;

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.Q.setValueAtTime(6.0, now);
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.Q.setValueAtTime(7.0, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);

      wSrc.connect(f1);
      wSrc.connect(f2);
      f1.connect(env);
      f2.connect(env);
      env.connect(amFilter);

      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(1950 + Math.random() * 900, now);
      carrier.frequency.exponentialRampToValueAtTime(920, now + duration * 0.7);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.04 + intensity * 0.08, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.85);
      carrier.connect(cGain);
      cGain.connect(amFilter);

      let cursor = now + 0.05;
      const syllables = 3 + Math.floor(Math.random() * 3);
      for (let s = 0; s < syllables; s++) {
        const seg = 0.14 + Math.random() * 0.16;
        f1.frequency.setValueAtTime(1100 + Math.random() * 750, cursor);
        f2.frequency.setValueAtTime(2250 + Math.random() * 1100, cursor);
        env.gain.setValueAtTime(0.001, cursor);
        env.gain.linearRampToValueAtTime(0.85, cursor + 0.035);
        env.gain.exponentialRampToValueAtTime(0.015, cursor + seg);
        cursor += seg + 0.06;
      }

      const endAt = Math.max(now + duration, cursor + 0.04);
      wSrc.start(now);
      carrier.start(now);
      wSrc.stop(endAt);
      carrier.stop(endAt);
    } else if (clipType === 1) {
      // Warped 1970s Radio Announcer / Distorted Hollow Voice
      const glottal = ctx.createOscillator();
      glottal.type = 'sawtooth';
      const pitch = 92 + Math.random() * 38;
      glottal.frequency.setValueAtTime(pitch, now);

      const wow = ctx.createOscillator();
      wow.frequency.setValueAtTime(3.6 + Math.random() * 2.8, now);
      const wowDepth = ctx.createGain();
      wowDepth.gain.setValueAtTime(9 + intensity * 14, now);
      wow.connect(wowDepth);
      wowDepth.connect(glottal.frequency);

      const vf1 = ctx.createBiquadFilter();
      vf1.type = 'bandpass';
      vf1.Q.setValueAtTime(5.5, now);
      const vf2 = ctx.createBiquadFilter();
      vf2.type = 'bandpass';
      vf2.Q.setValueAtTime(6.5, now);

      const vEnv = ctx.createGain();
      vEnv.gain.setValueAtTime(0.001, now);

      glottal.connect(vf1);
      glottal.connect(vf2);
      vf1.connect(vEnv);
      vf2.connect(vEnv);
      vEnv.connect(amFilter);

      const f1Pool = [390, 520, 670, 450, 740];
      const f2Pool = [1080, 1410, 1820, 1260, 2060];
      let cursor = now + 0.04;
      const count = 4 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const len = 0.11 + Math.random() * 0.14;
        const pick = Math.floor(Math.random() * f1Pool.length);
        vf1.frequency.setValueAtTime(f1Pool[pick], cursor);
        vf2.frequency.setValueAtTime(f2Pool[pick], cursor);
        glottal.frequency.linearRampToValueAtTime(pitch * (0.82 + Math.random() * 0.34), cursor + len);
        vEnv.gain.setValueAtTime(0.001, cursor);
        vEnv.gain.linearRampToValueAtTime(0.72, cursor + 0.025);
        vEnv.gain.exponentialRampToValueAtTime(0.04, cursor + len);
        cursor += len + 0.05;
      }

      const endAt = Math.max(now + duration, cursor + 0.05);
      glottal.start(now);
      wow.start(now);
      glottal.stop(endAt);
      wow.stop(endAt);
    } else if (clipType === 2) {
      // Backwards-Envelope Crypt Whisper + Sub Throat Rasp
      const rasp = ctx.createOscillator();
      rasp.type = 'triangle';
      rasp.frequency.setValueAtTime(76 + Math.random() * 22, now);
      rasp.frequency.linearRampToValueAtTime(58, now + duration);

      const breathLen = Math.floor(ctx.sampleRate * duration);
      const bBuf = ctx.createBuffer(1, breathLen, ctx.sampleRate);
      const bData = bBuf.getChannelData(0);
      for (let i = 0; i < breathLen; i++) bData[i] = Math.random() * 2 - 1;
      const bSrc = ctx.createBufferSource();
      bSrc.buffer = bBuf;

      const sweepFilter = ctx.createBiquadFilter();
      sweepFilter.type = 'bandpass';
      sweepFilter.frequency.setValueAtTime(640, now);
      sweepFilter.frequency.exponentialRampToValueAtTime(2400, now + duration * 0.72);
      sweepFilter.Q.setValueAtTime(4.8, now);

      const revEnv = ctx.createGain();
      // Swells up slowly then snaps cut off like reversed 1970s tape
      revEnv.gain.setValueAtTime(0.001, now);
      revEnv.gain.exponentialRampToValueAtTime(0.82, now + duration * 0.78);
      revEnv.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.86);

      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.24, now);

      bSrc.connect(sweepFilter);
      rasp.connect(rGain);
      rGain.connect(sweepFilter);
      sweepFilter.connect(revEnv);
      revEnv.connect(amFilter);

      bSrc.start(now);
      rasp.start(now);
      bSrc.stop(now + duration);
      rasp.stop(now + duration);
    } else {
      // 1970s Appalachian Folk-Broadcast Bleed (Detuned eerie two-note ghost signal + static)
      const freqs = [293.66, 311.13, 277.18];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.28;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.87, t + 0.26);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.36, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

        osc.connect(g);
        g.connect(amFilter);
        osc.start(t);
        osc.stop(t + 0.27);
      });
    }
  }

  public playHuntRadioSnippet(proximityIntensity: number, pan: number = 0) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const intensity = Math.max(0.05, Math.min(1, proximityIntensity));
    const masterLevel = 0.08 + Math.pow(intensity, 1.15) * 0.28;

    // Shared 1970s AM Radio Signal Chain: Bandpass -> Vacuum-Tube Saturation -> Stereo Pan
    const radioFilter = ctx.createBiquadFilter();
    radioFilter.type = 'bandpass';
    radioFilter.frequency.setValueAtTime(1150 + intensity * 550, now);
    radioFilter.Q.setValueAtTime(1.5, now);

    const clipper = ctx.createWaveShaper();
    clipper.curve = this.createDistortionCurve(18 + intensity * 72);
    clipper.oversample = '2x';

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(masterLevel, now);

    radioFilter.connect(clipper);
    clipper.connect(outGain);

    if ('createStereoPanner' in ctx) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
      outGain.connect(panner);
      panner.connect(this.masterGain);
    } else {
      outGain.connect(this.masterGain);
    }

    // Add background AM static burst behind every snippet
    const burstDuration = 1.05 + Math.random() * 0.7;
    const staticSize = Math.floor(ctx.sampleRate * burstDuration);
    const staticBuf = ctx.createBuffer(1, staticSize, ctx.sampleRate);
    const staticData = staticBuf.getChannelData(0);
    for (let i = 0; i < staticSize; i++) {
      const pop = Math.random() > 0.992 ? (Math.random() * 2 - 1) * 1.6 : 0;
      staticData[i] = Math.max(-1, Math.min(1, (Math.random() * 2 - 1) * 0.35 + pop));
    }
    const staticSrc = ctx.createBufferSource();
    staticSrc.buffer = staticBuf;
    const staticGain = ctx.createGain();
    staticGain.gain.setValueAtTime(0.001, now);
    staticGain.gain.linearRampToValueAtTime(0.22 + intensity * 0.28, now + 0.04);
    staticGain.gain.setValueAtTime(0.18 + intensity * 0.24, now + burstDuration - 0.08);
    staticGain.gain.exponentialRampToValueAtTime(0.001, now + burstDuration);
    staticSrc.connect(staticGain);
    staticGain.connect(radioFilter);
    staticSrc.start(now);
    staticSrc.stop(now + burstDuration);

    const variant = Math.floor(Math.random() * 4);

    if (variant === 0) {
      // Variant 0: Garbled 1970s AM Voice Broadcast (Formant-filtered syllables + tape wow/flutter)
      const syllables = 3 + Math.floor(Math.random() * 3);
      const glottalOsc = ctx.createOscillator();
      glottalOsc.type = 'sawtooth';
      const basePitch = 98 + Math.random() * 48;
      glottalOsc.frequency.setValueAtTime(basePitch, now);

      // Tape wow & flutter LFO
      const wowLfo = ctx.createOscillator();
      const wowGain = ctx.createGain();
      wowLfo.frequency.setValueAtTime(4.2 + Math.random() * 2.5, now);
      wowGain.gain.setValueAtTime(8 + intensity * 12, now);
      wowLfo.connect(wowGain);
      wowGain.connect(glottalOsc.frequency);

      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.Q.setValueAtTime(5.0, now);

      const formant2 = ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.Q.setValueAtTime(6.0, now);

      const voiceEnv = ctx.createGain();
      voiceEnv.gain.setValueAtTime(0.001, now);

      glottalOsc.connect(formant1);
      glottalOsc.connect(formant2);
      formant1.connect(voiceEnv);
      formant2.connect(voiceEnv);
      voiceEnv.connect(radioFilter);

      let cursor = now + 0.05;
      const f1Set = [420, 580, 720, 490, 640];
      const f2Set = [1150, 1480, 1890, 1320, 2120];
      for (let s = 0; s < syllables; s++) {
        const len = 0.11 + Math.random() * 0.14;
        const fIdx = Math.floor(Math.random() * f1Set.length);
        formant1.frequency.setValueAtTime(f1Set[fIdx], cursor);
        formant2.frequency.setValueAtTime(f2Set[fIdx], cursor);
        glottalOsc.frequency.linearRampToValueAtTime(basePitch * (0.85 + Math.random() * 0.3), cursor + len);

        voiceEnv.gain.setValueAtTime(0.001, cursor);
        voiceEnv.gain.linearRampToValueAtTime(0.75, cursor + 0.02);
        voiceEnv.gain.exponentialRampToValueAtTime(0.05, cursor + len);
        cursor += len + 0.04 + Math.random() * 0.07;
      }

      const endAt = Math.max(now + burstDuration, cursor + 0.05);
      glottalOsc.start(now);
      wowLfo.start(now);
      glottalOsc.stop(endAt);
      wowLfo.stop(endAt);
    } else if (variant === 1) {
      // Variant 1: Breathy Sibilant Whisper ("Close Behind You")
      const breaths = 3 + Math.floor(Math.random() * 2);
      const whisperSize = Math.floor(ctx.sampleRate * burstDuration);
      const wBuf = ctx.createBuffer(1, whisperSize, ctx.sampleRate);
      const wData = wBuf.getChannelData(0);
      for (let i = 0; i < whisperSize; i++) wData[i] = Math.random() * 2 - 1;

      const wSrc = ctx.createBufferSource();
      wSrc.buffer = wBuf;

      const sibilance1 = ctx.createBiquadFilter();
      sibilance1.type = 'bandpass';
      sibilance1.frequency.setValueAtTime(1650, now);
      sibilance1.Q.setValueAtTime(5.5, now);

      const sibilance2 = ctx.createBiquadFilter();
      sibilance2.type = 'bandpass';
      sibilance2.frequency.setValueAtTime(2850, now);
      sibilance2.Q.setValueAtTime(6.0, now);

      const throatOsc = ctx.createOscillator();
      throatOsc.type = 'triangle';
      throatOsc.frequency.setValueAtTime(105 + Math.random() * 25, now);

      const wEnv = ctx.createGain();
      wEnv.gain.setValueAtTime(0.001, now);

      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.14, now);

      wSrc.connect(sibilance1);
      wSrc.connect(sibilance2);
      sibilance1.connect(wEnv);
      sibilance2.connect(wEnv);
      throatOsc.connect(tGain);
      tGain.connect(wEnv);
      wEnv.connect(radioFilter);

      let cursor = now + 0.04;
      for (let b = 0; b < breaths; b++) {
        const len = 0.16 + Math.random() * 0.18;
        sibilance1.frequency.setValueAtTime(1400 + Math.random() * 700, cursor);
        sibilance2.frequency.setValueAtTime(2400 + Math.random() * 1100, cursor);
        wEnv.gain.setValueAtTime(0.001, cursor);
        wEnv.gain.linearRampToValueAtTime(0.95, cursor + 0.04);
        wEnv.gain.exponentialRampToValueAtTime(0.01, cursor + len);
        cursor += len + 0.06 + Math.random() * 0.08;
      }

      const endAt = Math.max(now + burstDuration, cursor + 0.05);
      wSrc.start(now);
      throatOsc.start(now);
      wSrc.stop(endAt);
      throatOsc.stop(endAt);
    } else if (variant === 2) {
      // Variant 2: Analog AM Radio Dial Sweep & Heterodyne Carrier Squeal + Moan
      const sweepOsc = ctx.createOscillator();
      sweepOsc.type = 'sine';
      const startFreq = 2200 + Math.random() * 1100;
      const midFreq = 750 + Math.random() * 550;
      sweepOsc.frequency.setValueAtTime(startFreq, now);
      sweepOsc.frequency.exponentialRampToValueAtTime(midFreq, now + 0.35);
      sweepOsc.frequency.linearRampToValueAtTime(startFreq * 0.72, now + 0.78);

      const sweepGain = ctx.createGain();
      sweepGain.gain.setValueAtTime(0.28, now);
      sweepGain.gain.exponentialRampToValueAtTime(0.01, now + 0.85);

      const moanOsc = ctx.createOscillator();
      moanOsc.type = 'sawtooth';
      moanOsc.frequency.setValueAtTime(145, now + 0.25);
      moanOsc.frequency.exponentialRampToValueAtTime(82, now + 0.98);

      const moanGain = ctx.createGain();
      moanGain.gain.setValueAtTime(0.001, now);
      moanGain.gain.setValueAtTime(0.001, now + 0.25);
      moanGain.gain.linearRampToValueAtTime(0.45, now + 0.35);
      moanGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

      sweepOsc.connect(sweepGain);
      sweepGain.connect(radioFilter);
      moanOsc.connect(moanGain);
      moanGain.connect(radioFilter);

      sweepOsc.start(now);
      moanOsc.start(now + 0.24);
      sweepOsc.stop(now + 0.9);
      moanOsc.stop(now + 1.05);
    } else {
      // Variant 3: Warped 1970s Tape-Loop Bleed / Numbers-Station Chime Fragment
      const notes = [261.63, 277.18, 369.99];
      const stepDur = 0.26;
      notes.forEach((freq, idx) => {
        const t = now + idx * stepDur;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        // Tape drag pitch sag
        osc.frequency.setValueAtTime(freq * (1 + (Math.random() - 0.5) * 0.04), t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.84, t + stepDur * 0.92);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.42, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.95);

        osc.connect(g);
        g.connect(radioFilter);
        osc.start(t);
        osc.stop(t + stepDur);
      });
    }
  }

  public playRadioMimic() {
    this.playHuntRadioSnippet(0.45, 0);
  }

  public playRadioPing() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBoneChime() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (const f of [920, 1150, 1380]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.7, now + 0.35);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  }

  public playDrawerSlide() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.22);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playMannequinScrape() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(60, now);
    osc.frequency.linearRampToValueAtTime(90, now + 0.18);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playGasp() {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.6;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = (Math.random() * 2 - 1) * 0.5;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.setValueAtTime(2.0, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.6);
  }

  public playStalkerFootstep(isMuffled: boolean = false) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isMuffled ? 60 : 100, now);
    osc.frequency.exponentialRampToValueAtTime(25, now + 0.14);
    gain.gain.setValueAtTime(isMuffled ? 0.12 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSanityGlitchSound(intensity: number = 0.5) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.1, Math.min(1, intensity));

    // Tape tear buzz + detuned static crackle
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115 + Math.random() * 65, now);
    osc.frequency.linearRampToValueAtTime(42, now + 0.14);
    oscGain.gain.setValueAtTime(0.08 + clamped * 0.14, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);

    const len = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (i % 14 < 3 ? 1 : 0.3);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400 + clamped * 1200, now);
    filter.Q.setValueAtTime(2.2, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.1 + clamped * 0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  public playGhostWhisper(pan: number = 0) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.9);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1150, now);
    formant.frequency.linearRampToValueAtTime(1750, now + 0.45);
    formant.frequency.linearRampToValueAtTime(820, now + 0.85);
    formant.Q.setValueAtTime(5.5, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.18);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.88);

    src.connect(formant);
    formant.connect(env);
    if ('createStereoPanner' in ctx) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
      env.connect(panner);
      panner.connect(this.masterGain);
    } else {
      env.connect(this.masterGain);
    }
    src.start(now);
    src.stop(now + 0.9);
  }

  public playGhostVanish(pan: number = 0) {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.35);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    if ('createStereoPanner' in ctx) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
      gain.connect(panner);
      panner.connect(this.masterGain);
    } else {
      gain.connect(this.masterGain);
    }
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public dispose() {
    if (this.heartbeatInterval) {
      window.clearTimeout(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.phoneTimer) {
      window.clearTimeout(this.phoneTimer);
      this.phoneTimer = null;
    }
    if (this.huntRadioBedNoise) {
      try { this.huntRadioBedNoise.stop(); } catch (e) {}
      this.huntRadioBedNoise = null;
    }
    if (this.whisperProxNoise) {
      try { this.whisperProxNoise.stop(); } catch (e) {}
      this.whisperProxNoise = null;
    }
    this.stringOscs.forEach(o => {
      try { o.stop(); } catch (e) {}
    });
    this.stringOscs = [];
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}
