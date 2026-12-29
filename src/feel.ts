/** Sound and haptics. Routine cues are quiet and rewards stand out. Both can be turned off. */
import type { Prefs } from './save';
import type { Cue } from './types';

interface Note { hz: number; at: number; for: number; loud: number; wave?: OscillatorType; to?: number }
const chime = (hz: number, at = 0, loud = 0.1, length = 0.5): Note => ({ hz, at, for: length, loud, wave: 'sine' });

const SOUNDS: Record<Cue, Note[]> = {
  hand:   [{ hz: 190, at: 0, for: 0.06, loud: 0.05, wave: 'triangle', to: 130 }],
  tap:    [{ hz: 320, at: 0, for: 0.04, loud: 0.035, wave: 'triangle' }],
  habit:  [{ hz: 260, at: 0, for: 0.09, loud: 0.06, wave: 'triangle', to: 200 }],
  full:   [{ hz: 250, at: 0, for: 0.14, loud: 0.05, wave: 'triangle', to: 170 }],
  count:  [chime(880, 0, 0.04, 0.12), chime(1108, 0.08, 0.04, 0.12)],
  arrive: [chime(392, 0, 0.07, 0.25), chime(523, 0.1, 0.07, 0.35)],
  built:  [{ hz: 147, at: 0, for: 0.12, loud: 0.12, wave: 'triangle' }, chime(440, 0.08, 0.08), chime(659, 0.16, 0.08, 0.6)],
  first:  [chime(784, 0, 0.07, 0.3), chime(988, 0.09, 0.07, 0.3), chime(1319, 0.18, 0.08, 0.9)],
  reveal: [chime(330, 0, 0.06, 0.6), chime(494, 0.12, 0.06, 0.8)],
  lamp:   [{ hz: 180, at: 0, for: 0.3, loud: 0.06, wave: 'sine', to: 360 }],
  out:    [{ hz: 300, at: 0, for: 0.35, loud: 0.06, wave: 'sine', to: 120 }],
  ship:   [{ hz: 116, at: 0, for: 0.7, loud: 0.1, wave: 'triangle' }, { hz: 116, at: 0.85, for: 0.9, loud: 0.1, wave: 'triangle' }],
  trade:  [chime(523, 0, 0.08, 0.25), chime(659, 0.08, 0.08, 0.25), chime(784, 0.16, 0.08, 0.6)],
  passed: [{ hz: 220, at: 0, for: 0.3, loud: 0.04, wave: 'sine', to: 165 }],
  hired:  [chime(440, 0, 0.09, 0.35), chime(415, 0.18, 0.09, 0.4), chime(330, 0.38, 0.09, 0.9)],
  keep:   [chime(523, 0, 0.08, 0.5), chime(784, 0.12, 0.08, 0.6), chime(1047, 0.26, 0.08, 1.1)],
  tide:   [{ hz: 70, at: 0, for: 2.4, loud: 0.18, wave: 'sine', to: 42 }, { hz: 105, at: 0.2, for: 2, loud: 0.08, wave: 'sine', to: 60 }]
};

/** Milliseconds on, off, on. Cues that are not listed make no buzz. */
const BUZZES: Partial<Record<Cue, number[]>> = {
  hand: [8], tap: [8], lamp: [14], out: [14], habit: [8], arrive: [12], full: [8], count: [10], built: [18, 40, 18],
  first: [15, 40, 25], trade: [15, 40, 15], hired: [40, 60, 40], keep: [15, 40, 30], ship: [30], tide: [60, 80, 120]
};

export class Feel {
  private audio: AudioContext | null = null;
  private readonly tick: HTMLLabelElement;

  constructor(readonly prefs: Prefs) {
    // iPhones have no vibrate(). Up to iOS 26.4, flipping a native switch gives a tick; later versions stay still.
    this.tick = document.createElement('label');
    this.tick.className = 'haptic';
    this.tick.ariaHidden = 'true';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.tabIndex = -1;
    box.setAttribute('switch', '');
    this.tick.append(box);
    document.body.append(this.tick);
  }

  /** Phones only allow sound after a touch, so this runs on each one until it works. */
  wake(): void {
    if (!this.prefs.sound) return;
    this.audio ??= typeof AudioContext === 'undefined' ? null : new AudioContext();
    // iPhones also have an "interrupted" state, after a call or a lock.
    if (this.audio && this.audio.state !== 'running') void this.audio.resume().catch(() => undefined);
  }

  rest(): void {
    if (this.audio?.state === 'running') void this.audio.suspend();
  }

  play(cue: Cue): void {
    if (this.prefs.haptics) this.buzz(cue);
    if (this.prefs.sound && this.audio?.state === 'running') for (const note of SOUNDS[cue]) this.sound(this.audio, note);
  }

  private buzz(cue: Cue): void {
    const pattern = BUZZES[cue];
    if (!pattern) return;
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    else this.tick.click();
  }

  private sound(audio: AudioContext, n: Note): void {
    const start = audio.currentTime + n.at;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = n.wave ?? 'sine';
    tone.frequency.setValueAtTime(n.hz, start);
    if (n.to !== undefined) tone.frequency.exponentialRampToValueAtTime(n.to, start + n.for);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(n.loud, start + 0.012);
    level.gain.exponentialRampToValueAtTime(0.0001, start + n.for);
    tone.connect(level).connect(audio.destination);
    tone.start(start);
    tone.stop(start + n.for + 0.02);
  }
}
