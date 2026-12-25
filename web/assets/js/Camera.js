// เปลี่ยนกล้องหรือปิดหน้าแล้ว ห้ามนำผลจากงานเก่ากลับมาแสดง
export class Camera {
  available = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  generation = 0;
  pending = Promise.resolve();

  constructor(video, onFrame, onError) {
    this.video = video;
    this.onFrame = onFrame;
    this.onError = onError;
  }

  stop() {
    this.generation++;
    this.video.srcObject?.getTracks().forEach(track => track.stop());
    this.video.srcObject = null;
  }

  async start(lens) {
    const id = this.generation;
    const facingMode = lens === 'environment' ? { exact: lens } : { ideal: lens };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      if (id !== this.generation) return stream.getTracks().forEach(track => track.stop());
      this.video.srcObject = stream;
      stream.getVideoTracks()[0].onended = () => {
        if (id === this.generation) this.onError('กล้องหยุดทำงาน');
      };
      await this.video.play();
      if (id === this.generation) this.queue(this.video, id);
    } catch (error) {
      if (id !== this.generation) return;
      const denied = error.name === 'NotAllowedError';
      this.onError(denied
        ? 'โปรดอนุญาตกล้องในการตั้งค่าเว็บไซต์ หรือเลือกภาพแทน'
        : 'เปิดกล้องที่เลือกไม่ได้ ลองใช้กล้องหน้าหรือเลือกภาพ', !denied);
    }
  }

  async photo(file) {
    const id = this.generation;
    const image = new Image();
    image.src = URL.createObjectURL(file);
    try {
      await image.decode();
      if (id === this.generation) await this.queue(image, id);
    } catch {
      if (id === this.generation) this.onError('เปิดภาพไม่ได้ ลองใช้ JPG หรือ PNG');
    } finally {
      URL.revokeObjectURL(image.src);
    }
  }

  // ใช้โมเดลทีละเฟรม แม้ผู้ใช้เพิ่งสลับกล้อง
  queue(input, id) {
    const current = () => id === this.generation;
    this.pending = this.pending.then(async () => {
      if (!current()) return;
      await this.onFrame(input, current);
      if (!current() || input !== this.video) return;
      const next = () => { if (current()) this.queue(input, id); };
      if (this.video.requestVideoFrameCallback) this.video.requestVideoFrameCallback(next);
      else requestAnimationFrame(next);
    }).catch(error => {
      console.error(error);
      if (current()) this.onError('ตรวจภาพไม่ได้ ลองโหลดหน้าใหม่หรือใช้เบราว์เซอร์ที่รองรับ WebGL');
    });
    return this.pending;
  }
}
