// 测试数据：定高 + 不定高两份

/** 行数据：固定高度版，行高由全局常量 ROW_HEIGHT 决定，行内不携带高度信息 */
export interface Row {
  id: number;
  text: string;
  height?: number;
}

/** 定高列表：10 万条，每行固定 32px（高度由 Listy 的定高公式消费） */
export const ROW_HEIGHT = 32

export const fixedRows: Row[] = Array.from({ length: 100000 }, (_, i) => ({
  id: i,
  text: `Item ${i}`,
}))

/** 行数据：不定高版，每行自带 height（声明高度须等于渲染后的真实像素高，否则前缀和会漂移） */
export interface VarRow extends Row {
  height: number
}

/** 线性同余伪随机，固定种子保证每次刷新数据一致 */
let seed = 42
const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280

/**
 * 不定高列表：1000 条，高度 10~120 随机；
 * id 100~179 固定 20px 矮行区（用于复现/验证矮行区的覆盖能力）
 */
export const varRows: VarRow[] = Array.from({ length: 1000 }, (_, i) => ({
  id: i,
  text: `Item ${i}`,
  height: i >= 100 && i < 180 ? 20 : Math.round(10 + rand() * 110),
}))

/**
 * 高度未知列表：1000 条，不携带 height，真实高度由文本换行后自然撑开（1~5 行不等）
 * 供「估算 + 测量回填」方案使用
 */
export const unknownRows: Row[] = Array.from({ length: 1000 }, (_, i) => ({
  id: i,
  text: Array.from({ length: 1 + Math.floor(rand() * 5) }, () => `Item ${i} 的一些文本内容`).join('，'),
}))
