import React, { useMemo, useState } from 'react';
import { App, Button, Card, DatePicker, Select, Space, Table, Tag, Tooltip } from 'antd';
import dayjs from 'dayjs';
import { Download } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import ColTitle from '../components/ColTitle.jsx';
import FilterBar, { FilterField } from '../components/FilterBar.jsx';
import StatusTag from '../components/StatusTag.jsx';
import EmptyState from '../components/EmptyState.jsx';
import DegradedBanner from '../components/DegradedBanner.jsx';
import { useDemoState, useDemoActions } from '../state/DemoStore.jsx';
import { selectExportTasks } from '../state/selectors.js';

const THEME = 'alarm';

const STATUS_KEYS = ['已触发', '处理中', '已关闭'];
const SEVERITY_KEYS = ['紧急', '重要', '一般', '提示'];

// 报警处理时限（SLA，按等级）：紧急 2h / 重要 8h / 一般 24h；提示不计超时
const SLA_HOURS = { 紧急: 2, 重要: 8, 一般: 24 };

const { RangePicker } = DatePicker;

const severityTag = (key, count) => {
  const color = { 紧急: 'error', 重要: 'warning', 一般: 'processing', 提示: 'default' }[key] || 'default';
  return <Tag color={color}>{count}</Tag>;
};

// 'HH:MM:SS' → 秒（演示快照同日时间运算，不取当前时间）
const toSec = (t) => {
  const parts = String(t || '').split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
};

