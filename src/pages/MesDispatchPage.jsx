import React, { useMemo, useState } from 'react';
import { App, Button, Card, Input, Select, Space, Table, Tag, Tooltip } from 'antd';
import { Download, FileDown } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FilterBar, { FilterField } from '../components/FilterBar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import DegradedBanner from '../components/DegradedBanner.jsx';
import StatusTag from '../components/StatusTag.jsx';
import { useDemoState, useDemoActions } from '../state/DemoStore.jsx';
import { selectMesDispatch, selectExportTasks } from '../state/selectors.js';
// 演示内置 NC 程序文件（?raw 内联进 bundle，file:// 双击打开也能下载；
// 1.NC/2.NC/3.NC 来自客户交付，见 程序文件/ 与 业务现状.md 2026-11-27 条目）
import nc1 from '../assets/programs/1.NC?raw';
import nc2 from '../assets/programs/2.NC?raw';
import nc3 from '../assets/programs/3.NC?raw';

const THEME = 'mes-dispatch';

const NC_FILE_CONTENTS = { '1.NC': nc1, '2.NC': nc2, '3.NC': nc3 };

const statusTag = (v) => {
  const color = { 成功: 'success', 失败: 'error' }[v] || 'default';
  return <Tag color={color}>{v || '--'}</Tag>;
};

