// ============================================================
// IoT 透传产品（2026-12-14）：物联网平台部分产品直接透传设备原始数据，
// 未解析为物模型，指标只有英文代码、没有中文名称。本目录维护「产品 → 代码指标」清单，
// 以及设备管理侧维护的中文名称（仅用于显示，代码本身只读，随平台同步）。
// 说明：
// - 字段来自平台透传协议，name 为空时数据接入按英文代码显示；
// - 嵌套结构（如 NGterm 数组）按「父字段.子字段」拍平，便于逐项命名；
// - description 为协议注释，只作识别参考，不等于中文名称。
// ============================================================

const field = (code, description, dataType = '文本', sample = '--', group = '基础信息') => ({
  code, description, dataType, sample, group, name: '',
});

export const passThroughProducts = [
  {
    productId: 'PT-AOI-01',
    productCode: 'IOT-PT-AOI-01',
    productName: 'AOI 光学检测机（透传）',
    vendor: '德律科技',
    model: 'AOI-8800',
    protocol: 'JSON 透传',
    accessMode: '透传（未解析物模型）',
    parseStatus: '透传未解析',
    propertyGroups: ['默认属性组'],
    syncStatus: '正常',
    syncTime: '2026-09-16 06:00',
    revision: 1,
    fields: [
      field('SN', '条码', '文本', 'SN202609160001'),
      field('Model', '产品名称', '文本', 'A-320'),
      field('Shift', '班次', '文本', '白班'),
      field('Rep_Date_Time', '生成文件时间', '时间', '2026-09-16 16:30:12'),
      field('OPID', '操作员姓名', '文本', '张伟'),
      field('StationName', '生产线名称', '文本', 'SMT-01'),
      field('CycleTime', '运转时间', '数值', '42'),
      field('Surface', 'PCB 程序正反面', '文本', '正面'),
      field('TotalBlock', '当前 PCB 板子总数（拼板数）', '数值', '4'),
      field('NormalBlock', '当前设备实际测试的板子数', '数值', '4'),
      field('BadBlock', '坏板子数', '数值', '0'),
      field('Result', '判定结果', '枚举', 'OK'),
      field('Total', '总共元器件数', '数值', '444'),
      field('FailComponent', '报错元器件数', '数值', '2'),
      field('FalseCallComponent', '误报元器件数', '数值', '1'),
      field('DPMM', 'DPMM（百万缺陷数）', '数值', '4500'),
      field('NGterm.Location', 'NGterm · 元器件位号', '文本', 'R203', 'NGterm 明细'),
      field('NGterm.MacroCode', 'NGterm · 元器件物料编码', '文本', 'MC-0402-100K', 'NGterm 明细'),
      field('NGterm.ErrCode', 'NGterm · 缺陷名称', '文本', '偏移', 'NGterm 明细'),
      field('NGterm.RepairStatus', 'NGterm · 元器件判定结果', '文本', 'NG', 'NGterm 明细'),
      field('NGterm.ImagePath', 'NGterm · NG 缺陷图片路径', '文本', '/aoi/20260916/SN202609160001_R203.jpg', 'NGterm 明细'),
    ],
  },
  {
    productId: 'PT-SMT-01',
    productCode: 'IOT-PT-SMT-01',
    productName: 'SMT 贴片机（透传）',
    vendor: '松下',
    model: 'NPM-W2',
    protocol: 'JSON 透传',
    accessMode: '透传（未解析物模型）',
    parseStatus: '透传未解析',
    propertyGroups: ['默认属性组'],
    syncStatus: '正常',
    syncTime: '2026-09-16 06:00',
    revision: 2,
    fields: [
      { ...field('MachineCode', '设备编号', '文本', 'SMT-02'), name: '设备编号' },
      { ...field('ProductModel', '产品型号', '文本', 'A-320'), name: '产品型号' },
      { ...field('Shift', '班次', '文本', '白班'), name: '班次' },
      { ...field('OutputQty', '产出数量', '数值', '1280'), name: '产出数量' },
      field('GoodQty', '合格数量', '数值', '1265'),
      { ...field('AlarmCode', '报警代码', '文本', 'E-102'), name: '报警代码' },
      { ...field('Operator', '操作员姓名', '文本', '李强'), name: '操作员' },
    ],
  },
];
