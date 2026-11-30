// ============================================================
// NC 参数映射配置初始种子（§0.2 数据接入域，2026-11-30 新增）
// 口径：NC 参数槽位 ↔ 指标编码的全局字典，按 CNC 系统族配置一次、全厂设备复用
// （docs/程序文件比对与工艺参数比对_需求分析与方案.md §10.6）。
// —— 倍率（进给/主轴）NC 中不存在：取面板采集值，默认 100%，与 NC 无关；
// —— 取值口径统一为「实际值」（2026-11-30 需求方确认：设备转速/进给等均按模块采集的实际数值取值，
//    比对即按实际值进行）；指令值/推算/双比对仅在个别设备实际值取不到时作为兜底选项保留；
// —— 当前程序号：MES 下发时携带文件编码，具体值域待 MES 对接确认（拍板项 15），暂未映射；
// —— 配置交互为页面内演示编辑（同基础配置页口径），不写入快照。
// 指标编码取自 src/data/demo/metrics.js 目录。
// ============================================================

export const NC_SLOT_PROGRAM = '当前程序号';

export const ncMappingRules = [
  // 三菱（M80 ×26 / M70 ×1）
  { id: 'NCMAP-001', family: '三菱', slot: 'S', meaning: '主轴转速设定', metricCode: 'M.spindle_speed', metricName: '主轴转速', caliber: '实际值', status: '已映射', unitNote: 'G97 恒转速（rpm）；G96 恒线速时为 m/min，需按直径换算', user: '李明', time: '2026-09-16 10:20:00', note: '--' },
  { id: 'NCMAP-002', family: '三菱', slot: 'F', meaning: '进给率设定', metricCode: 'M.feed_rate', metricName: '进给速度', caliber: '实际值', status: '已映射', unitNote: 'G94 mm/min；G95 mm/r；攻牙段 = S × 螺距（0.5~1.0mm/r）', user: '李明', time: '2026-09-16 10:20:00', note: '--' },
  { id: 'NCMAP-003', family: '三菱', slot: '进给倍率', meaning: '面板进给倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '取面板采集值，授权范围按程序配置（拍板项 9）', user: '--', time: '--', note: '待采集侧提供倍率指标编码后绑定' },
  { id: 'NCMAP-004', family: '三菱', slot: '主轴倍率', meaning: '面板主轴倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '取面板采集值，默认 100%', user: '--', time: '--', note: '待采集侧提供倍率指标编码后绑定' },
  { id: 'NCMAP-005', family: '三菱', slot: '当前程序号', meaning: '运行中程序标识（MES 下发文件编码）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '用于查 MES 下发记录定位 NC 基线', user: '--', time: '--', note: 'MES 下发文件编码值域待对接确认（拍板项 15）' },

  // 西门子（828D ×6 / 802DSL）
  { id: 'NCMAP-006', family: '西门子', slot: 'S', meaning: '主轴转速设定', metricCode: 'M.spindle_speed', metricName: '主轴转速', caliber: '实际值', status: '已映射', unitNote: 'G97 恒转速（rpm）；取模块采集的实际转速', user: '李明', time: '2026-09-16 10:22:00', note: '口径统一按实际值（2026-11-30 需求方确认）' },
  { id: 'NCMAP-007', family: '西门子', slot: 'F', meaning: '进给率设定', metricCode: 'M.feed_rate', metricName: '进给速度', caliber: '实际值', status: '已映射', unitNote: 'G94 mm/min；G95 mm/r', user: '李明', time: '2026-09-16 10:22:00', note: '--' },
  { id: 'NCMAP-008', family: '西门子', slot: '进给倍率', meaning: '面板进给倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '取面板采集值', user: '--', time: '--', note: '待采集侧提供倍率指标编码后绑定' },
  { id: 'NCMAP-009', family: '西门子', slot: '主轴倍率', meaning: '面板主轴倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '取面板采集值', user: '--', time: '--', note: '待采集侧提供倍率指标编码后绑定' },
  { id: 'NCMAP-010', family: '西门子', slot: '当前程序号', meaning: '运行中程序标识（MES 下发文件编码）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '用于查 MES 下发记录定位 NC 基线', user: '--', time: '--', note: 'MES 下发文件编码值域待对接确认（拍板项 15）' },

  // 发那科（0i Mate-MD）
  { id: 'NCMAP-011', family: '发那科', slot: 'S', meaning: '主轴转速设定', metricCode: 'M.spindle_speed', metricName: '主轴转速', caliber: '实际值', status: '已映射', unitNote: 'FOCAS cnc_rdspindle 实际转速（含倍率与钳制效果）', user: '李明', time: '2026-09-16 10:24:00', note: '--' },
  { id: 'NCMAP-012', family: '发那科', slot: 'F', meaning: '进给率设定', metricCode: 'M.feed_rate', metricName: '进给速度', caliber: '实际值', status: '已映射', unitNote: 'FOCAS cnc_rdact 实际进给；刚性攻牙（G84/M29）强制倍率失效', user: '李明', time: '2026-09-16 10:24:00', note: '攻牙段倍率恒按 100% 判' },
  { id: 'NCMAP-013', family: '发那科', slot: '进给倍率', meaning: '面板进给倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'FOCAS cnc_rdovrd；刚性攻牙段被强制 100%', user: '--', time: '--', note: '待采集侧提供倍率指标编码后绑定' },
  { id: 'NCMAP-014', family: '发那科', slot: '主轴倍率', meaning: '面板主轴倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'FOCAS cnc_rdovrd', user: '--', time: '--', note: '待采集侧提供倍率指标编码后绑定' },
  { id: 'NCMAP-015', family: '发那科', slot: '当前程序号', meaning: '运行中程序标识（MES 下发文件编码）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'FOCAS cnc_exeprgname；用于定位 NC 基线', user: '--', time: '--', note: 'MES 下发文件编码值域待对接确认（拍板项 15）' },

  // 广数（25iMD 等）
  { id: 'NCMAP-016', family: '广数', slot: 'S', meaning: '主轴转速设定', metricCode: 'M.spindle_speed', metricName: '主轴转速', caliber: '实际值（模拟量采集）', status: '已映射', unitNote: 'IO/板卡采集，按接线点位', user: '李明', time: '2026-09-16 10:26:00', note: '广数 25iMD 走 IO 采集，无协议指令值' },
  { id: 'NCMAP-017', family: '广数', slot: 'F', meaning: '进给率设定', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'IO 点位待核实（拍板项 14）', user: '--', time: '--', note: '进给实测点位是否接入待确认' },
  { id: 'NCMAP-018', family: '广数', slot: '进给倍率', meaning: '面板进给倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'IO 点位待核实', user: '--', time: '--', note: '--' },
  { id: 'NCMAP-019', family: '广数', slot: '主轴倍率', meaning: '面板主轴倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'IO 点位待核实', user: '--', time: '--', note: '--' },
  { id: 'NCMAP-020', family: '广数', slot: '当前程序号', meaning: '运行中程序标识（MES 下发文件编码）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'IO 采集无程序号读取能力，待核实', user: '--', time: '--', note: '--' },

  // 其他（FAGOR / 宝元 LNC / 迈雷特 M20 / GUNT / DD-800M4）
  { id: 'NCMAP-021', family: '其他', slot: 'S', meaning: '主轴转速设定', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: 'FAGOR / 宝元 / 迈雷特 / GUNT / DD-800M4 按族配置', user: '--', time: '--', note: '专机不跑 G 代码程序时整族判「不适用」' },
  { id: 'NCMAP-022', family: '其他', slot: 'F', meaning: '进给率设定', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '同上', user: '--', time: '--', note: '--' },
  { id: 'NCMAP-023', family: '其他', slot: '进给倍率', meaning: '面板进给倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '同上', user: '--', time: '--', note: '--' },
  { id: 'NCMAP-024', family: '其他', slot: '主轴倍率', meaning: '面板主轴倍率（NC 无此参数，默认 100%）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '同上', user: '--', time: '--', note: '--' },
  { id: 'NCMAP-025', family: '其他', slot: '当前程序号', meaning: '运行中程序标识（MES 下发文件编码）', metricCode: '--', metricName: '--', caliber: '--', status: '未映射', unitNote: '同上', user: '--', time: '--', note: '--' },
];
