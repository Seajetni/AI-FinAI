// เสียง D หนึ่งรอบยาว 400 ms ทั้งสองโน้ตจบครบคาบ จึงวนซ้ำได้โดยไม่ต้องเว้นช่วง
function makeTone(audio) {
  const rate = 44100;
  const half = rate / 5;
  const buffer = audio.createBuffer(1, 2 * half, rate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const hz = i < half ? 930 : 620;
    samples[i] = 0.075 * Math.sin(2 * Math.PI * hz * (i % half) / rate);
  }
  return buffer;
}

export class Alarm {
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
    audible.onchange = () => { this.unlock(); refresh(); };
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

  startTone() {
    this.unlock();
    if (!this.audible.checked || !this.audio) return;
    const audio = this.audio;
    this.buffer ??= makeTone(audio);
    this.source = audio.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.loop = true;
    this.gain = audio.createGain();
    const now = audio.currentTime;
    this.gain.gain.setValueAtTime(0, now);
    this.gain.gain.linearRampToValueAtTime(1, now + 0.01);
    this.source.connect(this.gain).connect(audio.destination);
    this.source.start(now);
  }

  stopTone() {
    const now = this.audio.currentTime;
    const volume = this.gain.gain;
    volume.cancelScheduledValues(now);
    volume.setValueAtTime(volume.value, now);
    volume.linearRampToValueAtTime(0, now + 0.02);
    this.source.stop(now + 0.02);
    this.source = this.gain = null;
  }

  render() {
    const warning = Boolean(this.active || this.timer);
    this.light.hidden = !this.visual.checked || !warning;
    const play = warning && this.audible.checked;
    if (play && !this.source) this.startTone();
    if (!play && this.source) this.stopTone();
  }

  update(active) {
    this.active = active;
    this.render();
  }

  test() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.render(); }, 6000);
    this.render();
  }

  reset() {
    clearTimeout(this.timer);
    this.timer = null;
    this.update(false);
  }
}
