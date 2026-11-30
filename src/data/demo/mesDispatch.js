// ============================================================
// MES 程序下发记录初始快照（§0.2 数据接入域，2026-11-30 新增）
// 口径：MES 下发 NC 程序文件到设备台账（绑定级 MES 程序下发主设备），
// 记录只读（数据来自 MES 系统），支持下载原始 NC 文件（public/programs/）。
// 文件 MD5 / 大小为 程序文件/1.NC、2.NC、3.NC 真实值（md5sum 实测）。
// 演示时间锚定基准日 2026-09-16（meta.demoDay）。
// ============================================================

export const mesDispatchRecords = [
  {
    dispatchId: 'MD-20260914-001', programFile: '1.NC', programNo: 'O1001', version: 'V1.0',
    partNo: '184A-180', process: '钻孔攻牙（T7 · G81/G84 循环）',
    targetDeviceId: 'DEV-010', targetDeviceName: '钻攻中心-10',
    fileSize: '1.9 KB', md5: '3c7dbfb4640cab361d4bce523e02ec46',
    dispatcher: '赵艳', dispatchTime: '2026-09-14 08:05:12', status: '成功', result: '--',
    note: '批次首件下发，绑定主设备 GW200',
  },
  {
    dispatchId: 'MD-20260914-002', programFile: '2.NC', programNo: 'O1002', version: 'V1.0',
    partNo: '184A-180', process: '钻孔攻牙（T7 · G81/G84 循环）',
    targetDeviceId: 'DEV-001', targetDeviceName: 'CNC加工中心-01',
    fileSize: '1.1 KB', md5: 'e8ce2a2c32ea9a0fb2715a2e1c53c227',
    dispatcher: '赵艳', dispatchTime: '2026-09-14 08:12:40', status: '成功', result: '--',
    note: '与 1.NC 同批次，不同工位分担',
  },
  {
    dispatchId: 'MD-20260914-003', programFile: '3.NC', programNo: 'O1003', version: 'V1.0',
    partNo: '184A-180', process: '铣削（T14 · G1 分层切削）',
    targetDeviceId: 'DEV-002', targetDeviceName: 'CNC加工中心-02',
    fileSize: '9.8 KB', md5: 'b08036954e07d413b35500f9407d173c',
    dispatcher: '赵艳', dispatchTime: '2026-09-14 08:20:05', status: '成功', result: '--',
    note: '铣削工序，跨工单连续使用（批次 184A-180 共 5 工单）',
  },
  {
    dispatchId: 'MD-20260915-001', programFile: '1.NC', programNo: 'O1001', version: 'V1.0',
    partNo: '184A-180', process: '钻孔攻牙（T7 · G81/G84 循环）',
    targetDeviceId: 'DEV-011', targetDeviceName: '加工中心-11',
    fileSize: '1.9 KB', md5: '3c7dbfb4640cab361d4bce523e02ec46',
    dispatcher: '赵艳', dispatchTime: '2026-09-15 07:58:33', status: '失败', result: '设备离线（传输超时 30s）',
    note: '设备当日 08:30 开机后由现场手动重新触发',
  },
  {
    dispatchId: 'MD-20260915-002', programFile: '1.NC', programNo: 'O1001', version: 'V1.0',
    partNo: '184A-180', process: '钻孔攻牙（T7 · G81/G84 循环）',
    targetDeviceId: 'DEV-011', targetDeviceName: '加工中心-11',
    fileSize: '1.9 KB', md5: '3c7dbfb4640cab361d4bce523e02ec46',
    dispatcher: '赵艳', dispatchTime: '2026-09-15 08:31:10', status: '成功', result: '--',
    note: 'MD-20260915-001 失败后的重发记录，MD5 一致',
  },
  {
    dispatchId: 'MD-20260915-003', programFile: '2.NC', programNo: 'O1002', version: 'V1.0',
    partNo: '184A-180', process: '钻孔攻牙（T7 · G81/G84 循环）',
    targetDeviceId: 'DEV-010', targetDeviceName: '钻攻中心-10',
    fileSize: '1.1 KB', md5: 'e8ce2a2c32ea9a0fb2715a2e1c53c227',
    dispatcher: '李明', dispatchTime: '2026-09-15 13:40:22', status: '成功', result: '--',
    note: '第二工单换班续用，程序未改版',
  },
  {
    dispatchId: 'MD-20260916-001', programFile: '3.NC', programNo: 'O1003', version: 'V1.1',
    partNo: '184A-180', process: '铣削（T14 · G1 分层切削）',
    targetDeviceId: 'DEV-002', targetDeviceName: 'CNC加工中心-02',
    fileSize: '9.8 KB', md5: 'b08036954e07d413b35500f9407d173c',
    dispatcher: '赵艳', dispatchTime: '2026-09-16 07:55:48', status: '成功', result: '--',
    note: '工艺员微调切深参数后重新下发（版本升 V1.1，比对基线随版本更新）',
  },
  {
    dispatchId: 'MD-20260916-002', programFile: '1.NC', programNo: 'O1001', version: 'V1.0',
    partNo: '184A-180', process: '钻孔攻牙（T7 · G81/G84 循环）',
    targetDeviceId: 'DEV-001', targetDeviceName: 'CNC加工中心-01',
    fileSize: '1.1 KB', md5: 'e8ce2a2c32ea9a0fb2715a2e1c53c227',
    dispatcher: '李明', dispatchTime: '2026-09-16 08:02:15', status: '成功', result: '--',
    note: '第三工单，程序未改版',
  },
];
