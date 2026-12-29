/**
 * Bespoke Web Audio API acoustic UI sound engine.
 * Synthesizes calm, soft, velvety, non-harsh micro-interactions inspired by
 * damped glass, muted ceramic pebbles, and soft felt acoustics.
 * Zero external audio files, zero music/melodies, zero third-party licenses.
 */

export type SoundEffectType =
  | 'tap'
  | 'nav'
  | 'toggleOn'
  | 'toggleOff'
  | 'open'
  | 'close'
  | 'chime'
  | 'success'
  | 'error';

const SOUND_ENABLED_STORAGE_KEY = 'heaven_sound_effects_enabled';
const MIN_REPEAT_MS = 38;

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let reverbSend: GainNode | null = null;
let warmFilter: BiquadFilterNode | null = null;
let lastPlayedAt = 0;
let lastSoundType: SoundEffectType | null = null;
let cachedEnabled: boolean | null = null;
let listenersInstalled = false;

function readStoredEnabled(): boolean {
  if (cachedEnabled !== null) return cachedEnabled;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
    if (raw === '0' || raw === 'false') {
      cachedEnabled = false;
      return false;
    }
    if (raw === '1' || raw === 'true') {
      cachedEnabled = true;
      return true;
    }
  } catch {
    // Ignore storage access errors
  }
  cachedEnabled = true;
  return true;
}

export function isSoundEffectsEnabled(): boolean {
  return readStoredEnabled();
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  cachedEnabled = Boolean(enabled);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SOUND_ENABLED_STORAGE_KEY, cachedEnabled ? '1' : '0');
    } catch {
      // Ignore storage access errors
    }
    window.dispatchEvent(
      new CustomEvent('heaven-sound-pref-change', { detail: { enabled: cachedEnabled } })
    );
  }
}

/**
 * Generates a tiny, darkened, ultra-smooth stereo room impulse response
 * so pure sine droplets have a natural airy space instead of sounding dry.
 */
function createAirImpulse(ctx: AudioContext): AudioBuffer {
  const durationSec = 0.36;
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lpState = 0;
    for (let i = 0; i < length; i += 1) {
      const progress = i / length;
      // Smooth fade-in to avoid pre-ringing, gentle exponential tail
      const env = Math.min(1, i / (sampleRate * 0.012)) * Math.pow(1 - progress, 3.2);
      const white = Math.random() * 2 - 1;
      // Heavy one-pole low-pass so the air tail is silky and completely hiss-free
      lpState = lpState + 0.14 * (white - lpState);
      data[i] = lpState * env;
    }
  }

  return buffer;
}

function ensureAudioGraph(): {
  ctx: AudioContext;
  dry: BiquadFilterNode;
  wet: GainNode;
} | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctx();

      // Loud, clear master bus (~2x perceived volume) with soft analog-style limiting
      masterBus = audioCtx.createGain();
      masterBus.gain.value = 3.8;

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -2;
      compressor.knee.value = 10;
      compressor.ratio.value = 10;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.11;

      // Soft tanh saturation safety stage prevents digital crackling even on loud peaks
      const softClipper = audioCtx.createWaveShaper();
      const curveSize = 1024;
      const curve = new Float32Array(curveSize);
      for (let i = 0; i < curveSize; i += 1) {
        const x = (i * 2) / curveSize - 1;
        curve[i] = Math.tanh(x * 1.35) / Math.tanh(1.35);
      }
      softClipper.curve = curve;
      softClipper.oversample = '2x';

      warmFilter = audioCtx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 3800;
      warmFilter.Q.value = 0.65;

      // Subtle spatial air send (procedurally generated impulse)
      reverbSend = audioCtx.createGain();
      reverbSend.gain.value = 0.2;

      const convolver = audioCtx.createConvolver();
      convolver.buffer = createAirImpulse(audioCtx);

      const reverbTone = audioCtx.createBiquadFilter();
      reverbTone.type = 'lowpass';
      reverbTone.frequency.value = 1400;

      warmFilter.connect(masterBus);
      reverbSend.connect(convolver);
      convolver.connect(reverbTone);
      reverbTone.connect(masterBus);

      masterBus.connect(compressor);
      compressor.connect(softClipper);
      softClipper.connect(audioCtx.destination);
    } catch {
      return null;
    }
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Browser may block resume until a direct user gesture
    });
  }

  if (!warmFilter || !reverbSend) return null;
  return { ctx: audioCtx, dry: warmFilter, wet: reverbSend };
}

/**
 * Plays a single velvety sine voice with zero-click attack and gentle decay.
 */
