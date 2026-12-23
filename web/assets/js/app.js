'use strict';
const $ = id => document.getElementById(id);
const video = $('video'), view = $('view'), ctx = view.getContext('2d');
const frame = document.createElement('canvas'), source = frame.getContext('2d');
const crop = document.createElement('canvas');
crop.width = crop.height = 224;
const pixels = crop.getContext('2d', {willReadFrequently:true});
const live = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;

let stream, audio, engine, mesh, model, landmarks, task = Promise.resolve();
let epoch = 0, mode = 'idle', sound = true, previous, since, lastFrame, lastTone;
let testTimer, testing = false, alarming = false;
const stage = $('stage'), panel = $('panel');
function text(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}
function controls() {
  $('sound').setAttribute('aria-pressed',String(sound));
  $('audible').checked = sound;
  const light = $('visual').checked;
  $('test').disabled = !sound && !light;
  text('test',sound ? (light ? 'ทดสอบเสียงและแสง' : 'ทดสอบเสียงเตือน') : (light ? 'ทดสอบแสง' : 'ปิดการเตือนอยู่'));
  view.style.transform = $('flip').checked ? 'scaleX(-1)' : '';
  $('light').hidden = !$('visual').checked || !(alarming || testing);
}
function status(result,title,detail) {
  stage.dataset.result = result;
  text('state',title);
  text('message',detail);
}
function clearResult(title,detail) {
  previous = since = null;
  alarming = false;
  lastTone = -Infinity;
  controls();
  status('waiting',title,detail);
}
function setMode(next) {
  mode = stage.dataset.mode = next;
  $('stop').setAttribute('aria-label',next==='photo'?'ปิดภาพ':'หยุดกล้อง');
}
function reset(message) {
  epoch++;
  clearTimeout(testTimer);
  testing = false;
  setMode('idle');
  if(stream) stream.getTracks().forEach(t=>t.stop());
  stream = video.srcObject = null;
  view.hidden = true;
  frame.width = view.width = 1;
  clearResult('','');
  text('action',live ? 'เปิดกล้องสด' : 'ถ่ายภาพ');
  text('hint',message || (live ? 'สาธิตขณะจอดรถ · ประมวลผลในเครื่อง' : 'กล้องสดต้องใช้ HTTPS กรุณาถ่ายภาพหรือเลือกไฟล์'));
}
function unlock() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(()=>{ sound=false; $("visual").checked=true; controls(); });
  } catch { sound = false; $("visual").checked=true; controls(); }
}
function beep() {
  if (!sound || !audio) return;
  const tone = audio.createOscillator(), gain = audio.createGain();
  tone.frequency.value = 660;
  gain.gain.setValueAtTime(.12,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.3);
  tone.connect(gain).connect(audio.destination);
  tone.start(); tone.stop(audio.currentTime+.31);
}

async function init() {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = new URL('assets/',location.href).href;
  model = await ort.InferenceSession.create('assets/models/eye_model.onnx',{executionProviders:['wasm']});
  mesh = new FaceMesh({locateFile:file=>'assets/mesh/'+file});
  mesh.setOptions({maxNumFaces:1, refineLandmarks:true, minDetectionConfidence:.5, minTrackingConfidence:.5});
  mesh.onResults(r=>{ landmarks = r.multiFaceLandmarks?.[0]; });
  await mesh.initialize();
}
async function classify([x,y],size) {
  const left = Math.max(0,Math.min(frame.width-size,x-size/2));
  const top = Math.max(0,Math.min(frame.height-size,y-size/2));
  pixels.drawImage(frame,left,top,size,size,0,0,224,224);
  const rgba = pixels.getImageData(0,0,224,224).data;
  const n = 224*224, rgb = new Float32Array(n*3);
  for(let i=0;i<n;i++) for(let c=0;c<3;c++) rgb[c*n+i]=rgba[i*4+c]/127.5-1;
  const input = new ort.Tensor('float32',rgb,[1,3,224,224]);
  const result = await model.run({[model.inputNames[0]]:input});
  const [closed,open] = result[model.outputNames[0]].data;
  return 1/(1+Math.exp(open-closed));
}

