import { Camera } from './Camera.js';
import { Alarm } from './Alarm.js';
import { Monitor } from './Monitor.js';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id, el]));
const alarm = new Alarm(ui);
const monitor = new Monitor(ui, alarm);
const live = () => ui.stage.dataset.mode === 'camera';
const camera = new Camera(ui.video, (input, current) => monitor.process(input, current), onCameraError);

function reset(message, lensFailed = false) {
  camera.stop();
  monitor.reset();
  ui.stage.dataset.mode = 'idle';
  if (lensFailed && ui.lens.value === 'environment') {
    ui.lens.value = 'user';
    changeLens();
  }
  ui.action.textContent = camera.available ? 'เปิดกล้องสด' : 'ถ่ายภาพ';
  ui.hint.textContent = message || (camera.available
    ? 'สาธิตขณะจอดรถ · ประมวลผลในเครื่อง'
    : 'กล้องสดต้องใช้ HTTPS กรุณาถ่ายภาพหรือเลือกไฟล์');
  mirror();
}

function onCameraError(message, lensFailed = false) {
  const fallback = lensFailed && ui.lens.value === 'environment';
  reset(message, lensFailed);
  if (fallback) start();
}

function start() {
  if (!camera.available) return ui.photo.click();
  reset();
  alarm.unlock();
  ui.stage.dataset.mode = 'camera';
  ui.stop.setAttribute('aria-label', 'หยุดกล้อง');
  monitor.status('waiting', 'กำลังเปิดกล้อง', 'โปรดอนุญาตกล้อง');
  mirror();
  camera.start(ui.lens.value);
}

function changeLens() {
  ui.flip.checked = ui.lens.value === 'user';
  mirror();
  if (live()) start();
}

function mirror() { ui.view.style.transform = live() && ui.flip.checked ? 'scaleX(-1)' : ''; }

ui.flip.onchange = mirror;
ui.lens.onchange = changeLens;
ui.swap.onclick = () => {
  ui.lens.value = ui.lens.value === 'user' ? 'environment' : 'user';
  changeLens();
};
ui.file.onchange = ui.photo.onchange = ({ target }) => {
  const file = target.files[0];
  if (!file) return;
  target.value = '';
  reset();
  ui.stage.dataset.mode = 'photo';
  ui.stop.setAttribute('aria-label', 'ปิดภาพ');
  monitor.status('waiting', 'กำลังวิเคราะห์ภาพ', '');
  mirror();
  camera.photo(file);
};
ui.settings.onclick = () => ui.panel.showModal();
ui.test.onclick = () => { ui.panel.close(); alarm.test(); };
ui.pick.onclick = () => ui.file.click();
ui.choose.onclick = () => { ui.panel.close(); ui.file.click(); };
ui.begin.onclick = start;
ui.stop.onclick = () => { reset(); ui.begin.focus(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && live()) reset(); });
window.addEventListener('pagehide', () => reset());
mirror();
reset();
