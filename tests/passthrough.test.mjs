// ============================================================
// 透传产品指标命名契约测试（纯 Node）：node tests/passthrough.test.mjs
// 覆盖：种子目录 / 命名状态派生 / 部分命名保存 / 重复与超长拦截 /
//       绑定透传来源自动发现原始代码字段 / 接入侧按产品解析中文名称 / 同步保留名称
// ============================================================

import assert from 'node:assert/strict';
import { createDemoState } from '../src/data/demo/index.js';
import { reducer } from '../src/state/reducer.js';
import { namingStateOf, metricLabel, metricDisplayName } from '../src/domain/metricNaming.js';

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed += 1; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${e.message}`); process.exitCode = 1; }
};

const AT = '2026-12-14 10:00:00';
const dispatch = (state, type, payload) => reducer(state, { type, payload, at: AT });
const namesOf = (productId) => {
  const s = createDemoState();
  return s.entities.passThroughProductsById[productId].fields;
};

test('种子包含 AOI 透传产品与全部协议字段', () => {
  const s = createDemoState();
  const p = s.entities.passThroughProductsById['PT-AOI-01'];
  assert.ok(p, '缺少 AOI 透传产品');
  assert.equal(p.productName, 'AOI 光学检测机（透传）');
  assert.equal(p.fields.length, 21);
  const codes = p.fields.map((f) => f.code);
  for (const code of ['SN', 'Model', 'Shift', 'Rep_Date_Time', 'OPID', 'StationName', 'CycleTime', 'Surface', 'TotalBlock', 'NormalBlock', 'BadBlock', 'Result', 'Total', 'FailComponent', 'FalseCallComponent', 'DPMM']) {
    assert.ok(codes.includes(code), `缺少协议字段 ${code}`);
  }
  for (const code of ['NGterm.Location', 'NGterm.MacroCode', 'NGterm.ErrCode', 'NGterm.RepairStatus', 'NGterm.ImagePath']) {
    assert.ok(codes.includes(code), `缺少 NGterm 字段 ${code}`);
  }
  assert.ok(p.fields.every((f) => f.dataType && f.description), '代码指标应带数据类型与协议注释');
});

test('命名状态派生：未命名 / 部分命名 / 已命名', () => {
  assert.equal(namingStateOf({ fields: [{ name: '' }, { name: '' }] }).status, '未命名');
  assert.equal(namingStateOf({ fields: [{ name: '条码' }, { name: '' }] }).status, '部分命名');
  assert.equal(namingStateOf({ fields: [{ name: '条码' }, { name: '产品名称' }] }).status, '已命名');
});

test('未命名时接入显示回退英文代码，不出现「代码（代码）」', () => {
  const s = createDemoState();
  const e = s.entities;
  assert.equal(metricLabel(e, 'SN', 'AOI 光学检测机（透传）'), 'SN');
  assert.equal(metricDisplayName(e, 'M.spindle_temp', '工业智能网关 GW200'), '主轴温度');
});

test('保存部分中文名称后按「中文名称（代码）」显示，且仅作用于对应产品', () => {
  let s = createDemoState();
  s = dispatch(s, 'passthrough/saveNames', {
    productId: 'PT-AOI-01',
    names: [{ code: 'SN', name: ' 条码 ' }, { code: 'CycleTime', name: '运转时间' }],
  });
  assert.equal(s.meta.lastAction.ok, true);
  assert.equal(s.meta.lastAction.refs.named, 2);
  const p = s.entities.passThroughProductsById['PT-AOI-01'];
  assert.equal(p.fields.find((f) => f.code === 'SN').name, '条码');
  assert.equal(p.fields.find((f) => f.code === 'CycleTime').name, '运转时间');
  assert.equal(namingStateOf(p).status, '部分命名');
  assert.equal(metricLabel(s.entities, 'SN', 'AOI 光学检测机（透传）'), '条码（SN）');
  // 同名代码在不同产品下独立命名：SMT 的 Shift 不受 AOI 命名影响
  assert.equal(metricLabel(s.entities, 'Shift', 'SMT 贴片机（透传）'), '班次（Shift）');
  assert.equal(metricLabel(s.entities, 'Shift', 'AOI 光学检测机（透传）'), 'Shift');
});

test('同一产品内中文名称重复被拦截，事实不变更', () => {
  const s0 = createDemoState();
  const s = dispatch(s0, 'passthrough/saveNames', {
    productId: 'PT-AOI-01',
    names: [{ code: 'SN', name: '条码' }, { code: 'Model', name: '条码' }],
  });
  assert.equal(s.meta.lastAction.ok, false);
  assert.match(s.meta.lastAction.message, /重复/);
  assert.equal(s.entities.passThroughProductsById['PT-AOI-01'].fields.find((f) => f.code === 'SN').name, '');
});

test('中文名称超过 30 字被拦截', () => {
  const s = dispatch(createDemoState(), 'passthrough/saveNames', {
    productId: 'PT-AOI-01',
    names: [{ code: 'SN', name: '一'.repeat(31) }],
  });
  assert.equal(s.meta.lastAction.ok, false);
  assert.match(s.meta.lastAction.message, /30/);
});

test('绑定透传产品来源：自动发现原始代码字段，不混入平台指标字典', () => {
  let s = createDemoState();
  s = dispatch(s, 'binding/addSource', {
    deviceId: 'DEV-009',
    source: { iotDeviceId: 'iot-pt-aoi-01', iotDeviceCode: 'IOT-PT-30001', name: 'AOI-01 透传网关', product: 'AOI 光学检测机（透传）' },
  });
  assert.equal(s.meta.lastAction.ok, true);
  const item = s.ui.bindingDraftsByDeviceId['draft-DEV-009'].items[0];
  assert.equal(item.metrics.length, 21);
  assert.ok(item.metrics.some((m) => m.metricCode === 'SN'));
  assert.ok(item.metrics.some((m) => m.metricCode === 'NGterm.ErrCode'));
  assert.ok(!item.metrics.some((m) => m.metricCode === 'M.spindle_temp'), '不应混入平台指标目录');
  assert.ok(item.metrics.every((m) => m.monitored === false), '默认仅存储不监控');
});

test('同步透传产品保留已维护的中文名称并刷新同步时间', () => {
  let s = dispatch(createDemoState(), 'passthrough/saveNames', {
    productId: 'PT-AOI-01',
    names: [{ code: 'SN', name: '条码' }],
  });
  s = dispatch(s, 'passthrough/sync', {});
  assert.equal(s.meta.lastAction.ok, true);
  assert.equal(s.entities.passThroughProductsById['PT-AOI-01'].fields.find((f) => f.code === 'SN').name, '条码');
  assert.match(s.entities.passThroughProductsById['PT-AOI-01'].syncTime, /^2026-09-16 16:/);
  assert.equal(namesOf('PT-AOI-01').length, 21);
});

console.log(`\n${passed} 项透传产品指标命名契约测试通过`);