function brackets(x,y,size,closed) {
  const w=size*.55,h=size*.34, len=Math.min(w,h)*.52;
  ctx.lineWidth=Math.max(2,frame.width/420);
  ctx.strokeStyle=closed?'#ff6447':'#ffad20';
  ctx.beginPath();
  for(const u of [-1,1]) for(const v of [-1,1]){
    ctx.moveTo(x+u*(w-len),y+v*h);
    ctx.lineTo(x+u*w,y+v*h);
    ctx.lineTo(x+u*w,y+v*(h-len));
  }
  ctx.stroke();
}
// MediaPipe indices 33/133 belong to the person's right eye before display mirroring.
function show(points,size,probs,now=performance.now()) {
  if(now-lastFrame>1000) previous=since=null;
  lastFrame=now;
  if(previous) probs=probs.map((p,i)=>.7*p+.3*previous[i]);
  previous=probs;
  const [right,left]=probs.map(p=>p>.5);
  points.forEach(([x,y],i)=>brackets(x,y,size,probs[i]>.5));
  const both=right && left;
  since=both && mode==='camera' ? since ?? now : null;
  alarming=since!==null && now-since>=Number($('delay').value);
  const detail=mode==='photo'?'ผลจากภาพนิ่ง':'กำลังตรวจจับ';
  if(alarming) {
    status('alarm','หลับตาทั้งสองข้าง','หลับตาต่อเนื่อง');
    if(now-lastTone>=950) { beep(); lastTone=now; }
  } else if(both) status('both','หลับตาทั้งสองข้าง',detail);
  else if(left || right) status('single',left?'หลับตาข้างซ้าย':'หลับตาข้างขวา',detail);
  else status('open','ลืมตา',detail);
  $('light').hidden = !$('visual').checked || !(alarming || testing);
}
async function processFrame(input,id) {
  const w = input.videoWidth||input.naturalWidth, h = input.videoHeight||input.naturalHeight;
  if(!w || !h) return;
  const scale=Math.min(1,960/Math.max(w,h));
  const width=Math.round(w*scale),height=Math.round(h*scale);
  if(frame.width!==width || frame.height!==height) {
    view.width=frame.width=width; view.height=frame.height=height;
  }
  source.drawImage(input,0,0,width,height);
  ctx.drawImage(frame,0,0);
  view.hidden=false;
  await (engine ||= init());
  if(id!==epoch) return;
  landmarks=null;
  await mesh.send({image:frame});
  if(id!==epoch) return;
  if(!landmarks) clearResult('ไม่พบใบหน้า','จัดใบหน้าให้อยู่กลางภาพ');
  else {
    const points=[[33,133],[362,263]].map(([a,b])=>[
      (landmarks[a].x+landmarks[b].x)*width/2,(landmarks[a].y+landmarks[b].y)*height/2
    ]);
    const size=Math.min(width,height,Math.max(44,.48*Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1])));
    const right=await classify(points[0],size);
    if(id!==epoch) return;
    const left=await classify(points[1],size);
    if(id!==epoch) return;
    show(points,size,[right,left]);
  }

}
function queue(input,id) {
  task=task.then(async()=>{
    if(id!==epoch) return;
    await processFrame(input,id);
    if(id===epoch && mode==='camera') {
      if(video.requestVideoFrameCallback) video.requestVideoFrameCallback(()=>{if(id===epoch) queue(input,id);});
      else requestAnimationFrame(()=>{if(id===epoch) queue(input,id);});
    }
  }).catch(error=>{
    console.error(error);
    engine=null;
    if(id===epoch) reset('ตรวจภาพไม่ได้ ลองโหลดหน้าใหม่หรือใช้เบราว์เซอร์ที่รองรับ WebGL');
  });
  return task;
}
async function start() {
  if(!live) return $('photo').click();
  reset();
  unlock();
  const id=epoch;
  setMode('camera');
  status('waiting','กำลังเปิดกล้อง','โปรดอนุญาตกล้อง');
  try {
    const facing=$('lens').value;
    const media=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:facing==='environment'?{exact:facing}:{ideal:facing},width:{ideal:1280},height:{ideal:720}},audio:false
    });
    if(id!==epoch) return media.getTracks().forEach(t=>t.stop());
    stream=video.srcObject=media;
    media.getVideoTracks()[0].onended=()=>{if(id===epoch) reset('กล้องหยุดทำงาน');};
    await video.play();
    if(id!==epoch) return;
    clearResult('กำลังเตรียมระบบ','กำลังโหลดโมเดล');
    queue(video,id);
  } catch(e) {
    if(id!==epoch) return;
    if(facingBack()) { $('lens').value='user'; $('flip').checked=true; }
    reset(e.name==='NotAllowedError'?'โปรดอนุญาตกล้องในการตั้งค่าเว็บไซต์ หรือเลือกภาพแทน':'เปิดกล้องที่เลือกไม่ได้ ลองใช้กล้องหน้าหรือเลือกภาพ');
  }
}
function facingBack() { return $('lens').value==='environment'; }
function changeLens() {
  $('flip').checked=!facingBack();
  controls();
  if(mode==='camera') start();
}
async function photo(event) {
  const file=event.target.files[0];
  if(!file) return;
  event.target.value='';
  reset();
  const id=epoch,image=new Image();
  setMode('photo');
  status('waiting','กำลังวิเคราะห์ภาพ','');
  image.src=URL.createObjectURL(file);
  try {
    await image.decode();
    if(id===epoch) await queue(image,id);
  } catch { if(id===epoch) reset('เปิดภาพไม่ได้ ลองใช้ JPG หรือ PNG'); }
  finally { URL.revokeObjectURL(image.src); }
}
function setSound(on) {
  sound=on;
  if(sound) {unlock();beep();}
  controls();
}
$('settings').onclick=()=>panel.showModal();
$('begin').onclick=start;
$('stop').onclick=()=>{reset();$('begin').focus();};
$('swap').onclick=()=>{ $('lens').value=facingBack()?'user':'environment';changeLens(); };
$('lens').onchange=changeLens;
$('pick').onclick=()=>$('file').click();
$('choose').onclick=()=>{panel.close();$('file').click();};
$('file').onchange=$('photo').onchange=photo;
$('flip').onchange=controls;
$('sound').onclick=()=>setSound(!sound);
$('audible').onchange=e=>setSound(e.target.checked);
$('visual').onchange=controls;
$('test').onclick=()=>{
  panel.close();
  clearTimeout(testTimer);
  testing=true;
  if(sound){unlock();beep();}
  controls();
  testTimer=setTimeout(()=>{testing=false;controls();},1300);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden && mode==='camera') reset();});
window.addEventListener('pagehide',()=>reset());
reset();
