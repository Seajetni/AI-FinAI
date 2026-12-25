import { test } from 'node:test';
import assert from 'node:assert/strict';

function installBrowserStubs(getUserMedia) {
  globalThis.window = globalThis;
  globalThis.isSecureContext = true;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: { getUserMedia } }
  });
}

function fakeVideo() {
  return {
    srcObject: null,
    async play() {},
    requestVideoFrameCallback: null
  };
}

async function startWithError(name) {
  const error = new Error(name);
  error.name = name;
  installBrowserStubs(async () => { throw error; });
  const { Camera } = await import('../assets/js/Camera.js');
  const calls = [];
  const camera = new Camera(fakeVideo(), async () => {}, (message, lensFailed) => {
    calls.push({ message, lensFailed });
  });
  await camera.start('environment');
  return calls;
}

test('ปฏิเสธสิทธิ์กล้องแล้วไม่ถือว่ากล้องหลังใช้ไม่ได้', async () => {
  const calls = await startWithError('NotAllowedError');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].lensFailed, false);
  assert.match(calls[0].message, /อนุญาตกล้อง/);
});

test('เปิดกล้องหลังไม่ได้แล้วส่งสัญญาณให้สลับไปกล้องหน้า', async () => {
  const calls = await startWithError('OverconstrainedError');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].lensFailed, true);
  assert.match(calls[0].message, /กล้องหน้า/);
});
