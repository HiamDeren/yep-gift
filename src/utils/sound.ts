/**
 * Every sound is synthesized with Web Audio, so there are no files to load at the venue.
 * Each one takes the output node and a start time, which also lets them be rendered offline.
 */

const SPIN_SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

interface Note {
  freq: number;
  at: number;
  length: number;
  volume: number;
  type?: OscillatorType;
  /** Glides to this frequency by the end of the note. */
  slideTo?: number;
}

function playNote(out: AudioNode, { freq, at, length, volume, type = 'sine', slideTo }: Note) {
  const osc = out.context.createOscillator();
  const gain = out.context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** Xylophone: a clean tone plus a short bright overtone for the mallet hit. */
function playMallet(out: AudioNode, freq: number, at: number, volume: number) {
  playNote(out, { freq, at, length: 0.3, volume });
  playNote(out, { freq: freq * 4, at, length: 0.07, volume: volume * 0.35 });
}

/** Trumpet-like stab: slightly detuned saws through a filter that opens and closes. */
function playBrass(out: AudioNode, freqs: number[], at: number, length: number, volume: number) {
  const ctx = out.context;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(700, at);
  filter.frequency.exponentialRampToValueAtTime(3600, at + 0.06);
  filter.frequency.exponentialRampToValueAtTime(1200, at + length);
  filter.connect(out);
  for (const freq of freqs) {
    for (const detune of [0.997, 1.003]) {
      playNote(filter, { freq: freq * detune, at, length, volume, type: 'sawtooth' });
    }
  }
}

const buffers = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

function cachedBuffer(
  ctx: BaseAudioContext,
  name: string,
  seconds: number,
  fill: (data: Float32Array, rate: number) => void
): AudioBuffer {
  const cache = buffers.get(ctx) ?? new Map<string, AudioBuffer>();
  buffers.set(ctx, cache);
  let buffer = cache.get(name);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
    fill(buffer.getChannelData(0), ctx.sampleRate);
    cache.set(name, buffer);
  }
  return buffer;
}

function playNoise(
  out: AudioNode,
  buffer: AudioBuffer,
  at: number,
  filterType: BiquadFilterType,
  frequency: number,
  volume: number
) {
  const ctx = out.context;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = filterType;
  filter.frequency.value = frequency;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(out);
  source.start(at);
}

/** A crowd is a few hundred claps at random moments, thinning out towards the end. */
const applauseBuffer = (ctx: BaseAudioContext) =>
  cachedBuffer(ctx, 'applause', 3.2, (data, rate) => {
    for (let i = 0; i < 420; i++) {
      const start = Math.floor(Math.random() ** 1.5 * 2.9 * rate);
      const loudness = (0.25 + Math.random() * 0.75) * (1 - start / data.length);
      const decay = rate * (0.004 + Math.random() * 0.008);
      const end = Math.min(data.length, start + Math.floor(decay * 6));
      for (let s = start; s < end; s++) {
        data[s] += (Math.random() * 2 - 1) * loudness * Math.exp(-(s - start) / decay);
      }
    }
  });

const cymbalBuffer = (ctx: BaseAudioContext) =>
  cachedBuffer(ctx, 'cymbal', 1.8, (data, rate) => {
    for (let s = 0; s < data.length; s++) {
      data[s] = (Math.random() * 2 - 1) * Math.exp(-s / (rate * 0.4));
    }
  });

const drumBuffer = (ctx: BaseAudioContext) =>
  cachedBuffer(ctx, 'drum', 0.12, (data, rate) => {
    for (let s = 0; s < data.length; s++) {
      data[s] = (Math.random() * 2 - 1) * Math.exp(-s / (rate * 0.022));
    }
  });

