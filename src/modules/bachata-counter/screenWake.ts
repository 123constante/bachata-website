/** Keeps the screen on while a song plays. Phones and browsers without it simply carry on. */
export class ScreenWake {
  private wanted = false;
  private asking = false;
  private lock: WakeLockSentinel | null = null;

  hold(): void {
    this.wanted = true;
    void this.ask();
  }

  release(): void {
    this.wanted = false;
    const lock = this.lock;
    this.lock = null;
    if (lock) void lock.release().catch(() => undefined);
  }

  private async ask(): Promise<void> {
    if (this.asking || this.lock) return;
    const api = typeof navigator === 'undefined' ? undefined : navigator.wakeLock;
    if (!api) return;
    this.asking = true;
    try {
      const lock = await api.request('screen');
      // Paused before the phone answered: hand it straight back.
      if (this.wanted) this.lock = lock;
      else void lock.release().catch(() => undefined);
    } catch {
      // Refused (low battery, page hidden): the song plays on regardless.
    } finally {
      this.asking = false;
    }
  }
}
