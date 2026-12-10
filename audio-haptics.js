/**
 * Synthesizes subtle mechanical watchmaker audio via Web Audio API
 * and triggers gentle haptic feedback where supported.
 */
export function createAudioHaptics() {
  let audioCtx = null;
  let muted = false;
  let lastSectorVibAt = 0;
  let iosSwitchLabel = null;

  function triggerIosTaptic() {
    try {
      if (!document.body) return;
      if (!iosSwitchLabel) {
        iosSwitchLabel = document.createElement('label');
        iosSwitchLabel.setAttribute('aria-hidden', 'true');
        iosSwitchLabel.style.cssText =
          'position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;width:1px;height:1px;overflow:hidden;';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.setAttribute('switch', '');
        input.tabIndex = -1;
        iosSwitchLabel.appendChild(input);
        document.body.appendChild(iosSwitchLabel);
      }
      iosSwitchLabel.click();
    } catch {
      // Ignore if DOM/switch is unavailable
    }
  }

  function ensureContext() {
    if (muted) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function vibrate(pattern) {
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      } else {
        triggerIosTaptic();
      }
    } catch {
      // Ignore environments without vibration support
    }
  }

  function playClickBurst(ctx, startTime, freq, duration, gainPeak) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.45), startTime + duration);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.4, startTime);
    filter.Q.setValueAtTime(2.2, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  function playBrassNote(ctx, startTime, freq, duration, gainPeak) {
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, startTime);
    filter.frequency.exponentialRampToValueAtTime(720, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.25, startTime);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + duration + 0.02);
    subOsc.stop(startTime + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },

    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      return muted;
    },

    toggleMute() {
      muted = !muted;
      if (!muted) {
        ensureContext();
      }
      return muted;
    },

    unlock() {
      ensureContext();
    },

    playTap() {
      vibrate(35);
      const ctx = ensureContext();
      if (!ctx) return;
      playClickBurst(ctx, ctx.currentTime, 660, 0.025, 0.06);
    },

    playRatchetTick(stepIndex = 0) {
      vibrate(25);
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const baseFreq = 920 + Math.min(stepIndex, 6) * 85;
      playClickBurst(ctx, now, baseFreq, 0.032, 0.09);
    },

    playSectorClick() {
      const nowMs = performance.now();
      if (nowMs - lastSectorVibAt >= 65) {
        lastSectorVibAt = nowMs;
        vibrate(22);
      }
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      playClickBurst(ctx, now, 740, 0.024, 0.065);
    },

    playSealComplete() {
      // Reserve ~245ms so the first spin sector click doesn't cancel the seal-lock pattern
      lastSectorVibAt = performance.now() + 180;
      vibrate([45, 35, 95]);
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Warm D-major harmonic brass chord
      const chord = [293.66, 369.99, 440.0, 587.33];
      chord.forEach((freq, idx) => {
        playBrassNote(ctx, now + idx * 0.03, freq, 0.55, 0.065);
      });
    },

    playQuestionLand() {
      vibrate([90, 50, 180]);
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const chord = [440.0, 587.33, 739.99];
      chord.forEach((freq, idx) => {
        playBrassNote(ctx, now + idx * 0.04, freq, 0.65, 0.075);
      });
    },

    playFinale() {
      vibrate([100, 50, 120, 50, 180, 60, 360]);
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Celebratory ascending arpeggio
      const arpeggio = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
      arpeggio.forEach((freq, idx) => {
        const isLast = idx === arpeggio.length - 1;
        playBrassNote(ctx, now + idx * 0.085, freq, isLast ? 0.95 : 0.42, isLast ? 0.085 : 0.065);
      });
    },
  };
}
