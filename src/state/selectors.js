// ============================================================
// Selectors（§5.3）：页面只允许消费这里的读模型，不得自行拼装跨域事实
// OEE 由 oeeInputs + 停机事实 + 配置实时推导，保证 saveDowntime / saveSpeedConfig
// 之后的重算结果可见（§6.8 / §11.1）。
// ============================================================

import { computeOee, oeeBlockers, oeeLossBreakdown, computeMttrMtbf, pct, round1, productionReportWindowStats } from '../domain/oee.js';
import { availableQty, stockLevel, spareTotals } from '../domain/spare.js';
import { deriveReportStatus } from '../domain/repair.js';
import { metricMeta } from '../domain/metricNaming.js';
import { reportRows as reportSeedRows } from '../data/demoData.js';

// ---------- 设备 ----------
export function selectDeviceCrosswalk(state, deviceId) {
  return state.entities.crosswalkById[deviceId] || null;
}

export function selectDevice(state, deviceId) {
  const device = state.entities.devicesById[deviceId];
  if (!device) return null; // 详情参数无效时页面必须显示「未找到对象」，禁止回退第一条
  const crosswalk = selectDeviceCrosswalk(state, deviceId);
  return {
    ...device,
    assetCode: crosswalk?.assetCode || device.assetCode,
    monitorCode: crosswalk?.monitorCode || deviceId,
    location: [device.workshopName, device.lineName, device.stationName].filter(Boolean).join(' / '),
  };
}

export function selectAllDevices(state) {
  return Object.values(state.entities.devicesById).map(d => selectDevice(state, d.deviceId));
}

// ---------- 绑定 ----------
export function selectBinding(state, deviceId) {
  return state.entities.bindingsByDeviceId[deviceId] || null;
}

export function selectBindingVersions(state, deviceId) {
  return Object.values(state.entities.bindingVersionsById)
    .filter(v => v.deviceId === deviceId)
    .sort((a, b) => b.version - a.version);
}

export function selectBindingDraft(state, deviceId) {
  return (state.ui.bindingDraftsByDeviceId || {})[`draft-${deviceId}`] || null;
}

export function selectBindingImpact(state, deviceId) {
  const binding = selectBinding(state, deviceId);
  return {
    bindingId: binding?.bindingId || null,
    version: binding?.version || 0,
    domains: ['运行监测', '报警中心', 'OEE', '报表', '大屏'],
    description: binding ? '绑定变更影响该设备的实时监测、指标报警判定、OEE 计算与报表统计' : '设备未绑定，监测/OEE 不可用',
  };
}

// ---------- 实时与健康 ----------
export function selectHealth(state, deviceId) {
  return state.entities.healthByDeviceId[deviceId] || { status: '未知', latencySec: null, lastSampleAt: null, qualityRate: '--' };
}

export function selectRealtime(state, deviceId) {
  const binding = selectBinding(state, deviceId);
  const health = selectHealth(state, deviceId);
  const samples = Object.values(state.entities.samplesByKey).filter(s => s.deviceId === deviceId);
  const disconnected = state.meta.provider === 'disconnect' || health.status === '数据中断';
  const metricRows = (binding?.items || [])
    .filter(i => i.enabled)
    // 实时监测行只呈现「监控中」指标（monitored）；未勾选指标仍存储，台账数据指标历史可查
    .flatMap(i => (i.metrics || []).filter(m => m.monitored).map(m => {
      // 透传产品指标没有平台指标字典条目：按「产品 → 代码指标」解析中文名称，未命名回退代码
      const productName = state.entities.sourceDevicesById?.[i.iotDeviceId]?.product
        || state.entities.sourceDevicesById?.[i.iotDeviceId]?.productName;
      const meta = metricMeta(state.entities, m.metricCode, productName);
      const sample = disconnected
        ? null
        : samples.find(s => s.sourceId === i.iotDeviceId && s.metricCode === m.metricCode);
      return {
        metricCode: m.metricCode,
        name: meta.name || m.metricCode,
        unit: meta.unit || '--',
        value: sample ? sample.value : null,          // null ≠ 0：无数据显示 --（硬规则 6）
        sourceTime: sample?.sourceTime || null,
        receiveTime: sample?.receiveTime || null,
        qualityCode: sample?.qualityCode || 'NO_DATA',
        iotDeviceCode: i.iotDeviceCode,
        metricVersion: m.metricVersion,
      };
    }));
  // 设备状态样本来源：任一启用来源接入 S.machine_state 即可（状态采集用于状态派生，不受监控勾选影响）
  const stateItem = (binding?.items || []).find(i => i.enabled && (i.metrics || []).some(m => m.metricCode === 'S.machine_state'));
  const stateSample = disconnected
    ? null
    : samples.find(s => s.sourceId === stateItem?.iotDeviceId && s.metricCode === 'S.machine_state');
  return {
    deviceId,
    bindingStatus: binding?.configStatus || '未配置',
    healthStatus: health.status,
    latencySec: health.latencySec,
    runStatus: stateSample ? stateSample.value : '无数据',
    sourceTime: stateSample?.sourceTime || null,
    receiveTime: stateSample?.receiveTime || null,
    lastSampleAt: health.lastSampleAt,
    degraded: disconnected,
    provider: state.meta.provider,
    metrics: metricRows,
  };
}

