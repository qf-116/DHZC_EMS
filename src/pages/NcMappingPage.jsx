import React, { useMemo, useState } from 'react';
import { App, Button, Card, Input, Modal, Select, Space, Table, Tag } from 'antd';
import { ArrowRightLeft } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FilterBar, { FilterField } from '../components/FilterBar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ncMappingRules } from '../data/demo/ncMapping.js';
import { metrics } from '../data/demo/metrics.js';

// NC 参数映射配置（2026-11-30 新增）：NC 参数槽位 ↔ 指标编码的全局字典，
// 按 CNC 系统族配置一次、全厂设备复用（docs/程序文件比对与工艺参数比对_需求分析与方案.md §10.6）。
// —— 映射目标端是平台指标编码（客户侧约定），无法纯后端自动推断，故做人工确认配置页；
//    系统按指标语义预填推荐值，人只复核口径与例外。
// —— 倍率（进给/主轴）NC 中不存在：取面板采集值，默认 100%，与 NC 无关；
// —— 当前程序号：MES 下发时携带文件编码，具体值域待 MES 对接确认（拍板项 15），暂未映射。
// 配置交互为页面内演示编辑（同基础配置页口径），不写入快照。

const FAMILY_OPTIONS = ['三菱', '西门子', '发那科', '广数', '其他'];
// 取值口径已统一为「实际值」（2026-11-30 需求方确认：采集均为模块实际数值），不再提供选择
const FIXED_CALIBER = '实际值';

const statusTag = (v) => (
  <Tag color={v === '已映射' ? 'success' : 'warning'}>{v || '--'}</Tag>
);

