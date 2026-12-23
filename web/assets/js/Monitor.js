import { EyeDetector } from './EyeDetector.js';
import { EyeState } from './EyeState.js';
import { Preview } from './Preview.js';

export class Monitor {
  detector = new EyeDetector();
  eyes = new EyeState();

  constructor(ui, alarm) {
    this.ui = ui;
    this.alarm = alarm;
    this.preview = new Preview(ui.view);
  }

  reset() {
    this.eyes.reset();
    this.alarm.reset();
    this.preview.clear();
    this.status('waiting', '', '');
  }

  status(result, title, detail) {
    const { stage, state, message } = this.ui;
    stage.dataset.result = result;
    if (state.textContent !== title) state.textContent = title;
    if (message.textContent !== detail) message.textContent = detail;
  }

  async process(input, current) {
    const frame = this.preview.capture(input);
    if (!frame) return;
    const live = this.ui.stage.dataset.mode === 'camera';
    if (live && !this.detector.ready) this.status('waiting', 'กำลังเตรียมระบบ', 'กำลังโหลดโมเดล');

    let detection;
    try {
      detection = await this.detector.detect(frame);
    } catch (error) {
      this.detector = new EyeDetector();
      throw error;
    }
    if (!current()) return;
    if (!detection) {
      this.eyes.reset();
      this.alarm.update(false);
      return this.status('waiting', 'ไม่พบใบหน้า', 'จัดใบหน้าให้อยู่กลางภาพ');
    }

    const state = this.eyes.update(detection.probabilities, live, Number(this.ui.delay.value));
    this.preview.draw(detection, state.closed);
    this.status(state.result, state.title, state.detail);
    this.alarm.update(state.result === 'alarm');
  }
}