// ---------- 报警 ----------
export function selectActiveAlarms(state, deviceId = null) {
  return Object.values(state.entities.alarmEventsById)
    .filter(a => a.status !== '已关闭' && (!deviceId || a.deviceId === deviceId))
    .sort((a, b) => (a.time < b.time ? 1 : -1));
}

export function selectAlarm(state, alarmId) {
  return state.entities.alarmEventsById[alarmId] || null;
}

export function selectAlarmTimeline(state, alarmId) {
  return state.entities.alarmEventsById[alarmId]?.timeline || [];
}

export function selectNotificationDeliveries(state, alarmId) {
  return Object.values(state.entities.notificationDeliveriesById)
    .filter(n => n.alarmId === alarmId)
    .sort((a, b) => (a.sentAt > b.sentAt ? 1 : -1));
}

export function selectAllAlarms(state) {
  return Object.values(state.entities.alarmEventsById).sort((a, b) => (a.time < b.time ? 1 : -1));
}

// ---------- 维修 ----------
export function selectRepairById(state, repairOrderId) {
  return state.entities.repairOrdersById[repairOrderId] || null; // 无效参数由页面显示「未找到对象」
}

export function selectRepairThread(state, deviceId) {
  const orders = Object.values(state.entities.repairOrdersById)
    .filter(o => o.deviceId === deviceId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const reports = Object.values(state.entities.repairReportsById)
    .filter(r => r.deviceId === deviceId);
  return { orders, reports };
}

export function selectAllRepairOrders(state) {
  return Object.values(state.entities.repairOrdersById).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
export function selectAllRepairReports(state) {
  return Object.values(state.entities.repairReportsById).sort((a, b) => (a.createTime < b.createTime ? 1 : -1));
}

// 报修单状态由关联工单状态派生（原型口径：未处理 / 进行中 / 已完成 / 已取消）
export function selectReportStatus(state, report) {
  if (!report) return '未处理';
  const order = report.linkedRepairOrderId ? state.entities.repairOrdersById[report.linkedRepairOrderId] : null;
  return deriveReportStatus(order?.status, report.status);
}

// 报修单 + 派生状态 + 关联工单摘要（故障报修列表用）
export function selectRepairReportRows(state) {
  return selectAllRepairReports(state).map(r => {
    const order = r.linkedRepairOrderId ? state.entities.repairOrdersById[r.linkedRepairOrderId] : null;
    return {
      ...r,
      displayStatus: selectReportStatus(state, r),
      orderStatus: order?.status || null,
      orderId: order?.repairOrderId || null,
      orderCode: order?.code || null,
      hasActiveOrder: Boolean(order && !['已完成', '已取消'].includes(order.status)),
    };
  });
}

// 维修经验库（原型「维修经验库」列表，按创建时间倒序）
export function selectAllRepairKnowledge(state) {
  return Object.values(state.entities.repairKnowledgeById || {}).sort((a, b) => (a.createTime < b.createTime ? 1 : -1));
}

export function selectRepairKnowledgeById(state, knowledgeId) {
  return state.entities.repairKnowledgeById?.[knowledgeId] || null;
}

// ---------- 备件 ----------
export function selectAvailableStock(state, warehouseId, spareCode) {
  const row = state.entities.stockByKey[`${warehouseId}|${spareCode}`];
  if (!row) return null; // 未配置库存 ≠ 0
  const archive = state.entities.sparesByCode[spareCode] || null;
  return { ...row, available: availableQty(row), level: stockLevel(row, archive) };
}

// 库存行读模型：安全库存 / 最高库存 / 寿命时长取自备件档案（档案级配置，库存行不再重复维护）
export function selectStockRows(state) {
  return Object.values(state.entities.stockByKey).map(row => {
    const spare = state.entities.sparesByCode[row.spareCode] || null;
    return {
      ...row,
      available: availableQty(row),
      level: stockLevel(row, spare),
      safe: row.safe ?? spare?.safe ?? null,
      max: row.max ?? spare?.max ?? null,
      spare,
    };
  });
}

// 备件现存合计（跨仓库现存量口径）：备件档案与库存页共用
export function selectSpareTotals(state) {
  return spareTotals(Object.values(state.entities.stockByKey));
}

export function selectRepairParts(state, repairOrderId) {
  return state.entities.repairOrdersById[repairOrderId]?.parts || [];
}

export function selectOutboundForRepair(state, repairOrderId) {
  return Object.values(state.entities.outboundsById).filter(o => o.repairOrderId === repairOrderId);
}

export function selectStockFlows(state, filter = {}) {
  return Object.values(state.entities.stockFlowsById)
    .filter(f => (!filter.warehouseId || f.warehouseId === filter.warehouseId)
      && (!filter.spareCode || f.spareCode === filter.spareCode))
    .sort((a, b) => (a.time < b.time ? 1 : -1));
}

// ---------- 停机 ----------
// range: { from: '2026-09-16', to: '2026-09-16' } 或 null（全部）
export function selectDowntime(state, deviceId, range = null) {
  return Object.values(state.entities.downtimeFactsById)
    .filter(f => (!deviceId || f.deviceId === deviceId)
      && (!range || (dateOf(f.start) >= range.from && dateOf(f.start) <= range.to)))
    .sort((a, b) => (a.start < b.start ? 1 : -1));
}

// 计划/实际停机对比：计划 = 计划停机+换模；实际 = 故障+维修+待料
export function selectPlannedVsActual(state, deviceId, range = null) {
  const facts = selectDowntime(state, deviceId, range);
  const planned = facts.filter(f => ['计划停机', '换模'].includes(f.category));
  const actual = facts.filter(f => ['故障停机', '维修停机', '待料'].includes(f.category));
  const sum = (arr) => arr.reduce((s, f) => s + (f.minutes || 0), 0);
  return { plannedFacts: planned, actualFacts: actual, plannedMinutes: sum(planned), actualMinutes: sum(actual) };
}

// ---------- OEE ----------
const dateOf = (ts) => (typeof ts === 'string' ? ts.slice(0, 10) : '');

// 窗口内计划停机分钟（计划停机+换模，只影响可用率分母）
// windowArg: 'YYYY-MM-DD'（全天累计）或 { fromMs, toMs }（时间区间，分钟取交集，避免实时窗口可用率 >100%）
function plannedDowntimeMinutes(state, deviceId, windowArg) {
  const toMs = (ts) => new Date(String(ts).replace(' ', 'T')).getTime();
  return Object.values(state.entities.downtimeFactsById)
    .filter(f => f.deviceId === deviceId
      && ['计划停机', '换模'].includes(f.category)
      && ['已结束', '进行中'].includes(f.status))
    .reduce((s, f) => {
      if (typeof windowArg === 'string') {
        return dateOf(f.start) === windowArg ? s + (f.minutes || 0) : s;
      }
      const stMs = toMs(f.start);
      if (Number.isNaN(stMs)) return s;
      const enMs = f.end ? toMs(f.end) : windowArg.toMs;
      const overlapMin = Math.round(Math.max(0, Math.min(enMs, windowArg.toMs) - Math.max(stMs, windowArg.fromMs)) / 60000);
      return s + overlapMin;
    }, 0);
}

// 理论生产速度（2026-11-05 设备级单值，单位秒/件；去物料维度）
function speedFor(state, deviceId) {
  return Object.values(state.entities.speedConfigsById)
    .find(c => c.deviceId === deviceId && c.status === '生效') || null;
}

// OEE 统计窗口：realtime = 最近 1 小时；daily = 统计日 08:00 ~ 口径截止
function oeeWindowBounds(state, window, day = null) {
  const dayKey = day || state.meta.demoDay;
  if (window === 'realtime') {
    // 以最后样本时间（数据口径截止）锚定窗口，避免业务动作推进演示时钟后窗口漂移
    const d = new Date(String(state.meta.lastSampleAt || state.meta.updatedAt || '').replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return { day: dayKey, fromTime: '15:41', toTime: '16:41' };
    const toTime = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const from = new Date(d.getTime() - 60 * 60000);
    const fromTime = `${String(from.getHours()).padStart(2, '0')}:${String(from.getMinutes()).padStart(2, '0')}`;
    return { day: dayKey, fromTime, toTime };
  }
  return { day: dayKey, fromTime: '08:00', toTime: '16:41' };
}

// OEE 结果：window='realtime'（最近 1 小时）或 'daily'（按天）
// 产量 / 合格数由报工事件在窗口内汇总（2026-11-05 口径），不再读取聚合结果。
// 返回 null 数值字段一律表示「不可计算」，页面必须显示原因而不是 0
export function selectOeeResult(state, deviceId, { window = 'realtime', day = null } = {}) {
  const inputsMap = state.entities.oeeInputs[window] || {};
  const raw = window === 'daily'
    ? (inputsMap[deviceId] || {})[day || state.meta.demoDay]
    : inputsMap[deviceId];
  const eligibility = state.entities.oeeEligibilityByDeviceId[deviceId] || {};
  const binding = selectBinding(state, deviceId);
  const health = selectHealth(state, deviceId);
  const bounds = oeeWindowBounds(state, window, day);

  const config = {
    hasBinding: binding?.configStatus === '已启用'
      && health.status !== '数据中断'
      && state.meta.provider !== 'disconnect',
    hasShiftCalendar: (state.entities.shiftCalendar || []).length > 0 && eligibility.hasShiftCalendar !== false,
    idealSpeed: null,
  };
  if (!raw) {
    return {
      deviceId, window, day: bounds.day,
      availability: null, performance: null, quality: null, oee: null,
      output: null, qualified: null,
      reportCount: 0, reportMetricCode: null, reportWindow: { from: bounds.fromTime, to: bounds.toTime },
      plannedDowntimeMinutes: null, blockers: ['该窗口无生产数据'], dataStatus: '无生产数据',
      eligibility, target: state.entities.oeeTargetsByDeviceId[deviceId]?.target ?? null,
    };
  }
  const speedCfg = speedFor(state, deviceId);
  config.idealSpeed = speedCfg?.idealSpeedSec ?? null;
  // 理论速度 秒/件 → 个/小时（性能率分母口径）；理想产量/小时 = 3600 ÷ 节拍秒
  config.idealSpeedPerHour = (speedCfg?.idealSpeedSec > 0) ? round1(3600 / speedCfg.idealSpeedSec) : null;
  let plannedWindow = day || state.meta.demoDay;
  if (window === 'realtime') {
    // 实时窗口为最近 1 小时：计划停机只取与该区间的交集分钟
    const toMs = new Date(String(state.meta.lastSampleAt || state.meta.updatedAt || '').replace(' ', 'T')).getTime();
    if (!Number.isNaN(toMs)) plannedWindow = { fromMs: toMs - 60 * 60000, toMs };
  }
  const plannedDowntimeMinutesValue = plannedDowntimeMinutes(state, deviceId, plannedWindow);
  // OEE 计算配置（绑定 oee 字段）：未参与 → 不计算；参与但映射缺失 → 列入 blocker。
  // 状态指标（可用率）+ 报工事件（性能率 + 质量率）两项必映射。
  const oeeCfg = binding?.oee;
  const oeeCfgBlockers = [];
  const reportMetricCode = oeeCfg?.enabled
    ? (oeeCfg.reportMetricCode || (oeeCfg.outputMetricCode ? 'E.production_report' : null))
    : 'E.production_report';
  const reportStats = reportMetricCode
    ? productionReportWindowStats(state.entities.productionReportsByDeviceId?.[deviceId] || [], {
        day: bounds.day,
        fromTime: bounds.fromTime,
        toTime: bounds.toTime,
        metricCode: reportMetricCode,
      })
    : { count: null, output: null, qualified: null, firstReportTime: null, lastReportTime: null };
  const output = reportStats.output;
  const qualified = reportStats.qualified;
  const reportCount = reportStats.count;
  if (oeeCfg && oeeCfg.enabled === false) {
    return {
      deviceId, window, day: bounds.day,
      availability: null, performance: null, quality: null, oee: null,
      loadMinutes: raw.loadMinutes ?? null, runMinutes: raw.runMinutes ?? null,
      plannedDowntimeMinutes: null, idealSpeed: null, actualSpeed: null,
      output, qualified, reportCount, reportMetricCode,
      reportWindow: { from: bounds.fromTime, to: bounds.toTime },
      firstReportTime: reportStats.firstReportTime, lastReportTime: reportStats.lastReportTime,
      materialCode: raw.materialCode || null, dataComplete: raw.dataComplete || '--',
      dataStatus: '未纳入 OEE 计算', blockers: ['该设备未纳入 OEE 计算（绑定配置）'], eligibility, target: null,
    };
  }
  if (oeeCfg && oeeCfg.enabled) {
    if (!oeeCfg.stateMetricCode) oeeCfgBlockers.push('OEE 状态指标未映射（可用率不可计算）');
    if (!reportMetricCode) oeeCfgBlockers.push('OEE 报工事件未映射（性能率/质量率不可计算）');
  }
  const input = {
    ...raw,
    output: reportMetricCode ? output : null,
    qualified: reportMetricCode ? qualified : null,
    reportCount,
  };
  const blockers = [...oeeCfgBlockers, ...oeeBlockers(input, config)];
  const result = blockers.length ? { availability: null, performance: null, quality: null, oee: null } : computeOee({
    loadMinutes: raw.loadMinutes,
    plannedDowntimeMinutes: plannedDowntimeMinutesValue,
    runMinutes: raw.runMinutes,
    idealSpeed: config.idealSpeedPerHour,
    actualSpeed: config.idealSpeedPerHour != null && raw.runMinutes > 0 && output != null
      ? round1((output / raw.runMinutes) * 60) : null,
    output,
    qualified,
  });
  const performanceOver = (result.performance != null && result.performance > 100);
  return {
    deviceId, window, day: bounds.day,
    ...result,
    loadMinutes: raw.loadMinutes,
    runMinutes: raw.runMinutes,
    plannedDowntimeMinutes: plannedDowntimeMinutesValue,
    idealSpeedSec: speedCfg?.idealSpeedSec ?? null,
    idealSpeedPerHour: config.idealSpeedPerHour,
    performanceOver,
    actualSpeed: config.idealSpeedPerHour != null && raw.runMinutes > 0 && output != null
      ? round1((output / raw.runMinutes) * 60) : null,
    output,
    qualified,
    reportCount,
    reportMetricCode,
    reportWindow: { from: bounds.fromTime, to: bounds.toTime },
    firstReportTime: reportStats.firstReportTime,
    lastReportTime: reportStats.lastReportTime,
    dataComplete: raw.dataComplete || '--',
    dataStatus: blockers.length ? (oeeCfgBlockers.length ? 'OEE 映射不完整' : '不可计算') : '正常',
    blockers,
    eligibility,
    target: state.entities.oeeTargetsByDeviceId[deviceId]?.target ?? null,
  };
}

// 报工事件明细：按统计窗口过滤（默认最近 1 小时；daily 为统计日 08:00 ~ 口径截止）
export function selectProductionReports(state, deviceId, { window = 'realtime', day = null, metricCode = 'E.production_report' } = {}) {
  const reports = state.entities.productionReportsByDeviceId?.[deviceId] || [];
  const bounds = oeeWindowBounds(state, window, day);
  return reports
    .filter((r) => {
      if (metricCode && r.metricCode !== metricCode) return false;
      const ts = String(r.reportTime || '');
      if (ts.slice(0, 10) !== bounds.day) return false;
      const hm = ts.slice(11, 16);
      return hm >= bounds.fromTime && hm <= bounds.toTime;
    })
    .sort((a, b) => (a.reportTime < b.reportTime ? -1 : 1));
}

// 报工汇总（报表范围聚合用）：day 为空时取统计日全天事件
export function selectProductionReportStats(state, deviceId, day = null, metricCode = 'E.production_report') {
  const reports = state.entities.productionReportsByDeviceId?.[deviceId] || [];
  return productionReportWindowStats(reports, { day: day || state.meta.demoDay, metricCode });
}

export function selectOeeRealtimeRows(state) {
  return Object.keys(state.entities.oeeInputs.realtime || {}).map(deviceId => selectOeeResult(state, deviceId, { window: 'realtime' }));
}

export function selectOeeDailyRows(state, day = null) {
  const d = day || state.meta.demoDay;
  return Object.keys(state.entities.devicesById)
    .map(deviceId => selectOeeResult(state, deviceId, { window: 'daily', day: d }));
}

export function selectOeeLosses(state, deviceId, opts) {
  const result = selectOeeResult(state, deviceId, opts);
  const facts = selectDowntime(state, deviceId).filter(f => dateOf(f.start) === result.day);
  return oeeLossBreakdown(result, facts);
}

export function selectOeeRecomputeLog(state, deviceId = null) {
  return Object.values(state.entities.oeeRecomputeLogById)
    .filter(r => !deviceId || r.deviceId === deviceId)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
}

// MTTR / MTBF：从维修事实与故障事件推导（不从页面数值均值二次推导）
export function selectMttrMtbf(state, deviceId = null) {
  const orders = Object.values(state.entities.repairOrdersById)
    .filter(o => o.status === '已完成' && (!deviceId || o.deviceId === deviceId));
  const repairFacts = orders.map(o => {
    const start = o.startedAt ? new Date(o.startedAt.replace(' ', 'T')) : null;
    const end = o.acceptedAt ? new Date(o.acceptedAt.replace(' ', 'T')) : null;
    return { repairOrderId: o.repairOrderId, restoreMinutes: start && end ? Math.round((end - start) / 60000) : null };
  });
  const alarms = Object.values(state.entities.alarmEventsById)
    .filter(a => (!deviceId || a.deviceId === deviceId) && a.metricCode === 'S.machine_state' && a.status === '已关闭');
  const runMinutes = Object.entries(state.entities.oeeInputs.daily || {})
    .filter(([devId]) => !deviceId || devId === deviceId)
    .reduce((s, [, days]) => s + Object.values(days || {}).reduce((a, d) => a + (d.runMinutes || 0), 0), 0);
  return computeMttrMtbf(repairFacts, alarms, runMinutes);
}

// ---------- 接入任务 / 程序比对 ----------
export function selectIngestionTasks(state, deviceId = null) {
  return Object.values(state.entities.ingestionTasksById)
    .filter(t => !deviceId || t.deviceId === deviceId);
}

// MES 程序下发记录（2026-11-30 新增，只读）：按下发时间倒序
export function selectMesDispatch(state, deviceId = null) {
  return Object.values(state.entities.mesDispatchById || {})
    .filter(m => !deviceId || m.targetDeviceId === deviceId)
    .sort((a, b) => (a.dispatchTime < b.dispatchTime ? 1 : -1));
}

// ---------- 报表读模型 ----------
// 主题行数据来自演示种子（demoData.reportRows 兼容导出），筛选与口径在 selector 内统一处理
export function selectReportRows(state, theme, filters = {}) {
  const rows = reportSeedRows[theme] || [];
  const f = filters;
  return rows.filter(r => {
    if (f.device && !(r.device || '').includes(f.device)) return false;
    if (f.date && r.date !== f.date) return false;
    if (f.month && r.month && r.month !== f.month) return false;
    return true;
  });
}

// ---------- 工作台读模型（§7.1：行动入口，不复制完整 KPI） ----------
export function selectWorkbench(state) {
  const unacked = Object.values(state.entities.alarmEventsById).filter(a => a.status === '已触发');
  const processing = Object.values(state.entities.alarmEventsById).filter(a => a.status === '处理中');
  const pendingDispatch = Object.values(state.entities.repairOrdersById).filter(o => o.status === '待派工');
  const pendingAccept = Object.values(state.entities.repairOrdersById).filter(o => o.status === '待验收');
  const lowStock = Object.values(state.entities.stockByKey).filter(row => {
    const spare = state.entities.sparesByCode[row.spareCode];
    return spare && row.onHand < spare.safe;
  });
  const ingestionIssues = Object.values(state.entities.ingestionTasksById).filter(t => ['失败', '重试中', '部分成功'].includes(t.status));
  const degradedDevices = Object.keys(state.entities.healthByDeviceId)
    .filter(id => ['延迟', '数据中断', '部分中断'].includes(state.entities.healthByDeviceId[id].status))
    .map(id => ({ deviceId: id, ...state.entities.healthByDeviceId[id] }));
  const lifecycleTasks = Object.values(state.entities.lifecycleTasksById || {});
  const lifecycle = {
    all: lifecycleTasks.sort((a, b) => (a.taskNo < b.taskNo ? 1 : -1)),
    pendingProcurement: lifecycleTasks.filter(t => ['采购入账待提交', '采购入账待修改', '试用不合格退回'].includes(t.status)),
    pendingTrial: lifecycleTasks.filter(t => t.status === '使用部门试用确认中'),
    pendingRegistration: lifecycleTasks.filter(t => t.status === '待设备手续入账'),
    completed: lifecycleTasks.filter(t => t.status === '设备已入账'),
    rejected: lifecycleTasks.filter(t => t.status === '试用不合格退回'),
    changes: Object.values(state.entities.assetChangeRecordsById || {}),
    idle: Object.values(state.entities.idleApplicationsById || {}),
    scraps: Object.values(state.entities.scrapApplicationsById || {}),
  };
  return { unacked, processing, pendingDispatch, pendingAccept, lowStock, ingestionIssues, degradedDevices, lifecycle };
}

// ---------- 设备 360 / 履历 ----------
export function selectDevice360(state, deviceId) {
  if (!state.entities.devicesById[deviceId]) return null;
  return {
    device: selectDevice(state, deviceId),
    crosswalk: selectDeviceCrosswalk(state, deviceId),
    binding: selectBinding(state, deviceId),
    realtime: selectRealtime(state, deviceId),
    health: selectHealth(state, deviceId),
    activeAlarms: selectActiveAlarms(state, deviceId),
    repair: selectRepairThread(state, deviceId),
    downtime: selectDowntime(state, deviceId),
    oee: selectOeeResult(state, deviceId, { window: 'realtime' }),
    ingestionTasks: selectIngestionTasks(state, deviceId),
    history: selectBusinessHistory(state, 'device', deviceId),
    lifecycleHistory: selectDeviceLifecycleHistory(state, deviceId),
  };
}

export function selectLifecycleTasks(state, filter = {}) {
  return Object.values(state.entities.lifecycleTasksById || {})
    .filter(t => !filter.status || t.status === filter.status)
    .filter(t => !filter.keyword || [t.taskNo, t.equipmentName, t.model, t.brand, t.useDept].some(v => String(v || '').includes(filter.keyword)))
    .sort((a, b) => (a.taskNo < b.taskNo ? 1 : -1));
}

export function selectLifecycleTask(state, taskId) {
  return state.entities.lifecycleTasksById?.[taskId] || null;
}

export function selectAssetChanges(state) {
  return Object.values(state.entities.assetChangeRecordsById || {}).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function selectIdleApplications(state) {
  return Object.values(state.entities.idleApplicationsById || {}).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function selectScrapApplications(state) {
  return Object.values(state.entities.scrapApplicationsById || {}).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function selectDeviceLifecycleHistory(state, deviceId) {
  if (!deviceId) return [];
  const rows = [];

  Object.values(state.entities.lifecycleTasksById || {}).forEach(task => {
    const registered = (task.registration?.deviceIds || []).includes(deviceId);
    if (!registered) return;
    rows.push({ key: `${task.taskId}-register`, time: task.registration?.submittedAt, type: '设备手续入账', title: task.taskNo, detail: `生成设备台账：${task.equipmentName || '--'}`, actor: task.registration?.registrar, status: '已完成' });
    rows.push({ key: `${task.taskId}-trial`, time: task.trial?.confirmedAt, type: '试用确认', title: task.taskNo, detail: task.trial?.opinion || '--', actor: task.trial?.confirmer, status: task.trial?.result });
    rows.push({ key: `${task.taskId}-procurement`, time: task.procurement?.submittedAt, type: '采购入账', title: task.taskNo, detail: `${task.equipmentName || '--'} / ${task.model || '--'}；合同 ${task.contractNo || '--'}`, actor: task.procurement?.submittedBy, status: task.procurement?.submittedAt ? '已提交' : '待提交' });
  });

  Object.values(state.entities.assetChangeRecordsById || {})
    .filter(r => r.deviceId === deviceId)
    .forEach(r => rows.push({ key: r.changeId, time: r.completedAt || r.approvedAt || r.createdAt, type: '资产变更', title: `${r.changeNo} · ${r.type}`, detail: r.reason || '--', actor: r.executor || r.approver || r.applicant, status: r.status }));

  Object.values(state.entities.idleApplicationsById || {})
    .filter(r => r.deviceId === deviceId)
    .forEach(r => rows.push({ key: r.idleId, time: r.reviewedAt || r.createdAt, type: '闲置管理', title: r.idleNo, detail: `${r.reason || '--'}${r.reviewOpinion ? `；复核：${r.reviewOpinion}` : ''}`, actor: r.reviewer || r.applicant, status: r.status }));

  Object.values(state.entities.scrapApplicationsById || {})
    .filter(r => r.deviceId === deviceId)
    .forEach(r => rows.push({ key: r.scrapId, time: r.archivedAt || r.writeOffAt || r.appraisedAt || r.createdAt, type: '报废归档', title: r.scrapNo, detail: `${r.reason || '--'}${r.appraisal ? `；鉴定：${r.appraisal}` : ''}`, actor: r.archiver || r.financeUser || r.appraiser || r.applicant, status: r.status }));

  selectBusinessHistory(state, 'device', deviceId).forEach(h => rows.push({
    key: `BH-${h.historyId}`, time: h.at, type: '业务动作', title: h.historyId, detail: h.summary, actor: '--', status: h.at ? '已记录' : null,
  }));

  return rows
    .filter(r => r.time)
    .sort((a, b) => (a.time < b.time ? 1 : -1));
}

export function selectBusinessHistory(state, entityType, entityId) {
  return Object.values(state.entities.businessHistoryById)
    .filter(h => h.entityType === entityType && h.entityId === entityId)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
}

// ---------- 大屏读模型（与后台同源 selector；只读） ----------
export function selectScreenViewModel(state) {
  const devices = selectAllDevices(state).slice(0, 5).map(d => {
    const realtime = selectRealtime(state, d.deviceId);
    const health = selectHealth(state, d.deviceId);
    const oee = selectOeeResult(state, d.deviceId, { window: 'realtime' });
    const alarms = selectActiveAlarms(state, d.deviceId);
    return {
      deviceId: d.deviceId, name: d.name, assetCode: d.assetCode,
      runStatus: realtime.runStatus, healthStatus: health.status,
      latencySec: health.latencySec, lastSampleAt: health.lastSampleAt,
      spindleTemp: realtime.metrics.find(m => m.metricCode === 'M.spindle_temp')?.value ?? null,
      coolantTemp: realtime.metrics.find(m => m.metricCode === 'M.coolant_temp')?.value ?? null,
      oee: oee.oee, alarms: alarms.length,
      urgentAlarm: alarms.find(a => a.severity === '紧急') || null,
    };
  });
  return {
    devices,
    meta: state.meta,
    summary: {
      total: devices.length,
      running: devices.filter(d => d.runStatus === '运行').length,
      fault: devices.filter(d => d.runStatus === '故障').length,
      noData: devices.filter(d => d.runStatus === '无数据').length,
      activeAlarms: selectActiveAlarms(state).length,
      unacked: selectActiveAlarms(state).filter(a => a.status === '已触发').length,
    },
  };
}

// ---------- 导出任务 ----------
export function selectExportTasks(state) {
  return Object.values(state.entities.exportTasksById).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
