// คงลำดับขวา–ซ้ายตามผลจาก EyeDetector และไม่นับช่วงที่ภาพขาดหาย
export class EyeState {
  reset() {
    this.previous = this.since = null;
  }

  update(probabilities, live, delay, now = performance.now()) {
    if (now - this.lastFrame > 1000) this.reset();
    this.lastFrame = now;
    this.previous = this.previous
      ? probabilities.map((p, i) => 0.7 * p + 0.3 * this.previous[i])
      : probabilities;
    const closed = this.previous.map(p => p > 0.5);
    const [right, left] = closed;
    const both = right && left;
    this.since = live && both ? this.since ?? now : null;
    const alarm = this.since != null && now - this.since >= delay;
    const detail = live ? 'กำลังตรวจจับ' : 'ผลจากภาพนิ่ง';

    if (alarm) return { closed, result: 'alarm', title: 'หลับตาทั้งสองข้าง', detail: 'หลับตาต่อเนื่อง' };
    if (both) return { closed, result: 'both', title: 'หลับตาทั้งสองข้าง', detail };
    if (left || right) {
      return { closed, result: 'single', title: left ? 'หลับตาข้างซ้าย' : 'หลับตาข้างขวา', detail };
    }
    return { closed, result: 'open', title: 'ลืมตา', detail };
  }
}
