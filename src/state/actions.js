// ============================================================
// 动作层（§5.1 / §5.2 / §9 跨模块动作矩阵）
// 职责：入参预校验 → 构造符合 §5.1 结构的 action → dispatch；
//       返回 { ok, message, refs } 作为用户反馈（toast 只作辅助，状态变化以 reducer 为准）。
// 幂等键按设计约束构造，重复请求由 reducer 命中登记后返回同一结果。
// ============================================================

import { canAlarmTransition } from '../domain/alarm.js';
import { canRepairTransition } from '../domain/repair.js';
import { validateOutbound, validateReturn, validateSpareDraft } from '../domain/spare.js';

let actionSeq = 0;
const nextActionId = () => `demo-action-20260916-${String(++actionSeq).padStart(4, '0')}`;

export function createDemoActions(state, dispatch) {
  const E = state.entities;
  const actor = state.meta.actorContext || { userId: 'demo-user', userName: '管理员', source: 'host-context' };

  const act = (type, payload, idempotencyKey) => {
    // Action 结果契约：返回 reducer 的真实结果 { ok, message, refs }（meta.lastAction）
    return dispatch({ type, payload, actorContext: actor, actionId: nextActionId(), idempotencyKey, at: undefined });
  };
  const fail = (message) => ({ ok: false, message, refs: {} });

  return {
    // ---------- 设备生命周期（简化流程） ----------
    createLifecycleTask(payload = {}) {
      const taskId = `LT-${String(Object.keys(E.lifecycleTasksById || {}).length + 1).padStart(3, '0')}`;
      const taskNo = `LCT-${String(state.meta.demoDay || '2026-09-18').replaceAll('-', '')}-${String(Object.keys(E.lifecycleTasksById || {}).length + 1).padStart(3, '0')}`;
      if (!(payload.equipmentName || '').trim()) return fail('设备名称必填');
      if (!(payload.model || '').trim()) return fail('型号必填');
      if (!(payload.brand || '').trim()) return fail('品牌必填');
      if (!(payload.quantity > 0)) return fail('数量必须大于 0');
      if (!(payload.shipDate || '').trim()) return fail('发货时间必填');
      if (!(payload.contractNo || '').trim()) return fail('合同号必填');
      if (!(payload.useDept || '').trim()) return fail('使用部门必填');
      if ((payload.sourceType || 'MANUAL') === 'MANUAL' && !(payload.sourceNote || '').trim()) return fail('手工新增必须填写来源说明');
      act('lifecycle/createTask', {
        taskId,
        taskNo,
        sourceType: payload.sourceType || 'MANUAL',
        equipmentName: payload.equipmentName.trim(),
        model: payload.model.trim(),
        quantity: Number(payload.quantity),
        brand: payload.brand.trim(),
        supplier: payload.supplier || '--',
        purchaseOrderNo: payload.purchaseOrderNo || '--',
        contractNo: payload.contractNo.trim(),
        shipDate: payload.shipDate,
        useDept: payload.useDept,
        trialOwner: payload.trialOwner || actor.userName,
        attachments: payload.attachments || [],
      }, `lifecycle-create:${taskId}`);
      return { ok: true, message: `采购入账任务 ${taskNo} 已创建`, refs: { taskId, taskNo } };
    },
    submitLifecycleProcurement(taskId, payload = {}) {
      const task = E.lifecycleTasksById?.[taskId];
      if (!task) return fail('生命周期任务不存在');
      if (!['采购入账待提交', '采购入账待修改', '试用不合格退回'].includes(task.status)) return fail(`当前状态「${task.status}」不能提交采购入账`);
      if (!(payload.equipmentName || task.equipmentName || '').trim()) return fail('设备名称必填');
      if (!(payload.model || task.model || '').trim()) return fail('型号必填');
      if (!(payload.brand || task.brand || '').trim()) return fail('品牌必填');
      if (!((payload.quantity ?? task.quantity) > 0)) return fail('数量必须大于 0');
      if (!(payload.shipDate || task.shipDate)) return fail('发货时间必填');
      if (!(payload.contractNo || task.contractNo || '').trim()) return fail('合同号必填');
      act('lifecycle/submitProcurement', { taskId, ...payload }, `lifecycle-procurement:${taskId}:v${(task.version || 0) + 1}`);
      return { ok: true, message: '采购入账已提交，已生成使用部门试用确认任务', refs: { taskId } };
    },
    confirmLifecycleTrial(taskId, payload = {}) {
      const task = E.lifecycleTasksById?.[taskId];
      if (!task) return fail('生命周期任务不存在');
      if (task.status !== '使用部门试用确认中') return fail(`当前状态「${task.status}」不能试用确认`);
      if (!['合格', '不合格'].includes(payload.result)) return fail('请选择试用结论');
      if (!(payload.opinion || '').trim()) return fail('试用意见必填');
      if (payload.result === '不合格' && !(payload.problem || '').trim()) return fail('不合格时必须填写主要问题');
      act('lifecycle/confirmTrial', { taskId, result: payload.result, opinion: payload.opinion, problem: payload.problem || '' }, `lifecycle-trial:${taskId}:v${(task.version || 0) + 1}`);
      return { ok: true, message: payload.result === '合格' ? '试用确认合格，已转设备手续入账' : '试用确认不合格，已退回采购', refs: { taskId } };
    },
    registerLifecycleDevice(taskId, payload = {}) {
      const task = E.lifecycleTasksById?.[taskId];
      if (!task) return fail('生命周期任务不存在');
      if (task.status !== '待设备手续入账') return fail(`当前状态「${task.status}」不能办理设备入账`);
      if (!(payload.acceptanceFile || '').trim()) return fail('验收单附件必传');
      if (!(payload.archiveFile || '').trim()) return fail('设备档案附件必传');
      if (!(payload.owner || '').trim()) return fail('设备负责人必填');
      if (!(payload.workshopName || '').trim()) return fail('车间必填');
      act('lifecycle/registerDevice', { taskId, ...payload }, `lifecycle-register:${taskId}:v${(task.version || 0) + 1}`);
      return { ok: true, message: '设备手续已办理，设备台账已入账', refs: { taskId } };
    },
    createAssetChange(payload = {}) {
      if (!payload.deviceId) return fail('设备必选');
      const device = E.devicesById?.[payload.deviceId];
      if (!device) return fail('设备不存在');
      if (device.lifecycleStatus === '报废/归档') return fail('已报废归档设备不能发起变更');
      if (!['调拨', '改造', '借用', '外送'].includes(payload.type)) return fail('变更类型不合法');
      if (!(payload.reason || '').trim()) return fail('变更原因必填');
      const changeId = `ACG-${String(Object.keys(E.assetChangeRecordsById || {}).length + 1).padStart(3, '0')}`;
      const from = { dept: device.workshopName || '--', owner: device.owner || '--', lifecycleStatus: device.lifecycleStatus };
      act('lifecycle/createChange', { changeId, changeNo: `变更-${String(state.meta.demoDay || '').replaceAll('-', '')}-${String(Object.keys(E.assetChangeRecordsById || {}).length + 1).padStart(3, '0')}`, from, ...payload }, `lifecycle-change:${changeId}`);
      return { ok: true, message: '资产变更申请已提交', refs: { changeId } };
    },
    approveAssetChange(changeId, approved = true, opinion = '') {
      const record = E.assetChangeRecordsById?.[changeId];
      if (!record) return fail('变更申请不存在');
      if (record.status !== '待审批') return fail(`当前状态「${record.status}」不能审批`);
      act('lifecycle/approveChange', { changeId, approved, opinion }, `lifecycle-change-approve:${changeId}:v${record.version || 0}`);
      return { ok: true, message: approved ? '变更申请已审批通过' : '变更申请已驳回', refs: { changeId } };
    },
    completeAssetChange(changeId, payload = {}) {
      const record = E.assetChangeRecordsById?.[changeId];
      if (!record) return fail('变更申请不存在');
      if (record.status !== '审批通过') return fail(`当前状态「${record.status}」不能执行`);
      act('lifecycle/completeChange', { changeId, ...payload }, `lifecycle-change-complete:${changeId}:v${record.version || 0}`);
      return { ok: true, message: '资产变更已执行并写入设备履历', refs: { changeId } };
    },
    createIdleApplication(payload = {}) {
      if (!payload.deviceId) return fail('设备必选');
      const device = E.devicesById?.[payload.deviceId];
      if (!device) return fail('设备不存在');
      if (device.lifecycleStatus !== '在用') return fail(`当前设备状态「${device.lifecycleStatus}」不能申请闲置`);
      if (Object.values(E.idleApplicationsById || {}).some(r => r.deviceId === payload.deviceId && ['复核中', '待审批'].includes(r.status))) return fail('该设备已有闲置复核单');
      if (!(payload.reason || '').trim()) return fail('闲置原因必填');
      const idleId = `IDLE-${String(Object.keys(E.idleApplicationsById || {}).length + 1).padStart(3, '0')}`;
      act('lifecycle/createIdle', { idleId, idleNo: `闲置-${String(state.meta.demoDay || '').replaceAll('-', '')}-${String(Object.keys(E.idleApplicationsById || {}).length + 1).padStart(3, '0')}`, ...payload }, `lifecycle-idle:${idleId}`);
      return { ok: true, message: '闲置申请已提交', refs: { idleId } };
    },
    reviewIdleApplication(idleId, result, opinion = '') {
      const record = E.idleApplicationsById?.[idleId];
      if (!record) return fail('闲置申请不存在');
      if (!['复核中', '待审批'].includes(record.status)) return fail(`当前状态「${record.status}」不能复核`);
      if (!['继续闲置', '再启用', '转报废'].includes(result)) return fail('复核结论不合法');
      act('lifecycle/reviewIdle', { idleId, result, opinion }, `lifecycle-idle-review:${idleId}:v${record.version || 0}`);
      return { ok: true, message: `闲置复核已提交：${result}`, refs: { idleId } };
    },
    createScrapApplication(payload = {}) {
      if (!payload.deviceId) return fail('设备必选');
      const device = E.devicesById?.[payload.deviceId];
      if (!device) return fail('设备不存在');
      if (['报废/归档', '报废申请中'].includes(device.lifecycleStatus)) return fail(`当前设备状态「${device.lifecycleStatus}」不能重复申请报废`);
      if (Object.values(E.scrapApplicationsById || {}).some(r => r.deviceId === payload.deviceId && !['鉴定未通过'].includes(r.status))) return fail('该设备已有报废流程单');
      if (!(payload.reason || '').trim()) return fail('报废原因必填');
      const scrapId = `SCR-${String(Object.keys(E.scrapApplicationsById || {}).length + 1).padStart(3, '0')}`;
      act('lifecycle/createScrap', { scrapId, scrapNo: `报废-${String(state.meta.demoDay || '').replaceAll('-', '')}-${String(Object.keys(E.scrapApplicationsById || {}).length + 1).padStart(3, '0')}`, ...payload }, `lifecycle-scrap:${scrapId}`);
      return { ok: true, message: '报废申请已提交，等待技术鉴定', refs: { scrapId } };
    },
    appraiseScrap(scrapId, result, opinion = '') {
      const record = E.scrapApplicationsById?.[scrapId];
      if (!record) return fail('报废申请不存在');
      if (record.status !== '技术鉴定中') return fail(`当前状态「${record.status}」不能鉴定`);
      if (!['同意报废', '不建议报废'].includes(result)) return fail('鉴定结论不合法');
      if (!(opinion || '').trim()) return fail('鉴定意见必填');
      act('lifecycle/appraiseScrap', { scrapId, result, opinion }, `lifecycle-scrap-appraise:${scrapId}:v${record.version || 0}`);
      return { ok: true, message: result === '同意报废' ? '技术鉴定通过，等待财务核销' : '技术鉴定未通过', refs: { scrapId } };
    },
    confirmScrapWriteOff(scrapId, payload = {}) {
      const record = E.scrapApplicationsById?.[scrapId];
      if (!record) return fail('报废申请不存在');
      if (record.status !== '待财务核销') return fail(`当前状态「${record.status}」不能核销`);
      if (!(payload.writeOffNo || '').trim()) return fail('财务核销单号必填');
      act('lifecycle/writeOffScrap', { scrapId, ...payload }, `lifecycle-scrap-writeoff:${scrapId}:v${record.version || 0}`);
      return { ok: true, message: '财务核销已确认，设备已报废', refs: { scrapId } };
    },
    archiveScrap(scrapId) {
      const record = E.scrapApplicationsById?.[scrapId];
      if (!record) return fail('报废申请不存在');
      if (record.status !== '已报废') return fail(`当前状态「${record.status}」不能归档`);
      act('lifecycle/archiveScrap', { scrapId }, `lifecycle-scrap-archive:${scrapId}:v${record.version || 0}`);
      return { ok: true, message: '报废记录已归档', refs: { scrapId } };
    },
    // ---------- 绑定 ----------
    saveBinding(deviceId, summary) {
      const draft = (state.ui.bindingDraftsByDeviceId || {})[`draft-${deviceId}`];
      if (!draft) return fail('没有待保存的绑定草稿');
      const current = E.bindingsByDeviceId[deviceId];
      const version = (current?.version || 0) + 1;
      act('binding/save', { deviceId, summary }, `binding:${deviceId}:v${version}`);
      return { ok: true, message: '绑定已保存，状态「待生效」；启用后生效', refs: { deviceId, version } };
    },
    enableBinding(deviceId) {
      const b = E.bindingsByDeviceId[deviceId];
      if (!b) return fail('该设备尚未创建绑定');
      if (!['待生效', '换绑中', '已停用'].includes(b.configStatus)) return fail(`当前状态「${b.configStatus}」不能启用`);
      // 透传 reducer 真实结果：启用前校验（至少 1 个启用来源等）失败时如实失败
      return act('binding/enable', { deviceId }, `binding-enable:${deviceId}:v${b.version}`);
    },
    disableBinding(deviceId, opts = {}) {
      const b = E.bindingsByDeviceId[deviceId];
      if (!b) return fail('该设备尚未创建绑定');
      if (b.configStatus !== '已启用') return fail(`当前状态「${b.configStatus}」不能停用`);
      return act('binding/disable', { deviceId, reason: opts?.reason || '' }, `binding-disable:${deviceId}:v${b.version}`);
    },
    deleteBinding(deviceId) {
      const b = E.bindingsByDeviceId[deviceId];
      if (!b) return fail('该设备尚未创建绑定');
      return act('binding/delete', { deviceId }, `binding-delete:${deviceId}:${b.bindingId}`);
    },
    addBindingSource(deviceId, source) {
      act('binding/addSource', { deviceId, source });
      return { ok: true, message: `已将 ${source.iotDeviceCode} 加入绑定草稿（未保存）`, refs: { deviceId } };
    },
    discardDraft(deviceId) {
      act('binding/discardDraft', { deviceId });
      return { ok: true, message: '已放弃未保存的绑定草稿', refs: { deviceId } };
    },
    removeBindingSource(deviceId, iotDeviceId) {
      act('binding/removeSource', { deviceId, iotDeviceId });
      return { ok: true, message: '已从绑定草稿移除（未保存）', refs: { deviceId } };
    },
    setDraftOee(deviceId, oee) {
      act('binding/setDraftOee', { deviceId, oee });
      return { ok: true, message: 'OEE 配置已更新（保存后随绑定生效）', refs: { deviceId } };
    },
    setDraftMesPrimarySource(deviceId, iotDeviceId) {
      return act('binding/setDraftMesPrimary', { deviceId, iotDeviceId });
    },
    setDraftSourcePropertyGroup(deviceId, iotDeviceId, propertyGroup) {
      // 绑定向导第 2 步：为已勾选来源选择所在产品的物模型属性分组（单选）
      return act('binding/setDraftPropertyGroup', { deviceId, iotDeviceId, propertyGroup });
    },
    saveOeeTemplate(payload) {
      // OEE 映射模板：按「物联网产品 + 设备类型」保存；同范围已存在时发布新版本
      return act('oeeTemplate/save', payload);
    },
    setDraftMetricMonitored(deviceId, source, metricCode) {
      // 监控指标勾选（绑定向导第 3 步）：作用于未保存草稿，保存时随草稿整体落库
      const iotDeviceId = typeof source === 'object' ? source.iotDeviceId : source;
      const iotDeviceCode = typeof source === 'object' ? source.iotDeviceCode : undefined;
      act('binding/setDraftMonitored', { deviceId, iotDeviceId, iotDeviceCode, metricCode });
      return { ok: true, message: '监控勾选已更新（草稿）', refs: { deviceId } };
    },
    setDraftMetricMonitoredValue(deviceId, source, metricCode, monitored) {
      const iotDeviceId = typeof source === 'object' ? source.iotDeviceId : source;
      const iotDeviceCode = typeof source === 'object' ? source.iotDeviceCode : undefined;
      act('binding/setDraftMonitored', { deviceId, iotDeviceId, iotDeviceCode, metricCode, monitored: !!monitored });
      return { ok: true, message: '监控勾选已更新（草稿）', refs: { deviceId } };
    },
    setMetricMonitored(deviceId, source, metricCode) {
      // 监控指标开关（监控指标配置 Tab）：直接作用于正式绑定，即时生效、不产生新版本
      const iotDeviceId = typeof source === 'object' ? source.iotDeviceId : source;
      const iotDeviceCode = typeof source === 'object' ? source.iotDeviceCode : undefined;
      act('binding/setMonitored', { deviceId, iotDeviceId, iotDeviceCode, metricCode });
      return { ok: true, message: '监控勾选已更新', refs: { deviceId } };
    },
    // 批量应用模板：按模板结构为每台设备构造绑定（IoT 来源编码演示模拟：
    // 由物联网平台按设备自动分配专属编码 IOT-2xx，全局唯一，不与已占用编码冲突）。
    // 2026-10 口径：应用模板 = 一次完成两步——① 创建绑定，接入指标按平台指标字典自动发现（全量存储）；
    // ② 监控勾选按模板预置（模板指标 monitored 标志映射到同编码指标）。

    // ---------- 透传产品指标命名 ----------
    savePassthroughNames(productId, names) {
      const product = E.passThroughProductsById?.[productId];
      if (!product) return fail('透传产品不存在');
      return act('passthrough/saveNames', { productId, names }, `passthrough-names:${productId}:v${(product.revision || 0) + 1}`);
    },
    syncPassthroughProducts() {
      return act('passthrough/sync', {}, `passthrough-sync:${state.meta.tick || 0}`);
    },

    // ---------- 实时 ----------
    refreshRealtime() {
      act('realtime/refresh', {});
      return { ok: true, message: '数据刷新完成', refs: {} };
    },
    setProviderMode(mode) {
      act('realtime/setProviderMode', { mode });
      const label = { 'mock-polling': '轮询', 'mock-subscription': '订阅', disconnect: '断开（降级）' }[mode];
      return { ok: true, message: `已切换为${label}`, refs: {} };
    },

    // ---------- 报警（三态状态机：已触发 → 处理中 → 已关闭） ----------
    ackAlarm(alarmId, { note }) {
      const alarm = E.alarmEventsById[alarmId];
      if (!alarm) return fail('报警事件不存在');
      if (!(note || '').trim()) return fail('确认必须填写说明');
      if (!canAlarmTransition(alarm.status, '处理中')) return fail(`当前状态「${alarm.status}」不能确认`);
      act('alarm/ack', { alarmId, note }, `ack:${alarmId}:v1`);
      return { ok: true, message: `已确认 ${alarm.id}，进入处理中；请填写处置措施与预计完成时间`, refs: { alarmId } };
    },
    // 处置：登记 / 更新二合一（弹窗预填上次内容）。填写恢复说明或恢复口径为「人工处置关闭」时提交即关闭，
    // 关闭前置校验不通过时照常记录处置但不关闭，返回阻塞原因。
    handleAlarm(alarmId, { measure, expectedAt, recoveryNote }) {
      const alarm = E.alarmEventsById[alarmId];
      if (!alarm) return fail('报警事件不存在');
      if (!(measure || '').trim()) return fail('处置必须填写措施');
      if (alarm.status === '已触发') return fail('请先确认报警（确认后进入处理中，才能处置）');
      if (alarm.status === '已关闭') return fail('已关闭报警不能处置');
      if (!expectedAt && !alarm.expectedAt) return fail('处置必须填写预计完成时间');
      // 幂等键带履历条数：同一次提交重复点击被忽略，更新处置可连续记录多条
      const key = `handle:${alarmId}:${(alarm.timeline || []).length}`;
      // 透传 reducer 真实结果（refs.closed 标记本次是否关闭），页面据此提示
      return act('alarm/handle', { alarmId, measure, expectedAt, recoveryNote }, key);
    },
    // 转维修：指定维修人 → 直接生成「已派工」维修任务（进维修任务）；
    // 未指定 → 不生成工单，改为提交一条报修单到「故障报修」等待指派维修人
    createRepairFromAlarm(alarmId, extra = {}) {
      const alarm = E.alarmEventsById[alarmId];
      if (!alarm) return fail('报警事件不存在');
      const assigned = (extra?.dispatch?.assignee || '').trim();
      const existing = Object.values(E.repairOrdersById).find(o => o.alarmId === alarmId && !['已完成', '已取消'].includes(o.status));
      if (existing) {
        return { ok: true, idempotent: true, message: `该报警已存在活动工单 ${existing.repairOrderId}，不重复建单`, refs: { repairOrderId: existing.repairOrderId } };
      }
      const existingReport = Object.values(E.repairReportsById).find(r => r.alarmId === alarmId && r.status !== '已取消');
      if (existingReport) {
        return { ok: true, idempotent: true, message: `该报警已提交报修单 ${existingReport.reportId}（待指派），不重复建单`, refs: { reportId: existingReport.reportId } };
      }
      if (alarm.status === '已关闭') return fail('已关闭报警不能转维修；如需维修请人工报修');
      if (alarm.status === '已触发') return fail('请先确认报警（确认后进入处理中，才能转维修）');
      // 幂等键带历史单据数：活动单据取消后允许重新转维修（业务幂等由 reducer 按「活动单据」判定），
      // 同一次提交的重复点击在同一状态快照下命中同一幂等键
      const orderCount = Object.values(E.repairOrdersById).filter(o => o.alarmId === alarmId).length;
      const reportCount = Object.values(E.repairReportsById).filter(r => r.alarmId === alarmId).length;
      if (!assigned) {
        return act('alarm/createReportFromAlarm', { alarmId, faultType: extra.faultType }, `report-from-alarm:${alarmId}:${reportCount}`);
      }
      return act('alarm/createRepairFromAlarm', { alarmId, ...extra }, `repair-from-alarm:${alarmId}:${orderCount}`);
    },

    // 规则动作（M0 Action 结果契约）：act 返回 dispatch 的真实结果（meta.lastAction），
    // 页面据此提示成功/失败；保存、发布、批量提交统一此方式。
    saveAndPublishRule(rule, options = {}) {
      const code = (rule.code || '').trim();
      const name = (rule.name || '').trim();
      if (!code) return fail('规则编号必填');
      if (!name) return fail('规则名称必填');
      // expectedPublishedVersion：打开编辑弹窗时的发布版本，不一致时 reducer 阻断（并发编辑冲突）
      const expectedPublishedVersion = options.expectedPublishedVersion ?? null;
      return act('alarm/rule/saveAndPublish', { rule: { ...rule, code, name }, expectedPublishedVersion });
    },
    disableRule(ruleCode, reason = '') {
      const rule = E.alarmRulesById[ruleCode];
      if (!rule) return fail('规则不存在');
      if (rule.status !== '已发布') return fail(`当前状态「${rule.status}」，不能停用`);
      return act('alarm/rule/disable', { ruleCode, reason }, `alarm-rule-disable:${ruleCode}`);
    },

    // 批量编辑：可跨产品勾选，逐条校验（阈值按各自指标量程）后直接发布新版本；重复提交同一内容幂等
    batchEditRules(ruleCodes, patch) {
      if (!Array.isArray(ruleCodes) || ruleCodes.length === 0) return fail('请先勾选要批量编辑的规则');
      if (!patch || Object.values(patch).every((v) => v === null || v === undefined || v === '')) return fail('请至少填写一个要修改的字段');
      const clientRequestId = [
        [...ruleCodes].sort().join(','),
        JSON.stringify(patch),
      ].join('|');
      return act('alarm/rule/batchEdit', { ruleCodes, patch }, `batch-edit:${clientRequestId}`);
    },
    // 批量创建并直接发布（产品 → 多设备 → 单指标 → N 条规则）：逐条隔离，失败不影响其余条目
    createRules(rules) {
      if (!Array.isArray(rules) || rules.length === 0) return fail('没有要创建的规则');
      const clientRequestId = rules.map((r) => r.code).sort().join(',');
      return act('alarm/rule/batchCreate', { rules }, `batch-create:${clientRequestId}`);
    },
    // 批量停用：仅已发布规则可停用
    disableRules(ruleCodes) {
      if (!Array.isArray(ruleCodes) || ruleCodes.length === 0) return fail('请先勾选要停用的规则');
      return act('alarm/rule/disableBatch', { ruleCodes }, `rule-disable-batch:${[...ruleCodes].sort().join(',')}`);
    },
    // 批量删除规则：删除规则定义与版本快照，历史报警事件保留
    deleteRules(ruleCodes) {
      if (!Array.isArray(ruleCodes) || ruleCodes.length === 0) return fail('请先勾选要删除的规则');
      return act('alarm/rule/delete', { ruleCodes }, `rule-delete:${[...ruleCodes].sort().join(',')}`);
    },
    // 版本回滚（P2）：按历史快照内容发布为新版本，历史快照不变
    rollbackRule(ruleCode, version) {
      const rule = E.alarmRulesById[ruleCode];
      if (!rule) return fail('规则不存在');
      const snap = E.alarmRuleVersionsById[`${ruleCode}|${version}`];
      if (!snap) return fail('版本快照不存在');
      if (!snap.triggerSnapshot) return fail(`版本 ${version} 为旧结构快照，不支持一键回滚`);
      if (rule.publishedVersion === version) return fail(`当前发布版本即为 ${version}，无需回滚`);
      return act('alarm/rule/rollback', { ruleCode, version }, `rollback:${ruleCode}:${version}:${(rule.publishedVersion || '') + 1}`);
    },
    // ---------- 维修 ----------
    createRepairReport(payload, requestId) {
      const { deviceId, faultDesc, level, faultType, title } = payload;
      const device = E.devicesById[deviceId];
      if (!device) return fail('设备不存在');
      if (!(faultDesc || '').trim()) return fail('故障描述必填');
      // 幂等键：同一表单提交（requestId 由页面在打开弹窗时生成）重复点击只建一单
      const key = `create-report:${requestId || `${deviceId}:${title || ''}:${Date.now()}`}`;
      if (E.idempotencyByKey[key]) {
        return { ok: true, idempotent: true, message: `重复提交已忽略（幂等）：${E.idempotencyByKey[key].message}`, refs: E.idempotencyByKey[key].refs || {} };
      }
      const res = act('repair/createReport', {
        deviceId, faultDesc, level, faultType, title,
        faultTime: payload.faultTime || null,
        reportTime: payload.reportTime || null,
        reporterDept: payload.reporterDept || null,
        downtimeFlag: payload.downtimeFlag ?? false,
        images: payload.images || [],
      }, key);
      return res.ok ? { ...res, message: res.message || '报修已提交，生成待派工主工单' } : res;
    },
    // 报修单派工前置：为尚未生成工单的报修单（如报警转维修未派工）补建待派工主工单
    createOrderForReport(reportId) {
      const report = E.repairReportsById[reportId];
      if (!report) return fail('报修单不存在');
      if (report.status === '已取消') return fail('已取消的报修单不能派工');
      const linked = report.linkedRepairOrderId ? E.repairOrdersById[report.linkedRepairOrderId] : null;
      if (linked && linked.status !== '已取消') {
        return { ok: true, idempotent: true, message: `该报修单已存在活动工单 ${linked.repairOrderId}`, refs: { repairOrderId: linked.repairOrderId } };
      }
      // 幂等键随已关联工单变化：同一报修单第二次补建（上一张已取消）不被当成重复请求
      return act('repair/createOrderFromReport', { reportId }, `create-order-from-report:${reportId}:${report.linkedRepairOrderId || 'v1'}`);
    },
    // 报修单编辑（已派工的报修单不可编辑）
    updateRepairReport(reportId, payload = {}) {
      const report = E.repairReportsById[reportId];
      if (!report) return fail('报修单不存在');
      return act('repair/updateReport', { reportId, ...payload }, `update-report:${reportId}:v${report.updatedAt || report.createTime || 1}`);
    },
    // 报修单取消（需填原因）
    cancelRepairReport(reportId, reason) {
      const report = E.repairReportsById[reportId];
      if (!report) return fail('报修单不存在');
      if (!(reason || '').trim()) return fail('请填写取消原因');
      return act('repair/cancelReport', { reportId, reason }, `cancel-report:${reportId}:v${report.createTime || 1}`);
    },
    // 报修单删除（已派工的报修单不可删除，只能取消）
    deleteRepairReport(reportId) {
      const report = E.repairReportsById[reportId];
      if (!report) return fail('报修单不存在');
      return act('repair/deleteReport', { reportId }, `delete-report:${reportId}`);
    },
    // 快速维修：直接添加的维修任务（原型「维修任务」规则第 5 条）
    createQuickRepairOrder(payload = {}) {
      const device = E.devicesById[payload.deviceId];
      if (!device) return fail('设备不存在');
      if (!(payload.title || '').trim()) return fail('维修任务名称必填');
      if (!(payload.faultDesc || '').trim()) return fail('故障描述必填');
      const key = `quick-create:${payload.requestId || `${payload.deviceId}:${payload.title}:${Date.now()}`}`;
      if (E.idempotencyByKey[key]) {
        return { ok: true, idempotent: true, message: `重复提交已忽略（幂等）：${E.idempotencyByKey[key].message}`, refs: E.idempotencyByKey[key].refs || {} };
      }
      return act('repair/createQuickOrder', { ...payload }, key);
    },
    // 快速维修任务编辑（仅快速维修来源可编辑）
    updateQuickRepairOrder(repairOrderId, payload = {}) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (order.source !== 'quick') return fail('仅「快速维修」任务可以编辑');
      return act('repair/updateQuickOrder', { repairOrderId, ...payload }, `quick-update:${repairOrderId}:v${order.reworkCount || 0}`);
    },
    // 快速维修任务删除（仅快速维修来源、且未派工）
    deleteQuickRepairOrder(repairOrderId) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (order.source !== 'quick') return fail('仅「快速维修」任务可以删除');
      if (!['待派工', '已取消'].includes(order.status)) return fail(`当前状态「${order.status}」不能删除`);
      return act('repair/deleteQuickOrder', { repairOrderId }, `quick-delete:${repairOrderId}`);
    },
    // 维修任务取消（需填原因；仅待派工 / 已派工 可取消）
    cancelRepairOrder(repairOrderId, reason) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (!(reason || '').trim()) return fail('请填写取消原因');
      if (!['待派工', '已派工'].includes(order.status)) {
        return fail(`当前状态「${order.status}」不能取消（仅「待派工」「已派工」可取消）`);
      }
      return act('repair/cancel', { repairOrderId, reason }, `cancel:${repairOrderId}:v${(order.reworkCount || 0) + 1}`);
    },
    // 维修执行录入（处理方式 / 故障原因 / 维修说明 / 起止时间 / 维修人员 / 维修图片 / 备注）
    saveRepairExecution(repairOrderId, payload = {}) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      return act('repair/saveExecution', { repairOrderId, ...payload }, `save-execution:${repairOrderId}:v${(order.reworkCount || 0) + 1}:${(order.timeline || []).length}`);
    },
    assignRepair(repairOrderId, { assignee, assigneeGroup }) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (!canRepairTransition(order.status, '已派工')) return fail(`当前状态「${order.status}」不能派工`);
      if (!(assignee || '').trim()) return fail('派工必须指定维修人');
      act('repair/assign', { repairOrderId, assignee, assigneeGroup }, `assign:${repairOrderId}:v${(order.reworkCount || 0) + 1}`);
      return { ok: true, message: `已派工至 ${assignee}`, refs: { repairOrderId } };
    },
    startRepair(repairOrderId) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (!canRepairTransition(order.status, '维修中')) return fail(`当前状态「${order.status}」不能开工`);
      act('repair/start', { repairOrderId }, `start:${repairOrderId}:v${(order.reworkCount || 0) + 1}`);
      return { ok: true, message: '已开工；生成维修停机事实并联动 OEE', refs: { repairOrderId } };
    },
    pauseRepair(repairOrderId, reason) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order || order.status !== '维修中') return fail('仅「维修中」工单可挂起');
      act('repair/pause', { repairOrderId, reason }, `pause:${repairOrderId}:v${(order.reworkCount || 0) + 1}`);
      return { ok: true, message: '工单已挂起', refs: { repairOrderId } };
    },
    resumeRepair(repairOrderId) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order || order.status !== '挂起') return fail('仅「挂起」工单可恢复');
      act('repair/resume', { repairOrderId }, `resume:${repairOrderId}:v${(order.reworkCount || 0) + 1}`);
      return { ok: true, message: '工单已恢复维修', refs: { repairOrderId } };
    },
    submitRepair(repairOrderId, payload = {}) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (!canRepairTransition(order.status, '待验收')) return fail(`当前状态「${order.status}」不能提交验收`);
      if (!(payload.measures || '').trim() || !(payload.verification || '').trim()) return fail('必须填写维修措施与验证方式');
      const { measures, verification, laborHours, ...execution } = payload;
      act('repair/submit', {
        repairOrderId, measures, verification, laborHours, ...execution,
      }, `submit-repair:${repairOrderId}:v${order.reworkCount || 0}`);
      return { ok: true, message: '已提交，进入「待验收」；验收通过后设备才恢复', refs: { repairOrderId } };
    },
    acceptRepair(repairOrderId, { result = '通过', opinion }) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (order.status !== '待验收') return fail(`当前状态「${order.status}」不能验收`);
      act('repair/accept', { repairOrderId, result, opinion }, `accept:${repairOrderId}:v${order.reworkCount || 0}`);
      return {
        ok: true,
        message: result === '返修'
          ? '已退回返修（原履历保留），状态回到「维修中」'
          : '验收通过：设备恢复、关联停机结束、报警进入恢复流程',
        refs: { repairOrderId },
      };
    },

    // ---------- 维修经验库（原型「维修经验库」列表：新增/编辑/删除/启用/停用）----------
    createRepairKnowledge(draft = {}) {
      if (!(draft.name || '').trim()) return fail('维修经验名称必填');
      const key = `knowledge-create:${draft.requestId || draft.knowledgeId || draft.name}`;
      if (E.idempotencyByKey[key]) {
        return { ok: true, idempotent: true, message: `重复提交已忽略（幂等）：${E.idempotencyByKey[key].message}`, refs: E.idempotencyByKey[key].refs || {} };
      }
      return act('repair/knowledgeCreate', { draft }, key);
    },
    updateRepairKnowledge(knowledgeId, draft = {}) {
      const exist = E.repairKnowledgeById[knowledgeId];
      if (!exist) return fail('维修经验不存在');
      if (!(draft.name || '').trim()) return fail('维修经验名称必填');
      return act('repair/knowledgeUpdate', { knowledgeId, draft }, `knowledge-update:${knowledgeId}:v${exist.updatedAt || exist.createTime || 1}`);
    },
    deleteRepairKnowledge(knowledgeId) {
      const exist = E.repairKnowledgeById[knowledgeId];
      if (!exist) return fail('维修经验不存在');
      return act('repair/knowledgeDelete', { knowledgeId }, `knowledge-delete:${knowledgeId}`);
    },
    toggleRepairKnowledgeStatus(knowledgeId, status) {
      const exist = E.repairKnowledgeById[knowledgeId];
      if (!exist) return fail('维修经验不存在');
      const target = status === '停用' ? '停用' : '启用';
      if (exist.status === target) return fail(`维修经验已是「${target}」状态`);
      // 幂等键带版本时间：启用 → 停用 → 启用 可再次生效（不与上一次同状态请求撞键）
      return act('repair/knowledgeToggleStatus', { knowledgeId, status: target }, `knowledge-toggle:${knowledgeId}:${target}:v${exist.updatedAt || exist.createTime || 1}`);
    },

    // ---------- 备件 ----------
    consumeSpare({ repairOrderId, spareCode, warehouseId, qty, requestId, person, remark }) {
      const order = E.repairOrdersById[repairOrderId];
      if (!order) return fail('维修工单不存在');
      if (!['已派工', '维修中'].includes(order.status)) return fail(`工单状态「${order.status}」不允许领料出库`);
      const stockRow = E.stockByKey[`${warehouseId}|${spareCode}`];
      const check = validateOutbound(stockRow, qty);
      if (!check.ok) return fail(check.error);
      const key = `outbound:${repairOrderId}:${spareCode}:${requestId}`;
      if (E.idempotencyByKey[key]) {
        return { ok: true, idempotent: true, message: `重复提交已忽略（幂等）：${E.idempotencyByKey[key].message}`, refs: E.idempotencyByKey[key].refs || {} };
      }
      // reducer 为最终裁决方（库存校验在 reducer 内按最新快照再校验一次）
      const res = act('spare/consume', { repairOrderId, spareCode, warehouseId, qty, requestId, person, remark }, key);
      if (!res.ok) return res;
      return { ok: true, message: res.message || `出库成功：${warehouseId} 可用库存 −${qty}`, refs: res.refs || { repairOrderId, spareCode } };
    },
    returnSpare({ outboundId, qty, reason, requestId }) {
      const outbound = E.outboundsById[outboundId];
      if (!outbound) return fail('出库单不存在');
      const item = outbound.items[0];
      const returned = Object.values(E.returnsById).filter(r => r.outboundId === outboundId).reduce((s, r) => s + r.qty, 0);
      const check = validateReturn(item.qty, returned, qty);
      if (!check.ok) return fail(check.error);
      const key = `return:${outboundId}:${requestId}`;
      if (E.idempotencyByKey[key]) {
        return { ok: true, idempotent: true, message: `重复提交已忽略（幂等）`, refs: {} };
      }
      const res = act('spare/return', { outboundId, qty, reason, requestId }, key);
      if (!res.ok) return res;
      return { ok: true, message: res.message || `退库成功：${item.spareName} ×${qty} 已回冲 ${outbound.warehouseId}`, refs: res.refs || { outboundId } };
    },
    inboundSpare({ spareCode, warehouseId, qty, requestId, supplier, batch, handler }) {
      if (!(qty > 0)) return fail('入库数量必须为正数');
      act('spare/inbound', { spareCode, warehouseId, qty, requestId, supplier, batch, handler }, `inbound:${warehouseId}:${spareCode}:${requestId}`);
      return { ok: true, message: '入库成功', refs: { spareCode } };
    },
    // 备件档案：新增 / 编辑（编号不可修改，历史出入库记录不受影响）
    upsertSpare(draft = {}, mode = 'create') {
      const code = (draft.code || '').trim();
      const existingCodes = Object.keys(E.sparesByCode).filter(c => c !== code);
      const check = validateSpareDraft({ ...draft, code }, { existingCodes });
      if (!check.ok) return fail(Object.values(check.errors)[0] || '备件档案校验未通过');
      if (mode === 'create') {
        const key = `spare-create:${code}`;
        if (E.idempotencyByKey[key]) return { ok: true, idempotent: true, message: '重复提交已忽略（幂等）', refs: { spareCode: code } };
        act('spare/upsert', { mode, draft: { ...draft, code } }, key);
        return { ok: true, message: `备件档案 ${draft.name} 已创建（编号 ${code}）`, refs: { spareCode: code } };
      }
      if (!E.sparesByCode[code]) return fail(`备件档案 ${code} 不存在`);
      act('spare/upsert', { mode, draft: { ...draft, code } }, `spare-edit:${code}:v${(E.sparesByCode[code].version || 0) + 1}`);
      return { ok: true, message: `备件档案 ${draft.name} 已保存（编号不可修改）`, refs: { spareCode: code } };
    },
    // 备件档案删除：现存量为 0 时才允许删除；历史出入库记录保留
    deleteSpare(code) {
      if (!E.sparesByCode[code]) return fail('备件档案不存在');
      const total = Object.values(E.stockByKey).filter(r => r.spareCode === code).reduce((s, r) => s + (r.onHand || 0), 0);
      if (total > 0) return fail(`备件 ${E.sparesByCode[code].name} 现存量为 ${total}，现存量为 0 时才可删除`);
      act('spare/delete', { code }, `spare-delete:${code}`);
      return { ok: true, message: `备件档案 ${E.sparesByCode[code].name} 已删除`, refs: { spareCode: code } };
    },
    // 领用出库（不关联维修工单）
    issueSpare({ spareCode, warehouseId, qty, person, reason, requestId, date }) {
      if (!E.sparesByCode[spareCode]) return fail('备件不存在');
      const stockRow = E.stockByKey[`${warehouseId}|${spareCode}`];
      const check = validateOutbound(stockRow, qty);
      if (!check.ok) return fail(check.error);
      const key = `outbound:none:${spareCode}:${requestId}`;
      if (E.idempotencyByKey[key]) {
        return { ok: true, idempotent: true, message: `重复提交已忽略（幂等）：${E.idempotencyByKey[key].message}`, refs: E.idempotencyByKey[key].refs || {} };
      }
      act('spare/issue', { spareCode, warehouseId, qty, person, reason, requestId, date }, key);
      return { ok: true, message: `领用出库成功：${E.sparesByCode[spareCode].name} ×${qty}`, refs: { spareCode } };
    },

    // ---------- 停机 ----------
    saveDowntime(fact) {
      act('downtime/save', { fact }, `downtime:${fact.deviceId}:${fact.start}:${fact.category}`);
      return {
        ok: true,
        message: ['计划停机', '换模'].includes(fact.category)
          ? '停机事实已保存；计划停机按口径影响可用率，已触发 OEE 重算'
          : '停机事实已保存',
        refs: { deviceId: fact.deviceId },
      };
    },
    deleteDowntime(downtimeId, reason) {
      const fact = E.downtimeFactsById[downtimeId];
      if (!fact) return fail('停机事实不存在');
      act('downtime/delete', { downtimeId, reason }, `downtime-del:${downtimeId}:v1`);
      return { ok: true, message: fact.status === '待执行' ? '待执行停机已删除' : '停机已取消留痕并触发 OEE 重算', refs: { downtimeId } };
    },

    // ---------- OEE ----------
    saveSpeedConfig(configId, idealSpeedSec) {
      const cfg = E.speedConfigsById[configId];
      if (!cfg) return fail('速度配置不存在');
      if (!(idealSpeedSec > 0)) return fail('理论生产速度必须为正数');
      act('oee/saveSpeed', { configId, idealSpeedSec }, `speed:${configId}:v${(cfg.version || 1) + 1}`);
      return { ok: true, message: `理论生产速度已保存（v${(cfg.version || 1) + 1}），已触发 OEE 重算`, refs: { configId } };
    },
    saveOeeConfig(deviceId, target) {
      if (!(target > 0 && target <= 100)) return fail('OEE 目标必须为 0 ~ 100');
      act('oee/saveConfig', { deviceId, target }, `oee-target:${deviceId}:v${(E.oeeTargetsByDeviceId[deviceId]?.version || 0) + 1}`);
      return { ok: true, message: `OEE 目标已保存：${target}%`, refs: { deviceId } };
    },
    recomputeOee(deviceId, range, reason) {
      const revision = Object.keys(E.oeeRecomputeLogById).length + 1;
      act('oee/recompute', { deviceId, range, reason }, `oee:${deviceId}:${range}:r${revision}`);
      return { ok: true, message: 'OEE 重算完成：结果按当前停机事实与配置重新推导', refs: { deviceId } };
    },

    // ---------- 报表 ----------
    runReport(theme, filters) {
      act('report/run', { theme, filters });
      return { ok: true, message: '查询完成', refs: { theme } };
    },
    createExportTask(theme, filters) {
      act('report/createExport', { theme, filters });
      return { ok: true, message: '导出任务已创建', refs: { theme } };
    },

    // ---------- 大屏 / 重置 ----------
    setScreenPage(page) {
      act('screen/setPage', { page });
      return { ok: true, message: `大屏切换到 ${page}`, refs: {} };
    },
  };
}

// resetDemo 不走 reducer：由 DemoStore 直接以初始快照替换状态（§4.2）
export function resetDemoAction() {
  return { type: 'demo/reset', actionId: nextActionId() };
}