export default function NcMappingPage() {
  const { message } = App.useApp();

  // 页面内演示编辑：初始取种子，保存只改本页状态（不写入快照）
  const [rows, setRows] = useState(ncMappingRules);
  const [family, setFamily] = useState('三菱');
  const [kw, setKw] = useState('');
  const [qStatus, setQStatus] = useState(null);
  const [editing, setEditing] = useState(null); // { id, metricCode, caliber, note }
  const [saving, setSaving] = useState(false);

  const metricOptions = useMemo(
    () => metrics.filter(m => m.metricCode?.startsWith('M.'))
      .map(m => ({ value: m.metricCode, label: `${m.name}（${m.metricCode}）` })),
    [],
  );

  const filtered = useMemo(() => rows.filter((r) => {
    if (r.family !== family) return false;
    if (qStatus && r.status !== qStatus) return false;
    if (kw) {
      const hay = [r.slot, r.meaning, r.metricCode, r.metricName, r.note].join(' ').toLowerCase();
      if (!hay.includes(kw.trim().toLowerCase())) return false;
    }
    return true;
  }), [rows, family, qStatus, kw]);

  const openEdit = (r) => setEditing({ id: r.id, metricCode: r.metricCode !== '--' ? r.metricCode : undefined, note: r.note === '--' ? '' : r.note, slot: r.slot, family: r.family });
  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setRows((prev) => prev.map((r) => {
        if (r.id !== editing.id) return r;
        const code = editing.metricCode || '--';
        const caliber = code === '--' ? '--' : FIXED_CALIBER;
        return {
          ...r,
          metricCode: code,
          metricName: code === '--' ? '--' : (metrics.find(m => m.metricCode === code)?.name || '--'),
          caliber,
          status: code === '--' ? '未映射' : '已映射',
          note: editing.note?.trim() || '--',
          user: '李明',
          time: '2026-09-16 16:41:08',
        };
      }));
      setSaving(false);
      setEditing(null);
      message.success(`映射配置已保存（${editing.family} · ${editing.slot}）`);
    }, 300);
  };

  const columns = [
    { title: 'NC参数槽位', dataIndex: 'slot', width: 110, fixed: 'left', render: (v) => <strong>{v}</strong> },
    { title: '含义', dataIndex: 'meaning', width: 240, ellipsis: true },
    {
      title: '映射指标编码', dataIndex: 'metricCode', width: 150,
      render: (v, r) => (v === '--' ? <Tag>未绑定</Tag> : <span style={{ fontFamily: 'monospace' }}>{v}</span>),
    },
    { title: '指标名称', dataIndex: 'metricName', width: 100, render: v => v || '--' },
    {
      title: '取值口径', dataIndex: 'caliber', width: 210, ellipsis: true,
      render: v => (v === '--' ? '--' : <Tag color="geekblue">{v}</Tag>),
    },
    { title: '状态', dataIndex: 'status', width: 85, render: statusTag },
    { title: '单位 / 换算口径', dataIndex: 'unitNote', width: 260, ellipsis: true, render: v => v || '--' },
    { title: '更新人', dataIndex: 'user', width: 75, render: v => v || '--' },
    { title: '更新时间', dataIndex: 'time', width: 150, render: v => v || '--' },
    { title: '备注', dataIndex: 'note', ellipsis: true, render: v => v || '--' },
    {
      title: '操作', width: 70, fixed: 'right',
      render: (_, r) => <a onClick={() => openEdit(r)}>编辑</a>,
    },
  ];

  const familyStats = useMemo(() => {
    const list = rows.filter(r => r.family === family);
    return { total: list.length, mapped: list.filter(r => r.status === '已映射').length };
  }, [rows, family]);

  return (
    <>
      <PageHeader />
      <FilterBar onQuery={() => {}} onReset={() => { setKw(''); setQStatus(null); }} extra={<span style={{ fontSize: 12, color: '#8a97a3' }}>共 {filtered.length} 条</span>}>
        <FilterField label="系统族">
          <Select style={{ width: 140 }} value={family} onChange={setFamily} options={FAMILY_OPTIONS.map(v => ({ value: v, label: v === '其他' ? '其他（FAGOR/宝元等）' : v }))} />
        </FilterField>
        <FilterField label="状态">
          <Select style={{ width: 110 }} allowClear placeholder="请选择" value={qStatus} onChange={setQStatus} options={['已映射', '未映射'].map(v => ({ value: v, label: v }))} />
        </FilterField>
        <FilterField label="关键词">
          <Input style={{ width: 220 }} allowClear placeholder="槽位 / 含义 / 指标编码" value={kw} onChange={e => setKw(e.target.value)} />
        </FilterField>
      </FilterBar>
      <Card size="small" title={<Space size={8}><ArrowRightLeft size={14} />NC 参数槽位 ↔ 指标编码字典（{family} · 已映射 {familyStats.mapped}/{familyStats.total}）</Space>}>
        <Space direction="vertical" size={2} style={{ marginBottom: 12 }}>
          <span style={{ fontSize: 12, color: '#8a97a3' }}>按 CNC 系统族配置一次，全厂同族设备复用；NC 换版 / 换程序不影响本字典。本页只放 NC 程序中真实存在的参数槽位（S / F / 当前程序号）。</span>
          <span style={{ fontSize: 12, color: '#8a97a3' }}>
            进给倍率 / 主轴倍率不在本页：它们不是 NC 参数（NC 里没有，默认 100%），是机床面板采集值，
            在比对中作为折算系数（期望值 = NC 基准 × 倍率）；其授权范围（如进给倍率超 120% 报警）请配置为对应倍率指标上的报警规则。
          </span>
        </Space>
        {filtered.length === 0 ? (
          <EmptyState
            description="当前筛选条件下无映射配置行"
            reason="当前筛选条件下没有数据，调整筛选后重试"
            next="重置筛选"
            nextLabel="重置筛选"
            onNext={() => { setKw(''); setQStatus(null); }}
          />
        ) : (
          <Table rowKey="id" size="small" scroll={{ x: 1500 }} dataSource={filtered} columns={columns} />
        )}
      </Card>
      <Modal
        open={!!editing}
        title={`编辑映射（${editing?.family || ''} · ${editing?.slot || ''}）`}
        onCancel={() => setEditing(null)}
        onOk={handleSave}
        okText="保存"
        confirmLoading={saving}
        destroyOnClose
      >
        <Space direction="vertical" size={12} style={{ width: '100%', marginTop: 12 }}>
          <div>
            <div style={{ marginBottom: 6, fontSize: 13 }}>映射指标编码（留空 = 未映射，比对判「不适用」）</div>
            <Select
              style={{ width: '100%' }} allowClear showSearch optionFilterProp="label"
              placeholder="选择指标编码"
              value={editing?.metricCode}
              onChange={(v) => setEditing(e => ({ ...e, metricCode: v || undefined }))}
              options={metricOptions}
            />
          </div>
          <div>
            <div style={{ marginBottom: 6, fontSize: 13 }}>备注</div>
            <Input.TextArea rows={2} value={editing?.note} onChange={e => setEditing(cur => ({ ...cur, note: e.target.value }))} placeholder="选填" />
          </div>
        </Space>
      </Modal>
    </>
  );
}