// MES 程序下发记录（2026-11-30 新增）：MES 下发 NC 程序文件到设备台账的只读留痕，
// 数据来自 MES 系统，本页不提供新增 / 编辑 / 删除；程序文件可下载原始 NC 文件。
// 口径：程序与设备的对应关系由 MES 下发自动建立（绑定级 MES 程序下发主设备），
// 同一程序文件可跨工单连续使用（详见 docs/程序文件比对与工艺参数比对_需求分析与方案.md §10）。
export default function MesDispatchPage() {
  const { message } = App.useApp();
  const state = useDemoState();
  const actions = useDemoActions();
  const meta = state.meta;

  const [kw, setKw] = useState('');
  const [device, setDevice] = useState('all');
  const [status, setStatus] = useState(null);

  const records = useMemo(() => selectMesDispatch(state), [state]);
  const deviceOptions = useMemo(() => {
    const seen = new Map();
    for (const r of records) seen.set(r.targetDeviceId, r.targetDeviceName);
    return [...seen.entries()].map(([id, name]) => ({ value: id, label: `${name}（${id}）` }));
  }, [records]);

  const rows = useMemo(() => records.filter((r) => {
    if (device !== 'all' && r.targetDeviceId !== device) return false;
    if (status && r.status !== status) return false;
    if (kw) {
      const hay = [r.dispatchId, r.programFile, r.programNo, r.partNo, r.process, r.targetDeviceName, r.dispatcher]
        .join(' ').toLowerCase();
      if (!hay.includes(kw.trim().toLowerCase())) return false;
    }
    return true;
  }), [records, device, status, kw]);

  const exportTasks = useMemo(
    () => selectExportTasks(state).filter(t => t.theme === THEME),
    [state],
  );

  const handleExport = () => {
    const res = actions.createExportTask(THEME, { device: device === 'all' ? '' : device, status: status || '' });
    res.ok ? message.success(res.message) : message.error(res.message);
  };
  // Blob 方式下载：file:// 协议下 <a download> 属性会被浏览器忽略导致页面跳转，
  // fetch 本地文件又被 CORS 拦截，故演示内置文件内容（?raw）用 Blob URL 触发下载
  const handleDownload = (r) => {
    const content = NC_FILE_CONTENTS[r.programFile];
    if (!content) {
      message.error(`未内置程序文件 ${r.programFile}`);
      return;
    }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = r.programFile;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    message.success(`程序文件 ${r.programFile}（${r.version}）开始下载`);
  };
  const handleReset = () => { setKw(''); setDevice('all'); setStatus(null); };

  const columns = [
    { title: '下发单号', dataIndex: 'dispatchId', fixed: 'left', width: 150 },
    {
      title: '程序文件', dataIndex: 'programFile', width: 130,
      render: (v, r) => (
        <Space size={4}>
          <FileDown size={13} color="#1668dc" />
          <a onClick={(e) => { e.preventDefault(); handleDownload(r); }}>{v}</a>
        </Space>
      ),
    },
    { title: '版本', dataIndex: 'version', width: 70 },
    { title: '程序号', dataIndex: 'programNo', width: 80, render: v => v || '--' },
    { title: '零件号', dataIndex: 'partNo', width: 100, render: v => v || '--' },
    { title: '工序', dataIndex: 'process', width: 200, ellipsis: true, render: v => v || '--' },
    { title: '目标设备', dataIndex: 'targetDeviceName', width: 150, render: (v, r) => `${v || '--'}（${r.targetDeviceId || '--'}）` },
    { title: '文件大小', dataIndex: 'fileSize', width: 85, render: v => v || '--' },
    {
      title: 'MD5', dataIndex: 'md5', width: 130, ellipsis: true,
      render: v => (v ? <Tooltip title={v}><span style={{ fontFamily: 'monospace' }}>{v}</span></Tooltip> : '--'),
    },
    { title: '下发人', dataIndex: 'dispatcher', width: 80, render: v => v || '--' },
    { title: '下发时间', dataIndex: 'dispatchTime', width: 160, render: v => v || '--' },
    { title: '状态', dataIndex: 'status', width: 75, render: v => statusTag(v) },
    { title: '结果 / 失败原因', dataIndex: 'result', width: 190, ellipsis: true, render: v => v || '--' },
    { title: '备注', dataIndex: 'note', ellipsis: true, render: v => v || '--' },
  ];

  return (
    <>
      <PageHeader
        title="MES程序下发记录"
        subtitle={`统计日 ${meta.demoDay || '--'} · 口径截止 ${meta.lastSampleAt || '--'}`}
      />
      <DegradedBanner meta={meta} />
      <FilterBar onQuery={() => {}} onReset={handleReset} extra={<span style={{ fontSize: 12, color: '#8a97a3' }}>共 {rows.length} 条</span>}>
        <FilterField label="关键词">
          <Input style={{ width: 240 }} allowClear placeholder="下发单号 / 程序文件 / 程序号 / 设备" value={kw} onChange={e => setKw(e.target.value)} />
        </FilterField>
        <FilterField label="目标设备">
          <Select style={{ width: 200 }} allowClear placeholder="全部设备" value={device === 'all' ? undefined : device}
            onChange={v => setDevice(v || 'all')} options={[{ value: 'all', label: '全部设备' }, ...deviceOptions]}
            showSearch optionFilterProp="label" />
        </FilterField>
        <FilterField label="状态">
          <Select style={{ width: 110 }} allowClear placeholder="请选择" value={status} onChange={setStatus}
            options={['成功', '失败'].map(v => ({ value: v, label: v }))} />
        </FilterField>
      </FilterBar>
      <Card size="small">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" icon={<Download size={14} />} onClick={handleExport}>导出</Button>
        </Space>
        {rows.length === 0 ? (
          <EmptyState
            description="当前筛选条件下无程序下发记录"
            reason="当前筛选条件下没有数据，调整筛选后重试"
            next="重置筛选"
            nextLabel="重置筛选"
            onNext={handleReset}
          />
        ) : (
          <Table
            rowKey="dispatchId" size="small" scroll={{ x: 1700 }}
            dataSource={rows} columns={columns}
          />
        )}
      </Card>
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
              { title: '操作', width: 80, render: (_, r) => <Button type="link" size="small" onClick={() => message.success(`导出任务 ${r.exportId} 已创建`)}>下载</Button> },
            ]}
          />
        </Card>
      )}
    </>
  );
}
