// ============================================================
// 指标显示名称解析（2026-12-14）
// 优先按「来源产品」匹配透传产品代码指标的中文名称，其次回退平台指标字典，
// 都没有命名时回退指标代码（保证页面不会出现空白名称）。
// 同一代码在不同透传产品下含义可能不同，因此传入 productName 时只在该产品内匹配。
// 透传产品结构见 src/data/demo/passthrough.js（产品 fields = 平台透传代码指标，name 为本系统维护的中文名称）。
// ============================================================

const normalize = (v) => String(v || '').trim();

function productsOf(entities) {
  return Object.values(entities?.passThroughProductsById || {});
}

function findPassthroughProduct(entities, productName) {
  const key = normalize(productName);
  if (!key) return null;
  return productsOf(entities).find((p) => p.productName === key || p.productCode === key || p.productId === key) || null;
}

export function findPassthroughIndicator(entities, metricCode, productName) {
  const code = normalize(metricCode);
  if (!code) return null;
  const product = findPassthroughProduct(entities, productName);
  const list = product ? [product] : productsOf(entities);
  for (const p of list) {
    const hit = (p.fields || []).find((i) => i.code === code);
    if (hit) return { ...hit, productName: p.productName, productCode: p.productCode };
  }
  return null;
}

// 名称：透传产品命名 → 平台指标字典 → 指标代码
export function metricDisplayName(entities, metricCode, productName) {
  const indicator = findPassthroughIndicator(entities, metricCode, productName);
  if (normalize(indicator?.name)) return normalize(indicator.name);
  const def = entities?.metricsByKey?.[metricCode];
  if (normalize(def?.name)) return normalize(def.name);
  return metricCode || '--';
}

// 列表/勾选项展示：中文名称（代码）；尚未命名时只显示代码，避免出现「代码（代码）」
export function metricLabel(entities, metricCode, productName) {
  const name = metricDisplayName(entities, metricCode, productName);
  return name && name !== metricCode ? `${name}（${metricCode}）` : (metricCode || '--');
}

// 指标元数据：透传产品指标优先，其次平台指标字典；用于单位、数据类型与精度展示
export function metricMeta(entities, metricCode, productName) {
  const indicator = findPassthroughIndicator(entities, metricCode, productName);
  const def = entities?.metricsByKey?.[metricCode] || null;
  const base = indicator || def;
  return {
    code: metricCode,
    name: metricDisplayName(entities, metricCode, productName),
    unit: base?.unit || '--',
    dataType: base?.dataType || '--',
    precision: base?.precision ?? '--',
    passthrough: !!indicator,
    indicator,
    def,
  };
}

// 产品指标命名状态：未命名 / 部分命名 / 已完成（派生，不落静态值）
export function namingStateOf(product) {
  const list = product?.fields || [];
  const named = list.filter((i) => normalize(i.name)).length;
  const status = named === 0 ? '未命名' : named === list.length ? '已命名' : '部分命名';
  return { total: list.length, named, status };
}
