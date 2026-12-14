// ============================================================
// 透传产品指标（/iot-passthrough · 数据接入域）
// 2026-12-14 新增：IoT 平台部分产品直接透传设备原始数据、未解析为物模型，
// 指标只有英文代码。本页列出透传产品，逐项维护代码指标的中文显示名称：
//   - 产品与代码指标随平台只读同步，本页只改中文名称（可部分命名）；
//   - 保存后，绑定向导自动发现指标、监控勾选、绑定详情与实时监测按「中文名（代码）」显示；
//   - 未命名的指标回退显示英文代码，不留空白。
// 数据来源：entities.passThroughProductsById（种子 src/data/demo/passthrough.js）。
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';
import { App, Button, Card, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { Pencil, RefreshCw, Search } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FilterBar, { FilterField } from '../components/FilterBar.jsx';
import { useDemoState, useDemoActions } from '../state/DemoStore.jsx';
import { namingStateOf } from '../domain/metricNaming.js';

const STATUS_COLOR = { 未命名: 'default', 部分命名: 'orange', 已命名: 'green' };
const STATUS_OPTIONS = ['未命名', '部分命名', '已命名'];

// ---------- 指标中文名称编辑弹窗 ----------
function MetricNameModal({ productId, open, onClose }) {
  const state = useDemoState();
  const actions = useDemoActions();
  const { message } = App.useApp();
  const product = productId ? state.entities.passThroughProductsById?.[productId] : null;
  const [draft, setDraft] = useState({});
  const [keyword, setKeyword] = useState('');

  // 每次打开按已保存名称初始化草稿；关闭不保存即丢弃
  useEffect(() => {
    if (!open || !product) return;
    setDraft(Object.fromEntries((product.fields || []).map((f) => [f.code, f.name || ''])));
    setKeyword('');
  }, [open, productId]); // eslint-disable-line react-hooks/exhaustive-deps

  const fields = product?.fields || [];
  const rows = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    return fields.filter((f) => !k
      || f.code.toLowerCase().includes(k)
      || (f.name || '').toLowerCase().includes(k)
      || (f.description || '').toLowerCase().includes(k));
  }, [fields, keyword]);
  const named = fields.filter((f) => String(draft[f.code] || '').trim()).length;

  const doSave = () => {
    const names = fields.map((f) => ({ code: f.code, name: String(draft[f.code] || '').trim() }));
    const res = actions.savePassthroughNames(productId, names);
    if (!res.ok) { message.error(res.message); return; }
    message.success(res.message);
    onClose();
  };

  return (
    <Modal
      title={`编辑指标中文名称 · ${product?.productName || '--'}`}
      width={980}
      open={open}
      onCancel={onClose}
      footer={(
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, color: '#5d6b78' }}>
            已命名 <b>{named}</b> / {fields.length} 项；未命名的指标在数据接入时显示英文代码
          </span>
          <Space>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" onClick={doSave}>保存</Button>
          </Space>
        </Space>
      )}
    >
      <Space wrap size={8} style={{ marginBottom: 10 }}>
        <Tag color="geekblue">透传未解析</Tag>
        <span style={{ fontSize: 12, color: '#5d6b78' }}>产品编码：{product?.productCode || '--'}</span>
        <span style={{ fontSize: 12, color: '#5d6b78' }}>代码指标只读，随物联网平台同步</span>
        <Input
          allowClear size="small" style={{ width: 230 }}
          prefix={<Search size={13} />}
          placeholder="搜索代码 / 中文名称 / 协议注释"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </Space>
      <Table
        rowKey="code"
        size="small"
        dataSource={rows}
        pagination={false}
        scroll={{ y: 430 }}
        columns={[
          {
            title: '代码指标', dataIndex: 'code', width: 190,
            render: (v, f) => (
              <Space direction="vertical" size={0}>
                <Typography.Text code copyable={{ tooltips: ['复制代码', '已复制'] }}>{v}</Typography.Text>
                {f.group && f.group !== '基础信息' && <span style={{ fontSize: 11, color: '#8a97a3' }}>{f.group}</span>}
              </Space>
            ),
          },
          { title: '协议注释（只读）', dataIndex: 'description', width: 210, render: (v) => v || '--' },
          { title: '数据类型', dataIndex: 'dataType', width: 80, render: (v) => v || '--' },
          { title: '示例值', dataIndex: 'sample', width: 170, ellipsis: true, render: (v) => v || '--' },
          {
            title: '中文名称', width: 240,
            render: (_, f) => (
              <Input
                size="small"
                maxLength={30}
                placeholder="请输入中文名称"
                value={draft[f.code] ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, [f.code]: e.target.value }))}
              />
            ),
          },
          {
            title: '接入显示', width: 180,
            render: (_, f) => {
              const name = String(draft[f.code] || '').trim();
              return <span style={{ color: name ? '#1f2937' : '#8a97a3' }}>{name ? `${name}（${f.code}）` : f.code}</span>;
            },
          },
        ]}
      />
    </Modal>
  );
}

