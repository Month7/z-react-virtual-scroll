// 测试数据：定高 + 不定高两份

export interface Row {
  id: number
  text: string
}

/** 定高列表：10 万条，每行固定 32px */
export const ROW_HEIGHT = 32

export const fixedRows: Row[] = Array.from({ length: 100000 }, (_, i) => ({
  id: i,
  text: `Item ${i}`,
}))

// 不定高列表：高度 40~120 随机，固定种子保证每次可复现
export interface VarRow extends Row {
  height: number
}

let seed = 42
const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280

export const varRows: VarRow[] = Array.from({ length: 1000 }, (_, i) => ({
  id: i,
  text: `Item ${i}`,
  height: Math.round(40 + rand() * 80),
}))
