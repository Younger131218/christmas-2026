// Zero-stutter OfflineAudioContext Christmas Music Box
// Pre-renders a ~30.6s seamlessly looping stereo AudioBuffer (celesta lead + warm bass chords
// + decaying stereo shimmer reverb) offline, then plays via a single AudioBufferSourceNode (loop=true).

const FREQ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77,
};

const CHORDS = {
  C: ['C3', 'G3', 'E4'],
  G: ['G3', 'D4', 'B3'],
  F: ['F3', 'C4', 'A3'],
  Dm: ['D3', 'A3', 'F4'],
  Am: ['A3', 'E4', 'C4'],
  Em: ['E3', 'B3', 'G4'],
};

// Compact score: "note:beats[:chord]" — 90 beats * 0.34s = 30.6s seamless loop
const SCORE_STR =
  'E5:1:C,E5:1,E5:2:G,E5:1:C,E5:1,E5:2:G,E5:1:C,G5:1,C5:1.5:Em,D5:.5,E5:4:C,' +
  'F5:1:F,F5:1,F5:1.5:F,F5:.5,F5:1:C,E5:1,E5:1:C,E5:.5,E5:.5,E5:1:Dm,D5:1,D5:1:Dm,E5:1,D5:2:G,G5:2:G,' +
  'E5:1:C,E5:1,E5:2:G,E5:1:C,E5:1,E5:2:G,E5:1:C,G5:1,C5:1.5:Em,D5:.5,E5:4:C,' +
  'F5:1:F,F5:1,F5:1.5:F,F5:.5,F5:1:C,E5:1,E5:1:C,E5:.5,E5:.5,G5:1:G,G5:1,F5:1:G,D5:1,C5:3:C,:1,' +
  'G4:1,C5:1:C,C5:.5,D5:.5,C5:.5,B4:.5,A4:1:F,A4:1,A4:1:F,D5:1:Dm,D5:.5,E5:.5,D5:.5,C5:.5,B4:1:G,G4:1,G4:1:G,' +
  'E5:1:C,E5:.5,F5:.5,E5:.5,D5:.5,C5:1:Am,A4:1,G4:.5,G4:.5,A4:1:F,D5:1:G,B4:1:G,C5:3:C,:1';

const BEAT = 0.34;
const TAIL = 2.0;

function celesta(ctx, dst, freq, t, dur, vol) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(1e-4, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.011);
  g.gain.exponentialRampToValueAtTime(vol * 0.3, t + 0.24);
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  g.connect(dst);

  const addOsc = (type, mul, gv, dd) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq * mul, t);
    if (gv < 1) {
      const og = ctx.createGain();
      og.gain.setValueAtTime(gv, t);
      og.gain.exponentialRampToValueAtTime(1e-3, t + dd);
      o.connect(og);
      og.connect(g);
    } else {
      o.connect(g);
    }
    o.start(t);
    o.stop(t + dur + 0.04);
  };

  addOsc('sine', 1, 1, dur);
  addOsc('triangle', 2, 0.16, dur * 0.5);
  addOsc('sine', 3, 0.065, 0.13);
}

