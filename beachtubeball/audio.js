/* Synthesized Web Audio SFX — zero external assets needed */
(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.unlocked = false;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (!this.muted) this.unlock();
      return this.muted;
    }

    _ready() {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
      return true;
    }

    _tone(freqStart, freqEnd, duration, type = 'sine', volume = 0.14, delay = 0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    playBounce(intensity = 0.6) {
      const vol = Math.min(0.16, 0.05 + intensity * 0.1);
      const base = 150 + intensity * 70;
      this._tone(base, base * 1.65, 0.11, 'sine', vol);
    }

    playWall(intensity = 0.6) {
      const vol = Math.min(0.15, 0.05 + intensity * 0.09);
      this._tone(210, 110, 0.08, 'triangle', vol);
    }

    playHit(isSpike = false) {
      if (isSpike) {
        this._tone(320, 620, 0.09, 'triangle', 0.2);
        this._tone(180, 90, 0.13, 'sawtooth', 0.09);
      } else {
        this._tone(260, 410, 0.085, 'sine', 0.16);
      }
    }

    playJump() {
      this._tone(210, 420, 0.12, 'sine', 0.08);
    }

    playOrb() {
      this._tone(520, 260, 0.09, 'sine', 0.1);
      this._tone(740, 380, 0.06, 'triangle', 0.05);
    }

    playOrbHit() {
      this._tone(420, 700, 0.075, 'sine', 0.12);
    }

    playCountdown(isGo = false) {
      if (isGo) {
        this._tone(587.33, 587.33, 0.12, 'triangle', 0.16, 0);
        this._tone(880, 930, 0.24, 'triangle', 0.18, 0.08);
      } else {
        this._tone(440, 415, 0.13, 'triangle', 0.13);
      }
    }

    playScore() {
      this._tone(523.25, 523.25, 0.12, 'triangle', 0.16, 0);
      this._tone(659.25, 659.25, 0.12, 'triangle', 0.16, 0.09);
      this._tone(783.99, 783.99, 0.22, 'triangle', 0.18, 0.18);
    }

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._tone(n, n, i === notes.length - 1 ? 0.36 : 0.13, 'triangle', 0.17, i * 0.11);
      });
    }
  }

  window.SoundEngine = SoundEngine;
})();
