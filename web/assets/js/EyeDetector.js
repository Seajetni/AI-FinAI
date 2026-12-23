// ตำแหน่ง 33/133 คือตาขวาของเจ้าของใบหน้า ก่อนกลับภาพบนหน้าจอ
const corners = [[33, 133], [362, 263]];
const side = 224;
const area = side * side;

export class EyeDetector {
  constructor() {
    const crop = document.createElement('canvas');
    crop.width = crop.height = side;
    this.pixels = crop.getContext('2d', { willReadFrequently: true });
  }

  async load() {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = new URL('assets/', location.href).href;
    this.model = await ort.InferenceSession.create('assets/models/eye_model.onnx', {
      executionProviders: ['wasm']
    });
    this.mesh = new FaceMesh({ locateFile: file => 'assets/mesh/' + file });
    this.mesh.setOptions({
      maxNumFaces: 1, refineLandmarks: true,
      minDetectionConfidence: 0.5, minTrackingConfidence: 0.5
    });
    this.mesh.onResults(result => { this.face = result.multiFaceLandmarks?.[0]; });
    await this.mesh.initialize();
  }

  async detect(frame) {
    await (this.ready ??= this.load());
    this.face = null;
    await this.mesh.send({ image: frame });
    if (!this.face) return null;

    const { width, height } = frame;
    const points = corners.map(([a, b]) => [
      (this.face[a].x + this.face[b].x) * width / 2,
      (this.face[a].y + this.face[b].y) * height / 2
    ]);
    const [[rx, ry], [lx, ly]] = points;
    const size = Math.min(width, height, Math.max(44, 0.48 * Math.hypot(rx - lx, ry - ly)));
    const right = await this.classify(frame, points[0], size);
    const left = await this.classify(frame, points[1], size);
    return { points, size, probabilities: [right, left] };
  }

  async classify(frame, [x, y], size) {
    const left = Math.max(0, Math.min(frame.width - size, x - size / 2));
    const top = Math.max(0, Math.min(frame.height - size, y - size / 2));
    this.pixels.drawImage(frame, left, top, size, size, 0, 0, side, side);
    const rgba = this.pixels.getImageData(0, 0, side, side).data;

    // โมเดลรับ RGB แยกชั้น ค่าแต่ละช่องอยู่ในช่วง -1 ถึง 1
    const rgb = new Float32Array(area * 3);
    for (let i = 0; i < area; i++) {
      for (let c = 0; c < 3; c++) rgb[c * area + i] = rgba[i * 4 + c] / 127.5 - 1;
    }
    const input = new ort.Tensor('float32', rgb, [1, 3, side, side]);
    const output = await this.model.run({ [this.model.inputNames[0]]: input });
    const [closed, open] = output[this.model.outputNames[0]].data;
    return 1 / (1 + Math.exp(open - closed));
  }
}
