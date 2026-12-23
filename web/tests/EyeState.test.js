import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EyeState } from '../assets/js/EyeState.js';

test('รายงานข้างของผู้ถูกตรวจตามลำดับขวาและซ้าย', () => {
  const eyes = new EyeState();
  assert.equal(eyes.update([1, 0], true, 1500, 0).title, 'หลับตาข้างขวา');
  assert.equal(eyes.update([0, 1], true, 1500, 100).title, 'หลับตาข้างซ้าย');
  assert.equal(eyes.update([0, 0], true, 1500, 200).result, 'open');
});

test('เตือนเมื่อครบเวลาที่เลือก และหยุดเมื่อลืมตา', () => {
  for (const delay of [1000, 1500, 2000, 3000]) {
    const eyes = new EyeState();
    const check = t => eyes.update([1, 1], true, delay, t).result;
    for (let t = 0; t < delay; t += 500) assert.equal(check(t), 'both');
    assert.equal(check(delay - 1), 'both');
    assert.equal(check(delay), 'alarm');
    assert.equal(eyes.update([0, 0], true, delay, delay + 50).result, 'open');
  }
});

test('ไม่นับช่วงเฟรมขาดหายหรือไม่พบหน้า', () => {
  const eyes = new EyeState();
  const check = t => eyes.update([1, 1], true, 1000, t).result;
  check(0);
  assert.equal(check(1200), 'both');
  check(1700);
  eyes.reset();
  assert.equal(check(2200), 'both');
});

test('ภาพนิ่งกับการปิดตาข้างเดียวไม่เตือน', () => {
  const eyes = new EyeState();
  for (const t of [0, 500, 1000, 1500]) {
    assert.equal(eyes.update([1, 1], false, 1000, t).result, 'both');
    assert.equal(eyes.update([0, 1], true, 1000, t).result, 'single');
  }
});
