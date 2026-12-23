export class Preview {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.frame = document.createElement('canvas');
    this.source = this.frame.getContext('2d');
  }

  clear() {
    this.canvas.hidden = true;
    this.canvas.width = 1;
  }

  // เก็บเฟรมสำหรับ AI แยกจากภาพที่วาดกรอบแล้ว
  capture(input) {
    const w = input.videoWidth || input.naturalWidth;
    const h = input.videoHeight || input.naturalHeight;
    if (!w || !h) return null;
    const scale = Math.min(1, 960 / Math.max(w, h));
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = this.frame.width = width;
      this.canvas.height = this.frame.height = height;
    }
    this.source.drawImage(input, 0, 0, width, height);
    this.ctx.drawImage(this.frame, 0, 0);
    this.canvas.hidden = false;
    return this.frame;
  }

  draw({ points, size }, closed) {
    const { ctx } = this;
    const w = size * 0.55, h = size * 0.34, len = h * 0.52;
    ctx.lineWidth = Math.max(2, this.frame.width / 420);
    points.forEach(([x, y], i) => {
      ctx.strokeStyle = closed[i] ? '#ff6447' : '#ffad20';
      ctx.beginPath();
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        ctx.moveTo(x + u * (w - len), y + v * h);
        ctx.lineTo(x + u * w, y + v * h);
        ctx.lineTo(x + u * w, y + v * (h - len));
      }
      ctx.stroke();
    });
  }
}
