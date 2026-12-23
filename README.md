# AI FinAI

[เปิดเว็บทดลอง](https://ai-finai.vercel.app) · [เวอร์ชันก่อนหน้า](https://github.com/Seajetni/eye-state-ai-web)

ผมเขียนโมเดล CNN และ Notebook สำหรับเตรียมข้อมูล ฝึก และประเมินโมเดลเอง ส่วนเว็บใช้ AI ช่วยปรับเทมเพลตและเชื่อมโมเดล ONNX รวมถึงปรับขั้นตอนส่งออกใน Notebook

เว็บใช้ MediaPipe หาตำแหน่งดวงตา แล้วจำแนกภาพตาแต่ละข้างเป็น closed หรือ open ด้วย ONNX Runtime Web ในเบราว์เซอร์

## ทดลองในเครื่อง

เข้าโฟลเดอร์ `web` รัน `npm ci` และ `npm run build` จากนั้นรัน `python -m http.server 8000 --bind 127.0.0.1 --directory public` แล้วเปิด http://localhost:8000 และอนุญาตให้ใช้กล้อง

เปิด `test.ipynb` จากโฟลเดอร์โปรเจกต์เพื่อฝึกหรือส่งออกโมเดลจาก `best_model.pth` เซลล์ส่งออกจะเขียนไฟล์ `web/assets/models/eye_model.onnx` ที่รวมค่าน้ำหนักไว้แล้ว
