let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.06,
  endFreq?: number,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playDiveStart(enabled: boolean) {
  if (!enabled) return;
  playTone(320, 0.22, 'sine', 0.07, 150, 0);
  playTone(480, 0.16, 'triangle', 0.04, 240, 0.08);
}

export function playTick(enabled: boolean, urgent = false) {
  if (!enabled) return;
  playTone(urgent ? 720 : 520, 0.055, 'sine', urgent ? 0.05 : 0.025, urgent ? 600 : 440);
}

export function playSubmit(enabled: boolean) {
  if (!enabled) return;
  playTone(280, 0.14, 'sine', 0.05, 520, 0);
}

export function playRoundResult(enabled: boolean, depth: number, isValid: boolean) {
  if (!enabled) return;
  if (!isValid || depth <= 0) {
    playTone(210, 0.22, 'triangle', 0.06, 110, 0);
    playTone(150, 0.25, 'sine', 0.05, 90, 0.1);
    return;
  }

  if (depth >= 850) {
    // Glowing rare chime
    playTone(523.25, 0.22, 'sine', 0.07, undefined, 0);
    playTone(659.25, 0.22, 'sine', 0.07, undefined, 0.09);
    playTone(783.99, 0.28, 'sine', 0.07, undefined, 0.18);
    playTone(1046.5, 0.45, 'triangle', 0.06, undefined, 0.28);
  } else if (depth >= 650) {
    playTone(440, 0.18, 'sine', 0.065, undefined, 0);
    playTone(554.37, 0.2, 'sine', 0.065, undefined, 0.09);
    playTone(659.25, 0.34, 'sine', 0.06, undefined, 0.18);
  } else if (depth >= 400) {
    playTone(392, 0.18, 'sine', 0.06, undefined, 0);
    playTone(523.25, 0.26, 'sine', 0.06, undefined, 0.1);
  } else {
    playTone(330, 0.16, 'sine', 0.05, 290, 0);
  }
}

export function playDiveComplete(enabled: boolean) {
  if (!enabled) return;
  playTone(392, 0.22, 'sine', 0.06, undefined, 0);
  playTone(493.88, 0.22, 'sine', 0.06, undefined, 0.11);
  playTone(587.33, 0.24, 'sine', 0.06, undefined, 0.22);
  playTone(783.99, 0.5, 'triangle', 0.055, undefined, 0.34);
}