// 报警统计报表：由 alarmEventsById 按设备 × 级别 × 状态聚合（页面内简单聚合，不引用旧 demoData）。
// 平均确认时长 = 有确认时间的事件（触发 → 确认）均值，无样本显示 '--'。
// 平均关闭时长 = 已关闭事件（触发 → 关闭）均值；SLA 超时 = 超过等级时限的事件数（未关闭按演示时刻计）。
export default function AlarmReportPage() {
  const { message } = App.useApp();
  const state = useDemoState();
  const actions = useDemoActions();
  const meta = state.meta;

  // UI 层筛选：设备 / 级别 / 规则类型 / 统计日期范围（限制参与聚合的事件范围）
  const [device, setDevice] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [ruleType, setRuleType] = useState('all');
  const [range, setRange] = useState(null);

  // 日期范围过滤助手（按前 10 位日期字符串比较）
  const inRange = (d) => {
    if (!range || !range[0] || !range[1]) return true;
    if (!d) return false;
    const s = String(d).slice(0, 10);
    return s >= range[0].format('YYYY-MM-DD') && s <= range[1].format('YYYY-MM-DD');
  };

  const alarms = useMemo(() => Object.values(state.entities.alarmEventsById), [state]);
  // 事件 → 触发规则类型（规则被删除的历史事件按 '--' 归类）
  const ruleTypeOf = (a) => state.entities.alarmRulesById[a.rule]?.type || '--';
  const ruleTypeOptions = useMemo(() => {
    const set = new Set(alarms.map(ruleTypeOf).filter(t => t !== '--'));
    return ['阈值', '状态', '质量', '组合', '程序比对', '备件'].filter(t => set.has(t));
  }, [alarms, state.entities.alarmRulesById]);
  const deviceOptions = useMemo(() => {
    const names = [...new Set(alarms.map(a => a.deviceName).filter(Boolean))];
    return names.map(n => ({ value: n, label: n }));
  }, [alarms]);

  const scopedAlarms = useMemo(
    () => alarms.filter(a => {
      // 报警事件 time 仅含当日时分秒（无行级日期），按统计日是否落在所选范围内出数
      if (!inRange(meta.demoDay)) return false;
      if (device !== 'all' && a.deviceName !== device) return false;
      if (severity !== 'all' && a.severity !== severity) return false;
      if (ruleType !== 'all' && ruleTypeOf(a) !== ruleType) return false;
      return true;
    }),
    [alarms, device, severity, ruleType, range, meta.demoDay, state.entities.alarmRulesById],
  );

  // 按设备聚合：各状态 / 各级别数量 + 重复抑制 / 升级 / 平均确认时长 / 平均关闭时长 / SLA 超时
  const nowSec = useMemo(() => toSec(String(meta.updatedAt || '').slice(11, 19)), [meta.updatedAt]);
  const rows = useMemo(() => {
    const byDevice = new Map();
    for (const a of scopedAlarms) {
      if (!byDevice.has(a.deviceName)) {
        byDevice.set(a.deviceName, {
          deviceName: a.deviceName, deviceId: a.deviceId, total: 0,
          status: Object.fromEntries(STATUS_KEYS.map(k => [k, 0])),
          severity: Object.fromEntries(SEVERITY_KEYS.map(k => [k, 0])),
          typeCounts: {},
          repeat: 0, escalation: 0, ackSamples: [], closeSamples: [], slaBreach: 0,
        });
      }
      const row = byDevice.get(a.deviceName);
      row.total += 1;
      if (row.status[a.status] !== undefined) row.status[a.status] += 1;
      if (row.severity[a.severity] !== undefined) row.severity[a.severity] += 1;
      const rt = ruleTypeOf(a);
      row.typeCounts[rt] = (row.typeCounts[rt] || 0) + 1;
      row.repeat += a.repeat || 0;
      row.escalation += Number(a.escalation) || 0;
      const ackSec = toSec(a.ack);
      const trigSec = toSec(a.time);
      if (ackSec !== null && trigSec !== null) {
        let diff = ackSec - trigSec;
        if (diff < 0) diff += 86400; // 跨日确认按 +24h 计
        row.ackSamples.push(diff);
      }
      // 关闭时长：取履历中的「关闭」时刻
      const closeEntry = (a.timeline || []).find((t) => t.type === '关闭');
      const closeSec = closeEntry ? toSec(closeEntry.time) : null;
      if (closeSec !== null && trigSec !== null) {
        let d = closeSec - trigSec;
        if (d < 0) d += 86400;
        row.closeSamples.push(d);
      }
      // SLA 超时：按等级时限（紧急 2h / 重要 8h / 一般 24h），未关闭按演示时刻计
      const slaH = SLA_HOURS[a.severity];
      if (slaH && trigSec !== null) {
        const endSec = closeSec !== null ? closeSec : nowSec;
        if (endSec !== null) {
          let d = endSec - trigSec;
          if (d < 0) d += 86400;
          if (d > slaH * 3600) row.slaBreach += 1;
        }
      }
    }
    return [...byDevice.values()].map((r) => {
      const avg = (samples) => (samples.length
        ? `${Math.floor(samples.reduce((s, x) => s + x, 0) / samples.length / 3600)}h ${Math.floor((samples.reduce((s, x) => s + x, 0) / samples.length % 3600) / 60)}m`
        : null);
      return {
        ...r,
        avgAck: r.ackSamples.length
          ? `${Math.floor(r.ackSamples.reduce((s, x) => s + x, 0) / r.ackSamples.length / 60)}m ${Math.round(r.ackSamples.reduce((s, x) => s + x, 0) / r.ackSamples.length % 60)}s`
          : null,
        avgClose: avg(r.closeSamples),
      };
    }).sort((a, b) => b.total - a.total);
  }, [scopedAlarms, nowSec]);

  const exportTasks = useMemo(
    () => selectExportTasks(state).filter(t => t.theme === THEME),
    [state],
  );

  const currentFilters = {
    device: device === 'all' ? '' : device,
    severity: severity === 'all' ? '' : severity,
    ruleType: ruleType === 'all' ? '' : ruleType,
  };
  const handleQuery = () => {
    const res = actions.runReport(THEME, currentFilters);
    res.ok ? message.success(res.message) : message.error(res.message);
  };
  const handleReset = () => { setDevice('all'); setSeverity('all'); setRuleType('all'); setRange(null); };
  const handleExport = () => {
    const res = actions.createExportTask(THEME, currentFilters);
    res.ok ? message.success(res.message) : message.error(res.message);
  };
  const handleDownload = (task) => {
    message.success(`导出任务 ${task.exportId} 已创建`);
  };

  const STATUS_COLOR = { 已触发: 'error', 处理中: 'processing', 已关闭: 'default' };

  const columns = [
    { title: '设备', dataIndex: 'deviceName', width: 160, render: v => v || '--' },
    { title: '报警总数', dataIndex: 'total', width: 100, align: 'center', sorter: (a, b) => a.total - b.total, render: v => <Tag color="processing">{v}</Tag> },
    ...STATUS_KEYS.map(k => ({
      title: k, key: `status-${k}`, width: 110, align: 'center',
      render: (_, r) => (r.status[k] > 0 ? <Tag color={STATUS_COLOR[k]}>{r.status[k]}</Tag> : '--'),
    })),
    ...SEVERITY_KEYS.map(k => ({
      title: `${k}级别`, key: `sev-${k}`, width: 90, align: 'center',
      render: (_, r) => (r.severity[k] > 0 ? severityTag(k, r.severity[k]) : '--'),
    })),
    {
      title: <ColTitle title="规则类型分布" tip="按触发规则的类型分列计数（阈值 / 状态 / 质量 / 组合 / 程序比对 / 备件）；筛选「程序比对」即程序比对异常统计" />,
      key: 'typeDist', width: 220,
      render: (_, r) => {
        const entries = Object.entries(r.typeCounts || {});
        return entries.length ? entries.map(([t, n]) => `${t} ${n}`).join(' · ') : '--';
      },
    },
    { title: <ColTitle title="重复抑制" tip="同一设备同一规则存在未关闭事件时再次触发不新建事件，仅合并计数；重复占比过高提示规则需调参" />, dataIndex: 'repeat', width: 100, align: 'center', render: v => (v > 0 ? <Tag color="warning">{v}</Tag> : v) },
    { title: '升级次数', dataIndex: 'escalation', width: 100, align: 'center', render: v => (v > 0 ? <Tag color="error">{v}</Tag> : v) },
    {
      title: <ColTitle title="平均确认时长" tip="平均确认时长 = Σ（确认时刻 − 触发时刻）÷ 已确认事件数；跨日确认按 +24h 计" />, key: 'avgAck', width: 120,
      render: (_, r) => (r.avgAck || <Tag>--</Tag>),
    },
    {
      title: <ColTitle title="平均关闭时长" tip="平均关闭时长 = Σ（关闭时刻 − 触发时刻）÷ 已关闭事件数（关闭时刻取履历「关闭」条目）" />, key: 'avgClose', width: 120,
      render: (_, r) => (r.avgClose || <Tag>--</Tag>),
    },
    {
      title: (
        <ColTitle title="SLA 超时" tip="超过等级处理时限的事件条数（紧急 2h / 重要 8h / 一般 24h，提示不计时限）；未关闭事件按演示时刻判定；0 为真实结果" />
      ),
      key: 'slaBreach', width: 110, align: 'center',
      render: (_, r) => (r.slaBreach > 0 ? <Tag color="error">{r.slaBreach} 条</Tag> : <Tag>0</Tag>),
    },
  ];

  return (
    <>
      <PageHeader
        title="报警统计报表"
        subtitle={`统计日 ${meta.demoDay || '--'} · 口径截止 ${meta.lastSampleAt || '--'}`}
      />
      <DegradedBanner meta={meta} />
      <div style={{ marginBottom: 12 }}>
        <Space wrap>
          <Button type="primary" icon={<Download size={14} />} onClick={handleExport}>导出</Button>
        </Space>
      </div>
      <FilterBar onQuery={handleQuery} onReset={handleReset}>
        <FilterField label="统计日期">
          <RangePicker
            style={{ width: 250 }} allowClear
            value={range} onChange={setRange}
            presets={[
              { label: '最近7天', value: [dayjs(meta.demoDay || '2026-09-16').subtract(6, 'day'), dayjs(meta.demoDay || '2026-09-16')] },
              { label: '最近30天', value: [dayjs(meta.demoDay || '2026-09-16').subtract(29, 'day'), dayjs(meta.demoDay || '2026-09-16')] },
            ]}
            placeholder={['开始日期', '结束日期']}
          />
        </FilterField>
        <FilterField label="设备">
          <Select value={device} onChange={setDevice} style={{ width: 170 }} showSearch optionFilterProp="label" options={[{ value: 'all', label: '全部设备' }, ...deviceOptions]} />
        </FilterField>
        <FilterField label="级别">
          <Select value={severity} onChange={setSeverity} style={{ width: 120 }} options={[{ value: 'all', label: '全部级别' }, ...SEVERITY_KEYS.map(k => ({ value: k, label: k }))]} />
        </FilterField>
        <FilterField label="规则类型">
          <Select value={ruleType} onChange={setRuleType} style={{ width: 130 }} options={[{ value: 'all', label: '全部类型' }, ...ruleTypeOptions.map(k => ({ value: k, label: k }))]} />
        </FilterField>
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          description="当前筛选条件下无报警统计行"
          reason={range && !inRange(meta.demoDay)
            ? `统计日 ${meta.demoDay || '--'} 不在所选日期范围内，报警事件按统计日出数`
            : '当前筛选条件下没有数据，调整筛选后重试'}
          next="重置筛选"
          nextLabel="重置筛选"
          onNext={handleReset}
        />
      ) : (
        <Table
          rowKey="deviceName"
          size="small"
          scroll={{ x: 1740 }}
          dataSource={rows}
          columns={columns}
          rowClassName={(r) => (r.slaBreach > 0 ? 'row-sla-breach' : '')}
        />
      )}
      {exportTasks.length > 0 && (
        <Card size="small" title="导出任务" style={{ marginTop: 12 }}>
          <Table
            rowKey="exportId" size="small" pagination={false}
            dataSource={exportTasks}
            columns={[
              { title: '任务号', dataIndex: 'exportId', width: 180 },
              { title: '状态', dataIndex: 'status', width: 90, render: v => <StatusTag value={v} /> },
              { title: '创建时间', dataIndex: 'createdAt', width: 170 },
              { title: '口径截止', dataIndex: 'statsCutoff', width: 170, render: v => v || '--' },
              { title: '说明', dataIndex: 'note', ellipsis: true, render: v => v || '--' },
              { title: '操作', width: 80, render: (_, r) => <Button type="link" size="small" onClick={() => handleDownload(r)}>下载</Button> },
            ]}
          />
        </Card>
      )}
    </>
  );
}
