// All sound is synthesized with WebAudio — no audio files, no network.
// A tiny step sequencer plays a cheerful plucked loop while running; the
// effects are short oscillator/noise bursts. Nothing starts until the first
// user gesture creates the context, so a silent page load stays silent.
const MELODY = [
  // [midi note, steps] — a bouncy farm tune in C major, two bars.
  [72, 1], [76, 1], [79, 1], [76, 1], [81, 1], [79, 1], [76, 1], [72, 1],
  [74, 1], [77, 1], [81, 1], [77, 1], [79, 1], [77, 1], [74, 1], [67, 2],
];
const BASS = [48, 48, 55, 48, 53, 55, 48, 43];
const STEP_SECONDS = 60 / 132 / 2; // eighth notes at 132 bpm

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let stepIndex = 0;
  let nextStepTime = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function tone({ freq = 440, freqEnd = null, type = 'sine', dur = 0.15, vol = 0.3, when = 0, music = false }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(music ? musicGain : master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.2, vol = 0.3, low = 400 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  function scheduleMusic() {
    if (!ctx || muted) return;
    while (nextStepTime < ctx.currentTime + 0.25) {
      const note = MELODY[stepIndex % MELODY.length];
      const bass = BASS[Math.floor(stepIndex / 2) % BASS.length];
      const when = nextStepTime - ctx.currentTime;
      tone({ freq: midiToFreq(note[0]), type: 'triangle', dur: 0.22, vol: 0.5, when, music: true });
      if (stepIndex % 2 === 0) {
        tone({ freq: midiToFreq(bass), type: 'sine', dur: 0.4, vol: 0.6, when, music: true });
      }
      nextStepTime += STEP_SECONDS * note[1];
      stepIndex += note[1];
    }
  }

  return {
    /** Call from the first user gesture; resumes the context if suspended. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') void ctx.resume();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    startMusic() {
      if (!ensure()) return;
      if (musicTimer !== null) return;
      nextStepTime = ctx.currentTime + 0.05;
      stepIndex = 0;
      musicTimer = window.setInterval(scheduleMusic, 90);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    jump() {
      tone({ freq: 320, freqEnd: 640, type: 'sine', dur: 0.16, vol: 0.35 });
    },
    doubleJump() {
      tone({ freq: 420, freqEnd: 840, type: 'sine', dur: 0.14, vol: 0.3 });
      tone({ freq: 660, freqEnd: 990, type: 'triangle', dur: 0.12, vol: 0.2, when: 0.05 });
    },
    corn(combo) {
      const base = 660 + Math.min(combo, 3) * 110;
      tone({ freq: base, type: 'triangle', dur: 0.1, vol: 0.35 });
      tone({ freq: base * 1.5, type: 'triangle', dur: 0.14, vol: 0.3, when: 0.07 });
    },
    golden() {
      [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.3, when: i * 0.06 }));
    },
    feather() {
      [784, 988, 1175].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.18, vol: 0.25, when: i * 0.07 }));
    },
    hit() {
      noise({ dur: 0.22, vol: 0.5, low: 500 });
      tone({ freq: 160, freqEnd: 60, type: 'sawtooth', dur: 0.25, vol: 0.3 });
    },
    gobble() {
      // The turkey's own alarm call: five quick descending clucks.
      for (let i = 0; i < 5; i += 1) {
        tone({ freq: 520 - i * 60, freqEnd: 300 - i * 40, type: 'square', dur: 0.09, vol: 0.16, when: i * 0.09 });
      }
    },
    knife() {
      tone({ freq: 1400, freqEnd: 300, type: 'sawtooth', dur: 0.28, vol: 0.12 });
    },
    stomp() {
      noise({ dur: 0.08, vol: 0.18, low: 300 });
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.32, when: i * 0.11 }));
    },
    caught() {
      [392, 370, 349, 311].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.32, vol: 0.3, when: i * 0.16 }));
    },
  };
}
