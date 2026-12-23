export class Alarm {
  lastTone = -Infinity;

  constructor({ audible, visual, sound, light, test }) {
    this.audible = audible;
    this.visual = visual;
    this.light = light;
    const refresh = () => {
      const on = audible.checked;
      sound.setAttribute('aria-pressed', String(on));
      test.disabled = !on && !visual.checked;
      test.textContent = on
        ? (visual.checked ? 'ทดสอบเสียงและแสง' : 'ทดสอบเสียงเตือน')
        : (visual.checked ? 'ทดสอบแสง' : 'ปิดการเตือนอยู่');
      this.render();
    };
    this.fallback = () => {
      audible.checked = false;
      visual.checked = true;
      refresh();
    };
    visual.onchange = refresh;
    audible.onchange = () => {
      if (audible.checked) this.beep();
      refresh();
    };
    sound.onclick = () => audible.click();
    refresh();
  }

  unlock() {
    if (!this.audible.checked) return;
    try {
      this.audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.audio.state !== 'running') this.audio.resume().catch(this.fallback);
    } catch { this.fallback(); }
  }

  beep() {
    this.unlock();
    if (!this.audible.checked || !this.audio) return;
    const tone = this.audio.createOscillator(), gain = this.audio.createGain();
    const now = this.audio.currentTime;
    tone.frequency.value = 660;
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    tone.connect(gain).connect(this.audio.destination);
    tone.start();
    tone.stop(now + 0.31);
  }

  render() {
    this.light.hidden = !this.visual.checked || !(this.active || this.timer);
  }

  update(active, now = performance.now()) {
    this.active = active;
    if (active && now - this.lastTone >= 950) {
      this.beep();
      this.lastTone = now;
    }
    this.render();
  }

  test() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.render(); }, 1300);
    this.beep();
    this.render();
  }

  reset() {
    clearTimeout(this.timer);
    this.timer = null;
    this.lastTone = -Infinity;
    this.update(false);
  }
}
