(function (globalScope) {
  "use strict";

  const ns = (globalScope.NeonDefender = globalScope.NeonDefender || {});

  function createSoundEngine(options) {
    const opts = options || {};
    let enabled = opts.enabled !== undefined ? Boolean(opts.enabled) : true;
    let ctx = null;

    function getContext() {
      if (!enabled) {
        return null;
      }
      if (ctx) {
        if (ctx.state === "suspended" && typeof ctx.resume === "function") {
          try {
            ctx.resume();
          } catch (_err) {
            // Ignore autoplay restriction errors.
          }
        }
        return ctx;
      }
      const AudioCtx =
        opts.AudioContextClass || globalScope.AudioContext || globalScope.webkitAudioContext;
      if (typeof AudioCtx !== "function") {
        return null;
      }
      try {
        ctx = new AudioCtx();
        return ctx;
      } catch (_err) {
        return null;
      }
    }

    function playTone(freqStart, freqEnd, durationSec, type, gainPeak) {
      const audioCtx = getContext();
      if (!audioCtx) {
        return false;
      }
      try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freqStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);

        gain.gain.setValueAtTime(gainPeak || 0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + durationSec);
        return true;
      } catch (_err) {
        return false;
      }
    }

    return {
      isEnabled: () => enabled,
      setEnabled: (value) => {
        enabled = Boolean(value);
        return enabled;
      },
      toggle: () => {
        enabled = !enabled;
        return enabled;
      },
      playShoot: () => playTone(680, 260, 0.08, "triangle", 0.06),
      playHit: () => playTone(320, 140, 0.07, "square", 0.05),
      playExplosion: () => playTone(190, 48, 0.22, "sawtooth", 0.1),
      playBonus: () => playTone(440, 880, 0.16, "sine", 0.08),
      playEmp: () => playTone(920, 90, 0.32, "sawtooth", 0.11),
      playDamage: () => playTone(150, 55, 0.2, "square", 0.1),
      playBoss: () => playTone(120, 240, 0.35, "sawtooth", 0.09),
      playGameOver: () => playTone(300, 65, 0.45, "sawtooth", 0.1),
    };
  }

  ns.createSoundEngine = createSoundEngine;
})(typeof window !== "undefined" ? window : globalThis);