export const sounds = {
  /** Slide whistle going up when the wheel starts. */
  start(out: AudioNode, at: number) {
    playNote(out, { freq: 420, slideTo: 1500, at, length: 0.42, volume: 0.45, type: 'triangle' });
  },

  /** One step of the spin: the melody climbs and the snare gets louder as it slows down. */
  tick(out: AudioNode, at: number, step: number, progress: number) {
    const note = SPIN_SCALE[(step * 3) % SPIN_SCALE.length] * (progress > 0.7 ? 2 ** (3 / 12) : 1);
    playMallet(out, note, at, 0.2 + progress * 0.2);
    playNoise(out, drumBuffer(out.context), at, 'bandpass', 1900, 0.2 + progress * 1.1);
  },

  /** "Ta ta ta taaa", cymbal, sparkle and a cheering room. */
  win(out: AudioNode, at: number) {
    playBrass(out, [392, 523.25], at, 0.13, 0.07);
    playBrass(out, [392, 523.25], at + 0.15, 0.13, 0.07);
    playBrass(out, [440, 587.33], at + 0.3, 0.13, 0.07);
    playBrass(out, [523.25, 659.25, 783.99], at + 0.45, 1.1, 0.075);
    playNote(out, { freq: 130.81, at: at + 0.45, length: 0.5, volume: 0.3, slideTo: 55 });
    playNoise(out, cymbalBuffer(out.context), at + 0.45, 'highpass', 5200, 0.22);
    [1046.5, 1318.51, 1567.98, 2093, 2637].forEach((freq, i) =>
      playMallet(out, freq, at + 0.62 + i * 0.075, 0.11)
    );
    playNoise(out, applauseBuffer(out.context), at + 0.55, 'bandpass', 1500, 1.1);
  },

  /** Cheerful "cha-ching" and a short clap when the gift is handed over. */
  given(out: AudioNode, at: number) {
    [783.99, 1046.5, 1318.51].forEach((freq, i) => playMallet(out, freq, at + i * 0.07, 0.2));
    playNote(out, { freq: 2093, at: at + 0.22, length: 0.55, volume: 0.14 });
    playNote(out, { freq: 2637, at: at + 0.28, length: 0.6, volume: 0.14 });
    playNoise(out, applauseBuffer(out.context), at + 0.2, 'bandpass', 1500, 0.6);
  },

  /** Rubber "boing" going down for undo and for going back without giving. */
  back(out: AudioNode, at: number) {
    playNote(out, { freq: 520, slideTo: 200, at, length: 0.22, volume: 0.2, type: 'triangle' });
    playNote(out, { freq: 330, slideTo: 130, at: at + 0.16, length: 0.3, volume: 0.2, type: 'triangle' });
  },

  /** Two quick pops when a typed number matches a person. */
  match(out: AudioNode, at: number) {
    playNote(out, { freq: 500, slideTo: 950, at, length: 0.09, volume: 0.2 });
    playNote(out, { freq: 750, slideTo: 1400, at: at + 0.1, length: 0.11, volume: 0.2 });
  },
};

/** Keeps overlapping sounds from distorting on loud venue speakers. */
export function createMaster(ctx: BaseAudioContext): GainNode {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  const output = ctx.createGain();
  limiter.threshold.value = -10;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  // The limiter adds its own make-up gain, so leave headroom after it.
  output.gain.value = 0.75;
  master.connect(limiter).connect(output).connect(ctx.destination);
  return master;
}

class SoundEffects {
  private master: GainNode | null = null;
  private enabled = true;

  /** Muting also silences whatever is still playing, such as the applause. */
  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.master) this.master.gain.value = enabled ? 1 : 0;
  }

  private run(sound: (out: AudioNode, at: number) => void) {
    if (!this.enabled) return;
    try {
      this.master ??= createMaster(new AudioContext());
      const ctx = this.master.context as AudioContext;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      sound(this.master, ctx.currentTime + 0.01);
    } catch {
      // No audio device: the draw itself must still work.
    }
  }

  start = () => this.run(sounds.start);
  tick = (step: number, progress: number) =>
    this.run((out, at) => sounds.tick(out, at, step, progress));
  win = () => this.run(sounds.win);
  given = () => this.run(sounds.given);
  back = () => this.run(sounds.back);
  match = () => this.run(sounds.match);
}

export const soundFx = new SoundEffects();
