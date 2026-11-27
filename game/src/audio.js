// Procedural sound only: every effect is a few oscillators shaped by WebAudio, no audio
// files, no network. Sound starts on the first user gesture (browsers demand it) and a
// mute toggle (M) survives the session.

export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  /** A tiny autumn walking bass, in A minor, that plays under the run. */
  const BASS_LINE = [110, 0, 130.81, 0, 98, 0, 123.47, 0, 110, 0, 146.83, 0, 164.81, 146.83, 130.81, 123.47];

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(frequency, duration, type, volume, when = 0, slideTo = 0) {
    const audio = ensure();
    if (audio === null || muted) return;
    const start = audio.currentTime + when;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo > 0) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function noise(duration, volume, when = 0, lowpass = 1200) {
    const audio = ensure();
    if (audio === null || muted) return;
    const start = audio.currentTime + when;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(start);
  }

  function startMusic() {
    if (musicTimer !== null || ensure() === null) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const note = BASS_LINE[musicStep % BASS_LINE.length];
      musicStep += 1;
      if (note > 0) tone(note, 0.22, 'triangle', 0.055);
      if (musicStep % 4 === 1) noise(0.05, 0.02, 0, 3000);
    }, 190);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    jump() {
      tone(320, 0.16, 'sine', 0.16, 0, 640);
    },
    doubleJump() {
      tone(420, 0.14, 'sine', 0.14, 0, 840);
    },
    land() {
      noise(0.07, 0.1, 0, 700);
    },
    pickup(kind) {
      if (kind === 'pie') {
        tone(523, 0.1, 'triangle', 0.16);
        tone(659, 0.1, 'triangle', 0.16, 0.07);
        tone(784, 0.18, 'triangle', 0.18, 0.14);
      } else if (kind === 'feather') {
        tone(880, 0.09, 'sine', 0.14);
        tone(1174, 0.16, 'sine', 0.14, 0.06);
      } else {
        tone(740, 0.08, 'sine', 0.13);
        tone(988, 0.12, 'sine', 0.13, 0.05);
      }
    },
    stumble() {
      // A squawk: two fast descending buzzes over a thud.
      tone(900, 0.12, 'sawtooth', 0.14, 0, 300);
      tone(700, 0.14, 'sawtooth', 0.12, 0.1, 220);
      noise(0.18, 0.2, 0, 500);
    },
    caught() {
      tone(392, 0.22, 'triangle', 0.18);
      tone(311, 0.22, 'triangle', 0.18, 0.2);
      tone(233, 0.5, 'triangle', 0.2, 0.4);
      noise(0.3, 0.12, 0.1, 400);
    },
    escaped() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((note, index) => tone(note, 0.22, 'triangle', 0.16, index * 0.13));
    },
    gobble() {
      tone(300, 0.09, 'square', 0.07, 0, 180);
      tone(300, 0.09, 'square', 0.07, 0.12, 180);
      tone(380, 0.16, 'square', 0.08, 0.24, 220);
    },
    startMusic,
    stopMusic,
  };
}
