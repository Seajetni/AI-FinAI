'use strict';
const $ = id => document.getElementById(id);
const video = $('video'), view = $('view'), ctx = view.getContext('2d');
const frame = document.createElement('canvas'), source = frame.getContext('2d');
const crop = document.createElement('canvas');
crop.width = crop.height = 224;
const pixels = crop.getContext('2d', {willReadFrequently:true});
const live = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
let stream, audio, engine, mesh, model, landmarks, task = Promise.resolve();
let epoch = 0, mode = '', mirrored = true, sound = true;
let since, lastTone, lastFrame, count, clock, previous;

function text(id, value) { $(id).textContent = value; }
function controls() {
  for (const [id, on] of [['flip',mirrored], ['sound',sound]]) {
    $(id).setAttribute('aria-pressed',String(on));
    const label = $(id).querySelector('span');
    label.textContent = on ? 'เปิด' : 'ปิด';
    label.style.color = on ? '#00796d' : '#536a74';
  }
  view.style.transform = mirrored ? 'scaleX(-1)' : '';
}
function unlock() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(()=>{});
  } catch { sound = false; controls(); }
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
function clearResult(title='รอตรวจ', detail='ยังไม่มีข้อมูล') {
  previous = since = null;
  $('alert').hidden = true;
  text('state',title); text('detail',detail);
  $('state').style.color = '';
  for (const id of ['open','closed','confidence','left','right']) text(id,'—');
  $('ring').setAttribute('stroke-dasharray','0 100');
  $('openBar').style.width = $('closedBar').style.width = '0%';
}
function reset(message) {
  epoch++;
  mode = '';
  if (stream) stream.getTracks().forEach(t=>t.stop());
  stream = video.srcObject = null;
  view.hidden = true; $('art').hidden = false;
  frame.width = view.width = 1;
  text('fps','— FPS'); text('mode','กล้องปิดอยู่');
  text('action',live ? 'เปิดกล้อง' : 'ถ่ายภาพ');
  text('message',message || (live ? 'เปิดกล้องหรือเลือกภาพใบหน้าเพื่อเริ่มตรวจ' : 'กล้องสดต้องใช้ HTTPS ถ่ายภาพหรือเลือกไฟล์เพื่อตรวจได้'));
  clearResult();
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
function show(points,size,probs) {
  const now = performance.now();
  if(now-lastFrame>1000) { previous = since = null; }
  lastFrame = now;
  if(previous) probs = probs.map((p,i)=>.7*p+.3*previous[i]);
  previous = probs;
  const avg = (probs[0]+probs[1])/2;
  const both = probs.every(p=>p>.5), mixed = !both && probs.some(p=>p>.5);
  probs.forEach((p,i)=>{
    const [x,y]=points[i];
    ctx.lineWidth = Math.max(2,frame.width/350);
    ctx.strokeStyle = p>.5?'#ff9842':'#73f0d2';
    ctx.strokeRect(x-size/2,y-size/2,size,size);
    text(i?'left':'right',p>.5?'หลับ':'ลืม');
  });
  text('state',mixed?'ลืมตาข้างเดียว':both?'หลับตา':'ลืมตา');
  $('state').style.color = both?'#b54708':'';
  text('detail','ตรวจพบใบหน้า 1 คน');
  const conf = Math.round(100*Math.max(avg,1-avg));
  text('confidence',mixed?'—':conf+'%');
  $('ring').setAttribute('stroke-dasharray',(mixed?0:conf)+' 100');
  for(const [id,p] of [['closed',avg],['open',1-avg]]) {
    const value = (100*p).toFixed(1)+'%';
    text(id,value); $(id+'Bar').style.width=value;
  }
  since = both && mode==='camera' ? since ?? now : null;
  $('alert').hidden = since===null || now-since<1500;
  if(!$('alert').hidden && now-lastTone>950) { beep(); lastTone=now; }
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
  $('art').hidden=true; view.hidden=false;
  await (engine ||= init());
  if(id!==epoch) return;
  landmarks=null;
  await mesh.send({image:frame});
  if(id!==epoch) return;
  if(!landmarks) clearResult('ไม่พบใบหน้า','ลองหันหน้าเข้าหาแสง');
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
  text('message',mode==='camera'?'กำลังตรวจจากกล้อง · เตือนเมื่อหลับตาทั้งสองข้างต่อเนื่อง 1.5 วินาที':'ตรวจภาพแล้ว · เลือกภาพใหม่หรือปิดภาพเพื่อใช้กล้อง');
  count++;
  if(mode==='camera' && performance.now()-clock>=1000) {
    text('fps',Math.round(count*1000/(performance.now()-clock))+' FPS');
    clock=performance.now(); count=0;
  }
}
function queue(input,id) {
  task = task.then(async()=>{
    if(id!==epoch) return;
    await processFrame(input,id);
    if(id===epoch && mode==='camera') requestAnimationFrame(()=>{if(id===epoch) queue(input,id);});
  }).catch(error=>{
    console.error(error);
    engine=null;
    if(id===epoch) reset('ตรวจภาพไม่ได้ ลองโหลดหน้าใหม่และตรวจว่าเบราว์เซอร์รองรับ WebGL');
  });
  return task;
}
async function start() {
  if(mode) return reset();
  if(!live) return $('photo').click();
  unlock();
  const id=++epoch;
  mode='camera'; text('action','ปิดกล้อง'); text('message','กำลังขอสิทธิ์ใช้กล้อง…');
  try {
    const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
    if(id!==epoch) return media.getTracks().forEach(t=>t.stop());
    stream=video.srcObject=media;
    media.getVideoTracks()[0].onended=()=>{if(id===epoch) reset('กล้องหยุดทำงาน');};
    await video.play();
    if(id!==epoch) return;
    clock=performance.now(); lastTone=lastFrame=count=0;
    text('mode','กล้องเปิดอยู่'); text('message','กำลังเตรียมโมเดลในเครื่อง…');
    queue(video,id);
  } catch(e) {
    if(id===epoch) reset(e.name==='NotAllowedError'?'โปรดอนุญาตกล้องในการตั้งค่าเว็บไซต์ หรือเลือกภาพแทน':'เปิดกล้องไม่ได้ ลองปิดแอปอื่นที่ใช้กล้อง หรือเลือกภาพแทน');
  }
}
async function photo(event) {
  const file=event.target.files[0];
  if(!file) return;
  event.target.value='';
  reset('กำลังวิเคราะห์ภาพ…');
  const id=epoch, image=new Image();
  mode='photo'; text('mode','ภาพนิ่ง'); text('action','ปิดภาพ');
  image.src=URL.createObjectURL(file);
  try {
    await image.decode();
    if(id===epoch) await queue(image,id);
  } catch { if(id===epoch) reset('เปิดภาพไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG'); }
  finally { URL.revokeObjectURL(image.src); }
}
$('start').onclick=start;
$('pick').onclick=()=>$('file').click();
$('file').onchange=$('photo').onchange=photo;
$('flip').onclick=()=>{ mirrored=!mirrored; controls(); };
$('sound').onclick=()=>{ sound=!sound; if(sound){ unlock(); beep(); } controls(); };
document.addEventListener('visibilitychange',()=>{if(document.hidden && mode==='camera') reset();});
window.addEventListener('pagehide',()=>reset());
controls(); reset();

