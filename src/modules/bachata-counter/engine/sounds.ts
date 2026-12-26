/**
 * Looks after the page's one Web Audio context: making it, waking it up
 * from a press, and saying how late sound reaches the ear. The recording
 * itself is loaded and played by fileSong.ts.
 */

import type { SoundOutput } from './songSource';

type AudioContextCtor = typeof AudioContext;

const RESUME_WAIT_MS = 1500;

export class AudioEngine implements SoundOutput {
  private ctx: AudioContext | null = null;

  static get supported(): boolean {
    return typeof window !== 'undefined' && ('AudioContext' in window || 'webkitAudioContext' in window);
  }

  /** The context, made if need be. It may still be asleep until unlock(). */
  context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      return null;
    }
    return this.ctx;
  }

  /**
   * Switch sound on. Browsers only allow this from a press or a key, so
   * call it from one. Gives back the running context, or null.
   */
  async unlock(): Promise<AudioContext | null> {
    const ctx = this.context();
    if (!ctx) return null;
    if (ctx.state !== 'running') {
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => window.setTimeout(resolve, RESUME_WAIT_MS)),
        ]);
      } catch {
        // Stays silent; the caller is told through the null below.
      }
    }
    return ctx.state === 'running' ? ctx : null;
  }

  /** The audio context, only if sound is really running. */
  running(): AudioContext | null {
    return this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  /** Give the phone its sound back. The next context() makes a new one. */
  close(): void {
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
  }

  /** How long a sound takes to reach the ear after its scheduled time. */
  latency(): number {
    const ctx = this.ctx;
    if (!ctx) return 0;
    const output = Number.isFinite(ctx.outputLatency) ? ctx.outputLatency : 0;
    const base = Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0;
    return Math.min(0.3, Math.max(0, output + base));
  }
}
