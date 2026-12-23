const { copyFileSync, mkdirSync, readdirSync } = require('node:fs');

function publish(file, source = file) {
  copyFileSync(source, 'public/' + file);
}

for (const folder of ['js', 'models', 'mesh']) {
  mkdirSync('public/assets/' + folder, { recursive: true });
}
publish('index.html');
publish('assets/models/eye_model.onnx');
for (const file of readdirSync('assets/js')) {
  if (file.endsWith('.js')) publish('assets/js/' + file);
}

// ให้เบราว์เซอร์โหลดไลบรารีและฟอนต์จากเว็บเดียวกัน
const mesh = 'node_modules/@mediapipe/face_mesh/';
for (const file of readdirSync(mesh)) {
  if (/^face_mesh.*\.(wasm|js|binarypb|data)$/.test(file)) {
    publish('assets/mesh/' + file, mesh + file);
  }
}
for (const file of ['ort.wasm.min.js', 'ort-wasm.wasm', 'ort-wasm-simd.wasm']) {
  publish('assets/' + file, 'node_modules/onnxruntime-web/dist/' + file);
}
const thai = 'node_modules/@fontsource-variable/noto-sans-thai/';
publish('assets/thai.woff2', thai + 'files/noto-sans-thai-thai-wght-normal.woff2');
publish('assets/OFL-Thai.txt', thai + 'LICENSE');
