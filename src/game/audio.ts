import type { WeaponId } from './types.ts';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private jetGain: GainNode | null = null;
  private jetFilter: BiquadFilterNode | null = null;
  private jetSource: AudioBufferSourceNode | null = null;
  public muted = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.jetGain && this.ctx) {
      this.jetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  updateJetpack(active: boolean): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') {
      if (this.jetGain && this.ctx) {
        this.jetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      return;
    }
    if (!this.jetSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.85;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.jetSource = src;
      this.jetFilter = filter;
      this.jetGain = gain;
    }
    const now = this.ctx.currentTime;
    this.jetGain!.gain.setTargetAtTime(active ? 0.095 : 0, now, active ? 0.03 : 0.08);
    this.jetFilter!.frequency.setTargetAtTime(active ? 460 + Math.random() * 90 : 280, now, 0.06);
  }

  playShot(weaponId: WeaponId, volumeScale = 1): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1, Math.max(0.08, volumeScale));
    const jitter = 0.92 + Math.random() * 0.16;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (weaponId === 'smg' || weaponId === 'minigun') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((weaponId === 'smg' ? 1950 : 1200) * jitter, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.05);
      gain.gain.setValueAtTime((weaponId === 'smg' ? 0.1 : 0.12) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.062);
    } else if (weaponId === 'rifle') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 * jitter, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.075);
      gain.gain.setValueAtTime(0.14 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.09);
    } else if (weaponId === 'shotgun') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600 * jitter, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(0.28 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.26);

      const punch = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(150 * jitter, now);
      punch.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      pg.gain.setValueAtTime(0.24 * vol, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      punch.connect(pg);
      pg.connect(this.ctx.destination);
      punch.start(now);
      punch.stop(now + 0.17);
    } else if (weaponId === 'sniper') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(700 * jitter, now);
      gain.gain.setValueAtTime(0.22 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.3);

      const crack = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      crack.type = 'sawtooth';
      crack.frequency.setValueAtTime(520 * jitter, now);
      crack.frequency.exponentialRampToValueAtTime(70, now + 0.16);
      cg.gain.setValueAtTime(0.16 * vol, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      crack.connect(cg);
      cg.connect(this.ctx.destination);
      crack.start(now);
      crack.stop(now + 0.19);
    } else if (weaponId === 'grenade_launcher') {
      // Hollow pneumatic mortar thump
      const thump = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(210 * jitter, now);
      thump.frequency.exponentialRampToValueAtTime(56, now + 0.18);
      tg.gain.setValueAtTime(0.28 * vol, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      thump.connect(tg);
      tg.connect(this.ctx.destination);
      thump.start(now);
      thump.stop(now + 0.22);
    } else if (weaponId === 'railgun' || weaponId === 'plasma') {
      // Sci-fi energy discharge
      const zap = this.ctx.createOscillator();
      const zg = this.ctx.createGain();
      zap.type = weaponId === 'railgun' ? 'sawtooth' : 'triangle';
      zap.frequency.setValueAtTime((weaponId === 'railgun' ? 1250 : 620) * jitter, now);
      zap.frequency.exponentialRampToValueAtTime(weaponId === 'railgun' ? 110 : 180, now + (weaponId === 'railgun' ? 0.26 : 0.12));
      zg.gain.setValueAtTime((weaponId === 'railgun' ? 0.2 : 0.14) * vol, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + (weaponId === 'railgun' ? 0.28 : 0.14));
      zap.connect(zg);
      zg.connect(this.ctx.destination);
      zap.start(now);
      zap.stop(now + 0.3);
    } else if (weaponId === 'flamethrower') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(580 * jitter, now);
      gain.gain.setValueAtTime(0.09 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.11);
    } else {
      // Heavy Bazooka launch roar
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340 * jitter, now);
      filter.frequency.exponentialRampToValueAtTime(1050, now + 0.3);
      gain.gain.setValueAtTime(0.28 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.44);
    }
  }

  playExplosion(volumeScale = 1): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1, Math.max(0.12, volumeScale));

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 0.55);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.38 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.65);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    sg.gain.setValueAtTime(0.34 * vol, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sg);
    sg.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.4);
  }

  playHit(heavy = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 640 : 980, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 240 : 480, now + 0.055);
    gain.gain.setValueAtTime(heavy ? 0.14 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playKill(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523, 659, 880].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.09, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.19);
    });
  }

  playPickup(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [440, 660].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.11, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.15);
    });
  }

  playBounce(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playDash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);
  }

  playFanfare(victory: boolean): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = victory ? [392, 523, 659, 784] : [330, 294, 247, 196];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.1);
      gain.gain.setValueAtTime(0.14, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.38);
    });
  }
}

export const soundEngine = new SoundEngine();
