'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../reply-core.js');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const template = html.match(/const DEFAULT_TEMPLATE = `([\s\S]*?)`;/)[1];
const event = {
  name: '検証用講座', format: 'zoom', date: '2027年1月9日 10:00–12:00',
  fee: '12,000円（税別）', zoom_url: 'https://example.invalid/meeting',
  bank: '検証用の振込案内', has_pre: false
};
const applicant = { name: '検証用の参加者', receipt: '不要' };
const generate = (e = event, a = applicant, options = {}, t = template) => core.generate(e, a, '', options, t);

test('published app is the reply tool, and inline JavaScript parses', () => {
  assert.match(html, /<title>申込み返信ドラフト<\/title>/);
  assert.match(html, /src="reply-core.js"/);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script);
});

test('application dates, fees and course text cannot replace registered facts', () => {
  const result = generate(event, { ...applicant, slot: '2028年4月5日 受講料 5000円', fee: '5000円' });
  assert.deepEqual(result.issues, []);
  assert.ok(result.body.includes(event.date));
  assert.ok(result.body.includes(event.fee));
  assert.ok(result.body.includes(event.zoom_url));
  assert.doesNotMatch(result.body, /2028年|5000円|税込/);
  const course = generate(event, { ...applicant, slot: '別コース 5000円' });
  assert.doesNotMatch(course.body, /別コース|5000円/);
});

test('tax labels and currency text are preserved exactly', () => {
  for (const fee of ['¥12,000', '12,000円（税別）', '無料', '通常12,000円\n再受講6,000円']) {
    const result = generate({ ...event, fee });
    assert.deepEqual(result.issues, []);
    assert.doesNotMatch(result.body, /税込/);
    assert.ok(result.body.includes(fee.split('\n')[0]));
  }
});

test('no added questions, inferred relationship, receipt or video promises by default', () => {
  const result = generate(event, { ...applicant, source: '友人の紹介' });
  assert.deepEqual(result.issues, []);
  assert.doesNotMatch(result.body, /どなた|きっかけ|領収書|ビデオ|いつも/);
  const ctx = core.context(event, applicant, '', {});
  assert.equal(ctx.conds['新規'], false);
  assert.equal(ctx.conds['リピーター'], false);
});

test('explicit questions, receipt request and registered video can be included', () => {
  const result = generate({ ...event, has_pre: true }, { ...applicant, receipt: '必要', addr: '検証用法人' }, { askReferrer: true });
  assert.match(result.body, /どなたのご紹介/);
  assert.match(result.body, /検証用法人/);
  assert.match(result.body, /ご入金後、領収書を/);
  assert.match(result.body, /事前学習用のビデオリンクを/);
  assert.doesNotMatch(result.body, /知ったきっかけ/);
});

test('negative receipt answers never cause a receipt promise', () => {
  for (const receipt of ['不要', '不必要', '必要ありません', '必要ございません', '必要なし', '希望しない', '']) {
    assert.equal(core.needsReceipt(receipt), false, receipt);
    assert.doesNotMatch(generate(event, { ...applicant, receipt }).body, /領収書/);
  }
});

test('missing essential data produces no copyable body', () => {
  for (const key of ['name', 'date', 'fee', 'zoom_url', 'bank']) {
    const result = generate({ ...event, [key]: '' });
    assert.equal(result.body, '', key);
    assert.ok(result.issues.length, key);
  }
  assert.equal(generate(event, { name: '' }).body, '');
  assert.equal(generate(null).body, '');
});

test('onsite requires a venue and mixed-format legacy records are held', () => {
  assert.equal(generate({ ...event, format: 'onsite', place: '' }).body, '');
  const onsite = generate({ ...event, format: 'onsite', place: '検証用会場', zoom_url: '' });
  assert.deepEqual(onsite.issues, []);
  assert.match(onsite.body, /検証用会場/);
  assert.doesNotMatch(onsite.body, /Zoom|example.invalid/);
  const mixed = generate({ ...event, date: '対面：2027年4月\nオンライン：2027年1月' });
  assert.equal(mixed.body, '');
  assert.match(mixed.issues.join(''), /混在/);
});

test('an explicit later connection notice works without inventing a Zoom URL', () => {
  const result = generate({ ...event, zoom_url: '接続先は入金確認後にご案内します。' });
  assert.deepEqual(result.issues, []);
  assert.match(result.body, /入金確認後にご案内/);
  assert.doesNotMatch(result.body, /example.invalid/);
});

test('pre-study link is included only when opted in and available', () => {
  const e = { ...event, pre_url: 'https://example.invalid/pre-study' };
  assert.doesNotMatch(generate(e).body, /pre-study/);
  assert.match(generate(e, applicant, { includePre: true }).body, /pre-study/);
  assert.equal(generate(event, applicant, { includePre: true }).body, '');
});

test('unknown placeholders block copying instead of hiding errors', () => {
  const result = generate(event, applicant, {}, '{名前}さま\n{誤字の日時}');
  assert.equal(result.body, '');
  assert.match(result.issues.join(''), /誤字の日時/);
});
