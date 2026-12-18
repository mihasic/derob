import type { AspirationType, HornType } from '../data/types';

/**
 * Procedural Web Audio Engine & SFX Synthesizer:
 * Zero external audio dependency, continuous RPM-coupled harmonics,
 * turbo/supercharger induction, nitro jet, tire drift screech, horn, blinkers, siren & UI chimes.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private whistleOsc: OscillatorNode | null = null;
  private whistleGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private hornOsc: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private masterVol = 0.55;
  private engineVol = 0.6;
  private sfxVol = 0.7;
  private unlocked = false;

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;
      this.masterGain.connect(this.ctx.destination);

      // Engine synth (sawtooth + triangle sub-octave through low-pass filter)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();

      // Turbo/Supercharger whine oscillator
      this.whistleOsc = this.ctx.createOscillator();
      this.whistleOsc.type = 'sine';
      this.whistleOsc.frequency.value = 600;
      this.whistleGain = this.ctx.createGain();
      this.whistleGain.gain.value = 0;
      this.whistleOsc.connect(this.whistleGain);
      this.whistleGain.connect(this.masterGain);
      this.whistleOsc.start();

      // Police siren
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 680;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      // Horn
      this.hornOsc = this.ctx.createOscillator();
      this.hornOsc.type = 'sawtooth';
      this.hornOsc.frequency.value = 410;
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornOsc.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);
      this.hornOsc.start();

      this.unlocked = true;
    } catch {
      // Headless environments without audio device safely ignore
    }
  }

  setVolumes(master: number, engine: number, sfx: number) {
    this.masterVol = master;
    this.engineVol = engine;
    this.sfxVol = sfx;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(master, this.ctx.currentTime, 0.05);
    }
  }

  updateDrivingAudio(
    timeSec: number,
    isDriving: boolean,
    rpm: number,
    isBoosting: boolean,
    aspiration: AspirationType,
    sirenOn: boolean,
    hornPressed: boolean,
    hornType: HornType,
  ) {
    if (!this.unlocked || !this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (!isDriving) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      this.whistleGain?.gain.setTargetAtTime(0, now, 0.1);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.1);
      this.hornGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const rpmNorm = Math.max(0, Math.min(1, (rpm - 800) / 7200));
    const baseFreq = 46 + rpmNorm * 165 + (isBoosting ? 24 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(240 + rpmNorm * 1600 + (isBoosting ? 600 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime((0.06 + rpmNorm * 0.10) * this.engineVol, now, 0.05);

    // Forced induction / nitro whistle
    if (this.whistleOsc && this.whistleGain) {
      const wantWhine = aspiration !== 'na' || isBoosting;
      const whineVol = wantWhine ? (isBoosting ? 0.055 : 0.025) * rpmNorm * this.engineVol : 0;
      this.whistleOsc.frequency.setTargetAtTime(aspiration === 'supercharger' ? 750 + rpmNorm * 1400 : 1200 + rpmNorm * 2000, now, 0.05);
      this.whistleGain.gain.setTargetAtTime(whineVol, now, 0.06);
    }

    // Police wail siren
    if (this.sirenOsc && this.sirenGain) {
      if (sirenOn) {
        const wail = 650 + Math.sin(timeSec * 5.2) * 240;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(0.065 * this.sfxVol, now, 0.05);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.05);
      }
    }

    // Horn
    if (this.hornOsc && this.hornGain) {
      if (hornPressed) {
        const freq =
          hornType === 'airhorn' ? 195 : hornType === 'sport' ? 520 : hornType === 'classic' ? 440 + Math.sin(timeSec * 22) * 80 : 390;
        this.hornOsc.frequency.setTargetAtTime(freq, now, 0.02);
        this.hornGain.gain.setTargetAtTime(0.09 * this.sfxVol, now, 0.02);
      } else {
        this.hornGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }
  }

  playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', gainLevel = 0.12) {
    if (!this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(gainLevel * this.sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCashChime() {
    this.playTone(880, 0.09, 'triangle', 0.1);
    setTimeout(() => this.playTone(1318, 0.14, 'triangle', 0.1), 70);
  }

  playCheckpointChime() {
    this.playTone(660, 0.08, 'sine', 0.11);
    setTimeout(() => this.playTone(990, 0.12, 'sine', 0.11), 65);
  }

  playCountdownBeep(go = false) {
    this.playTone(go ? 1046 : 523, go ? 0.32 : 0.14, 'triangle', 0.15);
  }

  playCatMeow() {
    if (!this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.32);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * this.sfxVol, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }
}