// ---------- 主页面 ----------
export default function PassthroughProductPage() {
  const state = useDemoState();
  const actions = useDemoActions();
  const { message } = App.useApp();

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('all');
  const [editingId, setEditingId] = useState(null);

  const products = useMemo(
    () => Object.values(state.entities.passThroughProductsById || {}),
    [state.entities.passThroughProductsById],
  );
  const sourceCountOf = (product) => Object.values(state.entities.sourceDevicesById || {})
    .filter((s) => s.product === product.productName).length;

  const rows = useMemo(() => products
    .map((p) => ({ ...p, naming: namingStateOf(p), sourceCount: sourceCountOf(p) }))
    .filter((p) => {
      const k = appliedKeyword.trim().toLowerCase();
      if (k && ![p.productName, p.productCode, p.protocol, p.accessMode]
        .some((v) => String(v || '').toLowerCase().includes(k))) return false;
      if (appliedStatus !== 'all' && p.naming.status !== appliedStatus) return false;
      return true;
    }), [products, appliedKeyword, appliedStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetFilters = () => {
    setKeyword(''); setStatusFilter('all');
    setAppliedKeyword(''); setAppliedStatus('all');
  };

  const sync = () => {
    const res = actions.syncPassthroughProducts();
    if (res.ok) message.success(res.message);
    else message.error(res.message);
  };

  return (
    <>
      <PageHeader />
      <FilterBar
        onQuery={() => { setAppliedKeyword(keyword); setAppliedStatus(statusFilter); }}
        onReset={resetFilters}
      >
        <FilterField label="产品关键词">
          <Input
            allowClear style={{ width: 240 }}
            prefix={<Search size={13} />}
            placeholder="产品名称 / 编码 / 协议 / 接入方式"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </FilterField>
        <FilterField label="命名状态">
          <Select
            style={{ width: 150 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: 'all', label: '全部' }, ...STATUS_OPTIONS.map((s) => ({ value: s, label: s }))]}
          />
        </FilterField>
      </FilterBar>

      <Card size="small">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button icon={<RefreshCw size={14} />} onClick={sync}>同步透传产品</Button>
        </Space>
        <Table
          rowKey="productId"
          size="small"
          dataSource={rows}
          pagination={false}
          columns={[
            {
              title: '产品名称', width: 240,
              render: (_, p) => (
                <Space size={6} wrap>
                  <b>{p.productName}</b>
                  <Tag color="geekblue">透传</Tag>
                </Space>
              ),
            },
            { title: '产品编码', dataIndex: 'productCode', width: 150 },
            { title: '接入方式 / 协议', width: 170, render: (_, p) => `${p.accessMode || '透传（未解析物模型）'} / ${p.protocol || '--'}` },
            { title: '来源设备', width: 90, render: (_, p) => `${p.sourceCount} 个` },
            { title: '代码指标', width: 90, render: (_, p) => `${p.naming.total} 项` },
            {
              title: '已命名', width: 110,
              render: (_, p) => (
                <span>
                  <b>{p.naming.named}</b> / {p.naming.total} 项
                </span>
              ),
            },
            {
              title: '命名状态', width: 100,
              render: (_, p) => <Tag color={STATUS_COLOR[p.naming.status]}>{p.naming.status}</Tag>,
            },
            { title: '最近同步时间', width: 150, render: (_, p) => p.syncTime || '--' },
            {
              title: '操作', width: 140, fixed: 'right',
              render: (_, p) => (
                <Button type="link" size="small" icon={<Pencil size={13} />} style={{ paddingInline: 4 }} onClick={() => setEditingId(p.productId)}>
                  编辑指标名称
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <MetricNameModal
        productId={editingId}
        open={!!editingId}
        onClose={() => setEditingId(null)}
      />
    </>
  );
}
