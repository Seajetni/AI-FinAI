const {copyFileSync, mkdirSync, readdirSync} = require('node:fs');
for (const folder of ['js','models','mesh']) mkdirSync('public/assets/'+folder,{recursive:true});
for (const file of ['index.html','assets/tailwind.css','assets/js/app.js','assets/models/eye_model.onnx']) {
  copyFileSync(file,'public/'+file);
}
const mesh='node_modules/@mediapipe/face_mesh/';
for (const file of readdirSync(mesh).filter(f=>/^face_mesh.*\.(wasm|js|binarypb|data)$/.test(f))) {
  copyFileSync(mesh+file,'public/assets/mesh/'+file);
}
for (const file of ['ort.wasm.min.js','ort-wasm.wasm','ort-wasm-simd.wasm']) {
  copyFileSync('node_modules/onnxruntime-web/dist/'+file,'public/assets/'+file);
}
const thai = 'node_modules/@fontsource-variable/noto-sans-thai/';
copyFileSync(thai+'files/noto-sans-thai-thai-wght-normal.woff2','public/assets/thai.woff2');
copyFileSync(thai+'LICENSE','public/assets/OFL-Thai.txt');
