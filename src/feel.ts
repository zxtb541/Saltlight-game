/** Sound and haptics. Routine cues are quiet and rewards stand out. Both can be turned off. */
import type { Prefs } from './save';
import type { Cue } from './types';

interface Note { hz: number; at: number; for: number; loud: number; wave?: OscillatorType; to?: number }
const chime = (hz: number, at = 0, loud = 0.1, length = 0.5): Note => ({ hz, at, for: length, loud, wave: 'sine' });

const SOUNDS: Record<Cue, Note[]> = {
  hand:    [{ hz: 190, at: 0, for: 0.06, loud: 0.05, wave: 'triangle', to: 130 }],
  tap:     [{ hz: 320, at: 0, for: 0.04, loud: 0.035, wave: 'triangle' }],
  plant:   [{ hz: 170, at: 0, for: 0.07, loud: 0.07, wave: 'triangle', to: 105 }],
  reap:    [chime(523, 0, 0.07, 0.16), chime(1046, 0.02, 0.02, 0.12)],
  pass:    [{ hz: 92, at: 0, for: 0.16, loud: 0.035, wave: 'triangle', to: 78 }, { hz: 520, at: 0.05, for: 0.07, loud: 0.014, wave: 'sine', to: 610 }],
  give:    [{ hz: 210, at: 0, for: 0.1, loud: 0.06, wave: 'triangle', to: 150 }],
  reveal:  [chime(330, 0, 0.06, 0.6), chime(494, 0.12, 0.06, 0.8)],
  built:   [{ hz: 147, at: 0, for: 0.12, loud: 0.12, wave: 'triangle' }, chime(440, 0.08, 0.08), chime(659, 0.16, 0.08, 0.6)],
  animal:  [{ hz: 150, at: 0, for: 0.5, loud: 0.09, wave: 'triangle', to: 112 }, chime(523, 0.35, 0.07, 0.3), chime(784, 0.45, 0.07, 0.7)],
  visit:   [{ hz: 150, at: 0, for: 0.07, loud: 0.12, wave: 'triangle' }, { hz: 150, at: 0.22, for: 0.07, loud: 0.12, wave: 'triangle' }],
  paid:    [chime(523, 0, 0.08, 0.3), chime(659, 0.09, 0.08, 0.3), chime(784, 0.18, 0.08, 0.7)],
  relief:  [chime(392, 0, 0.08, 0.5), chime(587, 0.14, 0.08, 0.6), chime(784, 0.3, 0.07, 1.1)],
  stuck:   [{ hz: 196, at: 0, for: 0.9, loud: 0.07, wave: 'sine', to: 147 }],
  again:   [{ hz: 98, at: 0, for: 1.8, loud: 0.12, wave: 'sine', to: 147 }, chime(440, 0.9, 0.05, 1.2)]
};

/** Cutting several plots in one go climbs this scale, a note for each. */
const CLIMB = [0, 2, 4, 7, 9, 12, 14, 16];

/** Milliseconds on, off, on. Cues that are not listed make no buzz. */
const BUZZES: Partial<Record<Cue, number[]>> = {
  hand: [8], tap: [8], plant: [8], reap: [12], give: [10], built: [18, 40, 18], animal: [18, 40, 25], visit: [25, 60, 25],
  paid: [15, 40, 25], relief: [15, 40, 30], stuck: [40], again: [60, 80, 60]
};

export class Feel {
  private audio: AudioContext | null = null;
  private streak = { at: 0, long: 0 };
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
    if (this.prefs.sound && this.audio?.state === 'running') {
      const lift = cue === 'reap' ? this.climb(this.audio.currentTime) : 1;
      for (const note of SOUNDS[cue]) this.sound(this.audio, { ...note, hz: note.hz * lift });
    }
  }

  private climb(now: number): number {
    this.streak = { at: now, long: now - this.streak.at < 0.7 ? this.streak.long + 1 : 0 };
    return 2 ** ((CLIMB[Math.min(this.streak.long, CLIMB.length - 1)] ?? 0) / 12);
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
