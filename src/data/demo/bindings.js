// ============================================================
// 设备绑定（DeviceBinding / BindingItem / MetricSelection）初始快照；§3.2
// 一个活动绑定对应一个业务设备；恰好一个 IoT 主设备，可多个子传感器；
// 换绑不覆盖旧版本（bindingVersions 保存历史与生效区间）。
// 协议/网关/IP/端口/点位不在本系统维护（IoT 平台职责），此处只存来源编码与指标选择。
// ============================================================

const sel = (code, version, monitored = true) => ({ metricCode: code, metricVersion: version, monitored });

export const bindingsByDeviceId = {
  'DEV-001': {
    bindingId: 'binding-001-v2', deviceId: 'DEV-001', version: 2, configStatus: '已启用', healthStatus: '正常',
    effectiveFrom: '2026-06-01 09:00', effectiveTo: null, pullCycleSec: 60, lastPullTime: '2026-09-16 16:41:10', pullFailCount: 0, pendingCompensation: 0,
    oee: { enabled: true, stateMetricCode: 'S.machine_state', reportMetricCode: 'E.production_report', templateId: 'OT-GW200-GEN-V1', templateName: 'GW200 通用 OEE 模板', templateVersion: 1, configSource: 'template' },
    mesPrimarySourceId: 'iot-main-001',
    items: [
      { iotDeviceId: 'iot-main-001', iotDeviceCode: 'IOT-D-10001', role: 'main', sensorType: '--', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.spindle_temp', 'v1.2'), sel('M.coolant_temp', 'v1.2'), sel('M.spindle_speed', 'v1.1'), sel('M.feed_rate', 'v1.1'), sel('S.machine_state', 'v1.3'), sel('S.alarm_code', 'v1.3'), sel('E.production_report', 'v1.0')] },
      { iotDeviceId: 'iot-s-20011', iotDeviceCode: 'IOT-S-20011', role: 'sensor', sensorType: '振动传感器', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.vib_amplitude', 'v2.0'), sel('M.bearing_temp', 'v1.0', false)] },
      { iotDeviceId: 'iot-s-20012', iotDeviceCode: 'IOT-S-20012', role: 'sensor', sensorType: '温度传感器', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.bearing_temp', 'v1.0')] },
    ],
  },
  'DEV-002': {
    bindingId: 'binding-002-v2', deviceId: 'DEV-002', version: 2, configStatus: '已启用', healthStatus: '延迟',
    effectiveFrom: '2026-08-30 09:00', effectiveTo: null, pullCycleSec: 60, lastPullTime: '2026-09-16 16:38:22', pullFailCount: 0, pendingCompensation: 12,
    oee: { enabled: true, stateMetricCode: 'S.machine_state', reportMetricCode: 'E.production_report', configSource: 'manual' },
    mesPrimarySourceId: 'iot-main-002',
    items: [
      { iotDeviceId: 'iot-main-002', iotDeviceCode: 'IOT-D-10002', role: 'main', sensorType: '--', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.spindle_temp', 'v1.2'), sel('M.coolant_temp', 'v1.2'), sel('M.spindle_speed', 'v1.1'), sel('S.machine_state', 'v1.3'), sel('E.production_report', 'v1.0')] },
    ],
  },
  'DEV-003': {
    bindingId: 'binding-003-v1', deviceId: 'DEV-003', version: 1, configStatus: '已启用', healthStatus: '部分中断',
    effectiveFrom: '2026-07-15 14:00', effectiveTo: null, pullCycleSec: 60, lastPullTime: '2026-09-16 16:40:55', pullFailCount: 1, pendingCompensation: 2,
    oee: { enabled: true, stateMetricCode: 'S.machine_state', reportMetricCode: 'E.production_report', templateId: 'OT-GW200-LASER-V1', templateName: 'GW200 激光设备 OEE 模板', templateVersion: 1, configSource: 'template' },
    mesPrimarySourceId: 'iot-main-003',
    items: [
      { iotDeviceId: 'iot-main-003', iotDeviceCode: 'IOT-D-10003', role: 'main', sensorType: '--', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.spindle_temp', 'v1.2'), sel('M.spindle_speed', 'v1.1'), sel('S.machine_state', 'v1.3'), sel('E.production_report', 'v1.0')] },
      { iotDeviceId: 'iot-s-20031', iotDeviceCode: 'IOT-S-20031', role: 'sensor', sensorType: '振动传感器', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.vib_amplitude', 'v2.0')] },
      { iotDeviceId: 'iot-s-20032', iotDeviceCode: 'IOT-S-20032', role: 'sensor', sensorType: '温度传感器', propertyGroup: '默认属性组', enabled: false, metrics: [sel('M.bearing_temp', 'v1.0')] },
    ],
  },
  'DEV-004': {
    bindingId: 'binding-004-v2', deviceId: 'DEV-004', version: 2, configStatus: '已启用', healthStatus: '正常',
    effectiveFrom: '2026-08-10 08:00', effectiveTo: null, pullCycleSec: 60, lastPullTime: '2026-09-16 16:41:07', pullFailCount: 0, pendingCompensation: 0,
    oee: { enabled: true, stateMetricCode: 'S.machine_state', reportMetricCode: 'E.production_report', templateId: 'OT-GW200-GEN-V1', templateName: 'GW200 通用 OEE 模板', templateVersion: 1, configSource: 'template' },
    mesPrimarySourceId: 'iot-main-004',
    items: [
      { iotDeviceId: 'iot-main-004', iotDeviceCode: 'IOT-D-10004', role: 'main', sensorType: '--', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.spindle_temp', 'v1.2'), sel('M.oil_pressure', 'v1.0'), sel('M.axis_load', 'v1.0'), sel('S.machine_state', 'v1.3'), sel('E.production_report', 'v1.0')] },
      { iotDeviceId: 'iot-s-20041', iotDeviceCode: 'IOT-S-20041', role: 'sensor', sensorType: '温度传感器', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.bearing_temp', 'v1.0')] },
    ],
  },
  'DEV-005': {
    bindingId: 'binding-005-v1', deviceId: 'DEV-005', version: 1, configStatus: '已启用', healthStatus: '数据中断',
    effectiveFrom: '2026-05-20 10:00', effectiveTo: null, pullCycleSec: 60, lastPullTime: '2026-09-16 15:22:30', pullFailCount: 3, pendingCompensation: 5,
    mesPrimarySourceId: 'iot-main-005',
    items: [
      { iotDeviceId: 'iot-main-005', iotDeviceCode: 'IOT-D-10005', role: 'main', sensorType: '--', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.weld_current', 'v1.0'), sel('S.machine_state', 'v1.3')] },
    ],
  },
  'DEV-006': {
    bindingId: 'binding-006-v2', deviceId: 'DEV-006', version: 2, configStatus: '已启用', healthStatus: '正常',
    effectiveFrom: '2026-08-01 08:30', effectiveTo: null, pullCycleSec: 300, lastPullTime: '2026-09-16 16:40:02', pullFailCount: 0, pendingCompensation: 0,
    // 动力设备（空压机）无生产口径，不需要 OEE 分析
    oee: { enabled: false, stateMetricCode: null, reportMetricCode: null },
    mesPrimarySourceId: 'iot-main-006',
    items: [
      { iotDeviceId: 'iot-main-006', iotDeviceCode: 'IOT-D-10006', role: 'main', sensorType: '--', propertyGroup: '默认属性组', enabled: true, metrics: [sel('M.air_pressure', 'v1.0'), sel('M.motor_current', 'v1.1'), sel('S.machine_state', 'v1.3')] },
    ],
  },

  // DEV-008 尚未创建绑定：未配置设备不在物联网接入配置列表中占位，通过「新建绑定」向导选择主设备。
};

// 绑定版本历史（换绑/停用留痕；bindingId: { deviceId, version, configStatus, effectiveFrom, effectiveTo, summary }）
export const bindingVersions = [
  { bindingId: 'binding-001-v1', deviceId: 'DEV-001', version: 1, configStatus: '已停用', effectiveFrom: '2026-03-01 09:00', effectiveTo: '2026-06-01 08:59', summary: '初始绑定（仅主设备）' },
  { bindingId: 'binding-001-v2', deviceId: 'DEV-001', version: 2, configStatus: '已启用', effectiveFrom: '2026-06-01 09:00', effectiveTo: null, summary: '增加振动/温度子传感器，补充进给速度指标' },
  { bindingId: 'binding-002-v1', deviceId: 'DEV-002', version: 1, configStatus: '已停用', effectiveFrom: '2026-03-10 09:00', effectiveTo: '2026-08-30 08:59', summary: '初始绑定' },
  { bindingId: 'binding-002-v2', deviceId: 'DEV-002', version: 2, configStatus: '已启用', effectiveFrom: '2026-08-30 09:00', effectiveTo: null, summary: '换绑至新网关主设备 IOT-D-10002' },
  { bindingId: 'binding-004-v1', deviceId: 'DEV-004', version: 1, configStatus: '已停用', effectiveFrom: '2026-05-12 10:00', effectiveTo: '2026-08-10 07:59', summary: '初始绑定' },
  { bindingId: 'binding-004-v2', deviceId: 'DEV-004', version: 2, configStatus: '已启用', effectiveFrom: '2026-08-10 08:00', effectiveTo: null, summary: '增加温度子传感器与轴向负载指标' },
  { bindingId: 'binding-006-v1', deviceId: 'DEV-006', version: 1, configStatus: '已停用', effectiveFrom: '2026-01-15 09:00', effectiveTo: '2026-08-01 08:29', summary: '初始绑定' },
  { bindingId: 'binding-006-v2', deviceId: 'DEV-006', version: 2, configStatus: '已启用', effectiveFrom: '2026-08-01 08:30', effectiveTo: null, summary: '采集周期由 60s 调整为 300s' },
  
];

// IoT 来源设备（只读；主设备 + 子传感器）
// 物联网平台产品目录（2026-10-29）：产品关联物模型指标，监控指标模板按「产品 + 指标」定义
// propertyGroups（2026-11-11）：产品物模型属性分组，随设备只读同步；一个分组对应一台台账设备的数据——
// 同一设备标识码在平台侧创建多个属性分组时，其数据可分别接入多台台账设备（绑定条目 propertyGroup 引用）
export const iotProducts = [
  {
    product: '工业智能网关 GW200',
    propertyGroups: ['默认属性组', '主控数据组', '工艺数据组'],
    metrics: [
      sel('M.spindle_temp', 'v1.2'), sel('M.coolant_temp', 'v1.2'), sel('M.spindle_speed', 'v1.1'), sel('M.feed_rate', 'v1.1'),
      sel('S.machine_state', 'v1.3'), sel('S.alarm_code', 'v1.3'), sel('M.air_pressure', 'v1.0'), sel('M.motor_current', 'v1.1'),
      sel('M.oil_pressure', 'v1.0'), sel('M.weld_current', 'v1.0'), sel('M.axis_load', 'v1.0'), sel('E.production_report', 'v1.0'),
    ],
  },
  { product: '振动传感器 VB12', propertyGroups: ['默认属性组'], metrics: [sel('M.vib_amplitude', 'v2.0'), sel('M.bearing_temp', 'v1.0')] },
  { product: '温度传感器 TP08', propertyGroups: ['默认属性组'], metrics: [sel('M.bearing_temp', 'v1.0')] },
  // 透传产品（2026-12-14）：平台未解析物模型，指标清单见 passthrough.js
  { product: 'AOI 光学检测机（透传）', propertyGroups: ['默认属性组'], metrics: [] },
  { product: 'SMT 贴片机（透传）', propertyGroups: ['默认属性组'], metrics: [] },
];

export const sourceDevices = [
  { iotDeviceId: 'iot-main-001', iotDeviceCode: 'IOT-D-10001', name: 'CNC-01 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-s-20011', iotDeviceCode: 'IOT-S-20011', name: 'CNC-01 振动传感器', kind: '子传感器', product: '振动传感器 VB12' },
  { iotDeviceId: 'iot-s-20012', iotDeviceCode: 'IOT-S-20012', name: 'CNC-01 温度传感器', kind: '子传感器', product: '温度传感器 TP08' },
  { iotDeviceId: 'iot-main-002', iotDeviceCode: 'IOT-D-10002', name: 'CNC-02 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-main-003', iotDeviceCode: 'IOT-D-10003', name: '激光-03 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-s-20031', iotDeviceCode: 'IOT-S-20031', name: '激光-03 振动传感器', kind: '子传感器', product: '振动传感器 VB12' },
  { iotDeviceId: 'iot-s-20032', iotDeviceCode: 'IOT-S-20032', name: '激光-03 温度传感器', kind: '子传感器', product: '温度传感器 TP08' },
  { iotDeviceId: 'iot-main-004', iotDeviceCode: 'IOT-D-10004', name: '铲齿-04 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-s-20041', iotDeviceCode: 'IOT-S-20041', name: '铲齿-04 温度传感器', kind: '子传感器', product: '温度传感器 TP08' },
  { iotDeviceId: 'iot-main-005', iotDeviceCode: 'IOT-D-10005', name: '机器人-05 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-main-006', iotDeviceCode: 'IOT-D-10006', name: '空压机 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-main-007', iotDeviceCode: 'IOT-D-10007', name: '磨床 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  // 2026-11-05 新增 3 个未占用 GW200 主控制器：对应新增台账设备 DEV-009 / 010 / 011（新建绑定可选）
  { iotDeviceId: 'iot-main-009', iotDeviceCode: 'IOT-D-10009', name: '车床-09 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-main-010', iotDeviceCode: 'IOT-D-10010', name: '钻攻-10 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-main-011', iotDeviceCode: 'IOT-D-10011', name: '加工-11 主控制器', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-main-100', iotDeviceCode: 'IOT-D-10100', name: '备用主控制器（未占用）', kind: '主设备', product: '工业智能网关 GW200' },
  { iotDeviceId: 'iot-s-20100', iotDeviceCode: 'IOT-S-20100', name: '备用温度传感器（未占用）', kind: '子传感器', product: '温度传感器 TP08' },
  // 透传产品来源设备（2026-12-14）：数据未解析为物模型，接入后指标为原始代码
  { iotDeviceId: 'iot-pt-aoi-01', iotDeviceCode: 'IOT-PT-30001', name: 'AOI-01 透传网关', kind: '透传设备', product: 'AOI 光学检测机（透传）' },
  { iotDeviceId: 'iot-pt-smt-01', iotDeviceCode: 'IOT-PT-30002', name: 'SMT-02 透传网关', kind: '透传设备', product: 'SMT 贴片机（透传）' },
];