function playVelvetVoice(
  graph: { ctx: AudioContext; dry: BiquadFilterNode; wet: GainNode },
  opts: {
    startFreq: number;
    endFreq?: number;
    startTime: number;
    attack?: number;
    duration: number;
    peakGain: number;
    wetAmount?: number;
    filterCutoff?: number;
  }
): void {
  const { ctx, dry, wet } = graph;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  const localFilter = ctx.createBiquadFilter();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(40, opts.startFreq), opts.startTime);
  if (opts.endFreq && opts.endFreq !== opts.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.endFreq),
      opts.startTime + opts.duration * 0.9
    );
  }

  localFilter.type = 'lowpass';
  localFilter.frequency.setValueAtTime(opts.filterCutoff ?? 1600, opts.startTime);
  localFilter.Q.value = 0.55;

  const attack = Math.min(opts.attack ?? 0.008, opts.duration * 0.35);
  env.gain.setValueAtTime(0.0001, opts.startTime);
  env.gain.linearRampToValueAtTime(opts.peakGain, opts.startTime + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

  osc.connect(localFilter);
  localFilter.connect(env);
  env.connect(dry);

  const wetLevel = opts.wetAmount ?? 0.22;
  if (wetLevel > 0) {
    const send = ctx.createGain();
    send.gain.value = wetLevel;
    env.connect(send);
    send.connect(wet);
  }

  osc.start(opts.startTime);
  osc.stop(opts.startTime + opts.duration + 0.03);
}

/**
 * Adds a subtle, muted felt transient (soft physical touch) without any hiss or harshness.
 */
function playSoftBodyThump(
  graph: { ctx: AudioContext; dry: BiquadFilterNode; wet: GainNode },
  startTime: number,
  startFreq: number,
  endFreq: number,
  peakGain: number,
  duration: number
): void {
  playVelvetVoice(graph, {
    startFreq,
    endFreq,
    startTime,
    attack: 0.005,
    duration,
    peakGain,
    wetAmount: 0.06,
    filterCutoff: 520,
  });
}

export function playSound(type: SoundEffectType = 'tap', options?: { force?: boolean }): void {
  if (!options?.force && !readStoredEnabled()) return;

  const nowMs = Date.now();
  if (lastSoundType === type && nowMs - lastPlayedAt < MIN_REPEAT_MS) {
    return;
  }
  lastPlayedAt = nowMs;
  lastSoundType = type;

  const graph = ensureAudioGraph();
  if (!graph) return;

  try {
    const t = graph.ctx.currentTime + 0.002;

    switch (type) {
      case 'tap':
        // Clean ceramic droplet tap — loud, crystal clear, zero clipping or speaker pop
        playVelvetVoice(graph, {
          startFreq: 540,
          endFreq: 420,
          startTime: t,
          attack: 0.006,
          duration: 0.092,
          peakGain: 0.34,
          wetAmount: 0.2,
          filterCutoff: 2400,
        });
        playVelvetVoice(graph, {
          startFreq: 1080,
          endFreq: 880,
          startTime: t,
          attack: 0.005,
          duration: 0.06,
          peakGain: 0.08,
          wetAmount: 0.24,
          filterCutoff: 2900,
        });
        break;

      case 'nav':
        // Frosted glass breath — effortless upward glide for switching tabs/pages
        playVelvetVoice(graph, {
          startFreq: 285,
          endFreq: 382,
          startTime: t,
          attack: 0.01,
          duration: 0.115,
          peakGain: 0.26,
          wetAmount: 0.28,
          filterCutoff: 1550,
        });
        playVelvetVoice(graph, {
          startFreq: 570,
          endFreq: 764,
          startTime: t + 0.004,
          attack: 0.012,
          duration: 0.09,
          peakGain: 0.06,
          wetAmount: 0.35,
          filterCutoff: 1800,
        });
        break;

      case 'toggleOn':
        // Soft bamboo lift — calm rising tactile switch feel
        playVelvetVoice(graph, {
          startFreq: 345,
          endFreq: 510,
          startTime: t,
          attack: 0.008,
          duration: 0.115,
          peakGain: 0.28,
          wetAmount: 0.26,
          filterCutoff: 1700,
        });
        break;

      case 'toggleOff':
        // Soft bamboo rest — gentle downward settle
        playVelvetVoice(graph, {
          startFreq: 440,
          endFreq: 300,
          startTime: t,
          attack: 0.008,
          duration: 0.105,
          peakGain: 0.26,
          wetAmount: 0.22,
          filterCutoff: 1400,
        });
        break;

      case 'open':
        // Airy cushion bloom — soft floating sheet opening
        playVelvetVoice(graph, {
          startFreq: 262,
          endFreq: 396,
          startTime: t,
          attack: 0.015,
          duration: 0.155,
          peakGain: 0.25,
          wetAmount: 0.4,
          filterCutoff: 1450,
        });
        playVelvetVoice(graph, {
          startFreq: 524,
          endFreq: 590,
          startTime: t + 0.01,
          attack: 0.016,
          duration: 0.125,
          peakGain: 0.07,
          wetAmount: 0.46,
          filterCutoff: 1750,
        });
        break;

      case 'close':
        // Gentle silk settle — quiet, calming close/back gesture
        playVelvetVoice(graph, {
          startFreq: 365,
          endFreq: 235,
          startTime: t,
          attack: 0.008,
          duration: 0.11,
          peakGain: 0.24,
          wetAmount: 0.26,
          filterCutoff: 1200,
        });
        break;

      case 'chime':
        // Pure glass droplet — single resonant tactile tone for primary actions (not a melody)
        playVelvetVoice(graph, {
          startFreq: 528,
          endFreq: 524,
          startTime: t,
          attack: 0.009,
          duration: 0.22,
          peakGain: 0.3,
          wetAmount: 0.42,
          filterCutoff: 2100,
        });
        playVelvetVoice(graph, {
          startFreq: 1056,
          endFreq: 1050,
          startTime: t,
          attack: 0.007,
          duration: 0.12,
          peakGain: 0.055,
          wetAmount: 0.48,
          filterCutoff: 2200,
        });
        break;

      case 'success':
        // Calm pearl bloom — warm soft resonant tone with subtle airy fifth halo (not a jingle)
        playVelvetVoice(graph, {
          startFreq: 396,
          endFreq: 394,
          startTime: t,
          attack: 0.012,
          duration: 0.27,
          peakGain: 0.28,
          wetAmount: 0.44,
          filterCutoff: 1850,
        });
        playVelvetVoice(graph, {
          startFreq: 594,
          endFreq: 592,
          startTime: t + 0.02,
          attack: 0.016,
          duration: 0.25,
          peakGain: 0.11,
          wetAmount: 0.48,
          filterCutoff: 1950,
        });
        break;

      case 'error':
        // Damped felt thud — calm low muted pulse, never harsh or startling
        playVelvetVoice(graph, {
          startFreq: 180,
          endFreq: 136,
          startTime: t,
          attack: 0.01,
          duration: 0.15,
          peakGain: 0.32,
          wetAmount: 0.18,
          filterCutoff: 620,
        });
        break;
    }
  } catch {
    // Never break UI interactions if Web Audio throws
  }
}