export function createMusicBox() {
  let ctx = null;
  let masterGain = null;
  let loopBuffer = null;
  let chimeBuffer = null;
  let sourceNode = null;
  let isPlaying = false;
  let desiredPlaying = false;
  let renderPromise = null;
  let clickLockUntil = 0;
  let usedOffline = false;
  let renderMs = 0;
  let lastError = null;

  const ensureContextSync = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 1e-4;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      try {
        ctx.resume();
      } catch {}
    }
    return true;
  };

  const renderBuffers = () => {
    if (loopBuffer) return Promise.resolve(loopBuffer);
    if (renderPromise) return renderPromise;

    renderPromise = (async () => {
      const t0 = performance.now();
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const sr = 24000;
      const events = SCORE_STR.split(',').map((s) => {
        const [n, b, c] = s.split(':');
        return [n || null, +b, c || null];
      });
      const loopSec = events.reduce((a, e) => a + e[1], 0) * BEAT;
      const loopSamples = Math.round(loopSec * sr);
      const offline = new OAC(2, Math.round((loopSec + TAIL) * sr), sr);
      usedOffline = true;

      const dry = offline.createGain();
      dry.gain.value = 0.8;
      dry.connect(offline.destination);

      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      lp.connect(dry);

      // Fast, lush cross-coupled stereo decaying reverb / shimmer delay
      const revIn = offline.createBiquadFilter();
      revIn.type = 'lowpass';
      revIn.frequency.value = 2300;
      const dL = offline.createDelay(0.6);
      const dR = offline.createDelay(0.6);
      dL.delayTime.value = 0.21;
      dR.delayTime.value = 0.31;
      const fbL = offline.createGain();
      const fbR = offline.createGain();
      fbL.gain.value = 0.34;
      fbR.gain.value = 0.34;
      const merger = offline.createChannelMerger(2);
      const wet = offline.createGain();
      wet.gain.value = 0.26;

      dry.connect(revIn);
      revIn.connect(dL);
      revIn.connect(dR);
      dL.connect(fbL);
      fbL.connect(dR);
      dR.connect(fbR);
      fbR.connect(dL);
      dL.connect(merger, 0, 0);
      dR.connect(merger, 0, 1);
      merger.connect(wet);
      wet.connect(offline.destination);

      let t = 0.02;
      for (const [note, beats, chord] of events) {
        const step = beats * BEAT;
        if (note && FREQ[note]) {
          celesta(offline, dry, FREQ[note], t, Math.max(0.95, step * 1.45), 0.3);
        }
        if (chord && CHORDS[chord]) {
          const dur = Math.max(1.15, step * 1.8);
          CHORDS[chord].forEach((cn, i) => {
            const o = offline.createOscillator();
            const g = offline.createGain();
            const v = i ? 0.065 : 0.11;
            o.type = i ? 'triangle' : 'sine';
            o.frequency.setValueAtTime(FREQ[cn], t);
            g.gain.setValueAtTime(1e-4, t);
            g.gain.linearRampToValueAtTime(v, t + 0.055);
            g.gain.exponentialRampToValueAtTime(v * 0.45, t + dur * 0.55);
            g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
            o.connect(g);
            g.connect(lp);
            o.start(t);
            o.stop(t + dur + 0.04);
          });
        }
        t += step;
      }

      const rendered = await offline.startRendering();
      const seamless = offline.createBuffer(2, loopSamples, sr);
      let peak = 1e-3;
      for (let ch = 0; ch < 2; ch++) {
        const src = rendered.getChannelData(ch);
        const dst = seamless.getChannelData(ch);
        const tailLen = Math.min(src.length - loopSamples, loopSamples);
        for (let i = 0; i < loopSamples; i++) {
          const v = src[i] + (i < tailLen ? src[loopSamples + i] : 0);
          dst[i] = v;
          if (Math.abs(v) > peak) peak = Math.abs(v);
        }
      }
      if (peak > 0.86) {
        const k = 0.86 / peak;
        for (let ch = 0; ch < 2; ch++) {
          const dst = seamless.getChannelData(ch);
          for (let i = 0; i < loopSamples; i++) dst[i] *= k;
        }
      }
      loopBuffer = seamless;

      const chimeCtx = new OAC(1, Math.round(0.6 * sr), sr);
      celesta(chimeCtx, chimeCtx.destination, FREQ.C5, 0.005, 0.55, 0.42);
      chimeBuffer = await chimeCtx.startRendering();
      renderMs = Math.round(performance.now() - t0);
      return loopBuffer;
    })().finally(() => {
      renderPromise = null;
    });

    return renderPromise;
  };

  const stopSource = (immediate) => {
    const src = sourceNode;
    sourceNode = null;
    isPlaying = false;
    if (!src || !ctx) return;
    if (immediate) {
      try {
        src.stop();
        src.disconnect();
      } catch {}
      return;
    }
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(1e-4, masterGain.gain.value), now);
    masterGain.gain.linearRampToValueAtTime(1e-4, now + 0.11);
    setTimeout(() => {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    }, 130);
  };

  const startSource = () => {
    if (!ctx || !loopBuffer) return false;
    stopSource(true);
    const src = ctx.createBufferSource();
    src.buffer = loopBuffer;
    src.loop = true;
    src.connect(masterGain);
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(1e-4, now);
    masterGain.gain.linearRampToValueAtTime(0.75, now + 0.09);
    src.start(now);
    sourceNode = src;
    isPlaying = true;
    return true;
  };

  const playSfx = (rates, gap = 0.06, vol = 0.13) => {
    if (!isPlaying || !ctx || !chimeBuffer) return;
    const base = ctx.currentTime + 0.008;
    rates.forEach((r, i) => {
      const s = ctx.createBufferSource();
      s.buffer = chimeBuffer;
      s.playbackRate.value = r;
      const g = ctx.createGain();
      g.gain.value = vol;
      s.connect(g);
      g.connect(ctx.destination);
      s.start(base + i * gap);
    });
  };

  return {
    prewarm() {
      try {
        renderBuffers().catch(() => {});
      } catch {}
    },
    async toggle() {
      const now = performance.now();
      if (now < clickLockUntil) return desiredPlaying;
      clickLockUntil = now + 220;

      if (desiredPlaying) {
        desiredPlaying = false;
        stopSource(false);
        return false;
      }
      if (!ensureContextSync()) return false;
      desiredPlaying = true;
      try {
        await renderBuffers();
        if (!desiredPlaying) return false;
        if (ctx.state === 'suspended') await ctx.resume();
        return startSource();
      } catch (err) {
        lastError = String(err?.message || err);
        desiredPlaying = false;
        isPlaying = false;
        return false;
      }
    },
    playFireworkChime() {
      const r = [1, 1.25, 1.5, 2][(Math.random() * 4) | 0];
      playSfx([r, r * 1.25], 0.055, 0.12);
    },
    playGiftSparkle() {
      playSfx([1, 1.26, 1.5, 2], 0.07, 0.15);
    },
    playThemeWave() {
      playSfx([0.75, 0.94, 1.12, 1.5, 1.88], 0.05, 0.11);
    },
    getStatus() {
      return {
        isPlaying,
        contextState: ctx ? ctx.state : 'uninitialized',
        usedOfflineAudioContext: usedOffline,
        hasLoopBuffer: Boolean(loopBuffer),
        bufferDurationSec: loopBuffer ? Number(loopBuffer.duration.toFixed(2)) : 0,
        renderMs,
        hasActiveBufferSource: Boolean(sourceNode),
        loopEnabled: Boolean(sourceNode && sourceNode.loop),
        lastError,
      };
    },
  };
}
