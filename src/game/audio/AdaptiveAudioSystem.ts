/**
 * AdaptiveAudioSystem.ts
 * Provides directional 3D audio panning, proximity-scaled heartbeat, and dynamic tension layer.
 */

export class AdaptiveAudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private panner: PannerNode | null = null;
  private heartbeatTimer = 0;

  public init(ctx: AudioContext): void {
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.7;
    this.masterGain.connect(ctx.destination);

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.05;
    this.droneGain.connect(this.masterGain);

    if (typeof ctx.createPanner === 'function') {
      this.panner = ctx.createPanner();
      this.panner.panningModel = 'HRTF';
      this.panner.distanceModel = 'inverse';
      this.panner.refDistance = 2;
      this.panner.maxDistance = 30;
      this.panner.connect(this.masterGain);
    }
  }

  public setMasterVolume(volume: number): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0, Math.min(1, volume)),
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public updateListener(
    px: number,
    py: number,
    pz: number,
    fx: number,
    fy: number,
    fz: number
  ): void {
    if (!this.ctx?.listener) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = px;
      l.positionY.value = py;
      l.positionZ.value = pz;
      l.forwardX.value = fx;
      l.forwardY.value = fy;
      l.forwardZ.value = fz;
    }
  }

  public updateThreatProximity(dt: number, nearestEnemyDistance: number, sanity: number): number {
    const proximity = Math.max(0, Math.min(1, 1 - nearestEnemyDistance / 20));
    const sanityStress = Math.max(0, (100 - sanity) / 100);
    const tension = Math.max(proximity, sanityStress * 0.7);

    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(0.04 + tension * 0.22, this.ctx.currentTime, 0.1);
    }

    // Heartbeat interval: 1.1s at calm -> 0.42s at max threat
    const interval = 1.1 - tension * 0.68;
    this.heartbeatTimer += dt;
    if (tension > 0.15 && this.heartbeatTimer >= interval) {
      this.heartbeatTimer = 0;
      this.triggerHeartbeat(0.15 + tension * 0.45);
    }

    return tension;
  }

  private triggerHeartbeat(gainLevel: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pulse = (offset: number, startHz: number, level: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, now + offset);
      osc.frequency.exponentialRampToValueAtTime(30, now + offset + 0.13);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(level, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    };

    // Realistic lub-dub double heartbeat (#45)
    pulse(0, 62, gainLevel);
    pulse(0.16, 48, gainLevel * 0.72);
  }
}