function classifyInteractiveElement(el: HTMLElement): SoundEffectType | null {
  const explicit = el.getAttribute('data-sound');
  if (explicit === 'none') return null;
  if (
    explicit === 'tap' ||
    explicit === 'nav' ||
    explicit === 'toggleOn' ||
    explicit === 'toggleOff' ||
    explicit === 'open' ||
    explicit === 'close' ||
    explicit === 'chime' ||
    explicit === 'success' ||
    explicit === 'error'
  ) {
    return explicit;
  }

  if (
    (el as HTMLButtonElement).disabled ||
    el.getAttribute('aria-disabled') === 'true'
  ) {
    return null;
  }

  if (el.tagName === 'INPUT') {
    const input = el as HTMLInputElement;
    if (input.type === 'checkbox') {
      return input.checked ? 'toggleOn' : 'toggleOff';
    }
    if (input.type === 'radio') {
      return 'toggleOn';
    }
    return null;
  }

  const role = el.getAttribute('role') ?? '';
  if (role === 'switch' || el.hasAttribute('aria-pressed')) {
    const current =
      el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed');
    return current === 'true' ? 'toggleOff' : 'toggleOn';
  }

  if (el.closest('nav[aria-label="Primary marketplace navigation"]')) {
    return 'nav';
  }

  const label = (
    el.getAttribute('aria-label') ||
    el.textContent ||
    ''
  )
    .trim()
    .toLowerCase();

  if (
    label === 'close' ||
    label.startsWith('close ') ||
    label === 'cancel' ||
    label.startsWith('cancel ') ||
    label === 'go back' ||
    label === 'back' ||
    label.startsWith('back to ')
  ) {
    return 'close';
  }

  if (
    label === 'get' ||
    label.startsWith('get ') ||
    label === 'publish' ||
    label === 'post review' ||
    label === 'update review' ||
    label === 'submit report'
  ) {
    return 'chime';
  }

  if (
    label === 'delete' ||
    label.startsWith('delete ') ||
    label === 'confirm delete' ||
    label === 'remove' ||
    label === 'sign out'
  ) {
    return 'error';
  }

  return 'tap';
}

/**
 * Installs a single global delegated click listener so every interactive control
 * produces smooth, synthesized acoustic feedback automatically.
 */
export function installGlobalInteractionFeedback(): () => void {
  if (typeof window === 'undefined' || listenersInstalled) {
    return () => {};
  }
  listenersInstalled = true;

  const handleClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const interactive = target.closest(
      'button, a[href], [role="button"], [role="switch"], [role="tab"], [role="menuitem"], [role="radio"], summary, input[type="checkbox"], input[type="radio"]'
    );
    if (!(interactive instanceof HTMLElement)) return;

    const sound = classifyInteractiveElement(interactive);
    if (sound) {
      playSound(sound);
    }
  };

  const handlePopState = () => {
    playSound('nav');
  };

  window.addEventListener('click', handleClick, true);
  window.addEventListener('popstate', handlePopState);

  return () => {
    window.removeEventListener('click', handleClick, true);
    window.removeEventListener('popstate', handlePopState);
    listenersInstalled = false;
  };
}
