import { RefObject, useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Row } from "../../data";

/** 预渲染行数 */
const OVERSCAN = 5;

/**
 * 不定高虚拟列表的可视窗口计算
 * 返回：切片范围 [startIndex, endIndex) 内的行、切片的像素偏移、总高、滚动回调
 */
export const useVirtualWindow = (rows: Row[], height: number, guessHeight: number, inner: RefObject<HTMLDivElement>) => {
  const [scrollTop, setScrollTop] = useState(0);
  const [measured, setMeasured] = useState<Map<number, number>>(() => new Map());
  const heights = useMemo(() => {
    return rows.map(row => measured.get(row.id) ?? guessHeight);
  }, [guessHeight, measured, rows]);
  /**
   * 前缀和（教科书版）：prefix[i] = h[0] + … + h[i]，即第 i 行的底边位置，长度 n。
   * 第 k 行占据 [prefix[k-1], prefix[k])，prefix[-1] 视为 0；总高 = prefix[n-1]。
   */
  const prefix = useMemo(() => {
    const result: number[] = new Array(rows.length);
    result[0] = heights[0];
    for (let i = 1; i < result.length; i++) {
      result[i] = result[i - 1] + heights[i];
    }
    return result;
  }, [heights, rows.length]);
  /** 二分：最小 i 使 prefix[i] > scrollTop，即底边超过 scrollTop 的第一行 = scrollTop 所在行 */
  const findStartRow = useCallback((scrollTop: number) => {
    let left = 0;
    let right = prefix.length - 1;
    while (left <= right) {
      const mid = left + Math.floor((right - left) / 2);
      if (prefix[mid] <= scrollTop) {
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }
    return left;
  }, [prefix]);
  /**
   * 二分：最小 j 使 prefix[j] >= 视口底边，该行是最后一条可见行，slice 右开所以 end = j + 1。
   * 底边超过总高时 j = n，end = n + 1，由调用处夹回 n。
   */
  const findEndIndex = useCallback((scrollTop: number) => {
    const target = scrollTop + height;
    let left = 0;
    let right = prefix.length - 1;
    while (left <= right) {
      const mid = left + Math.floor((right - left) / 2);
      if (prefix[mid] >= target) {
        right = mid - 1;
      } else {
        left = mid + 1;
      }
    }
    return left + 1;
  }, [prefix, height]);
  /** 切片起点：所在行向上扩 OVERSCAN，顶部夹到 0 */
  const startIndex = useMemo(() => {
    return Math.max(0, findStartRow(scrollTop) - OVERSCAN);
  }, [scrollTop, findStartRow]);
  /** 切片终点：底边行向下扩 OVERSCAN，尾部夹到 n */
  const endIndex = useMemo(() => {
    return Math.min(rows.length, findEndIndex(scrollTop) + OVERSCAN);
  }, [rows.length, scrollTop, findEndIndex]);
  /** 滚动回调：只需更新 scrollTop，start/end/偏移全部由它派生 */
  const handleScrollTop = useCallback((e: Event) => {
    const newScrollTop = (e.target as HTMLElement).scrollTop;
    setScrollTop(newScrollTop);
  }, []);
  /** 切片容器向下偏移的像素：切片起点行的顶边 = 上一行的底边，第 0 行顶边为 0 */
  const innerTransform = useMemo(() => {
    return startIndex === 0 ? 0 : prefix[startIndex - 1];
  }, [prefix, startIndex]);
  /** 实际渲染的行 */
  const visibleRows = useMemo(() => rows.slice(startIndex, endIndex), [rows, startIndex, endIndex]);
  /** 占位总高：最后一行的底边 */
  const totalHeight = prefix[prefix.length - 1];
  useLayoutEffect(() => {
    if (!inner.current) {
      return;
    }
    const children = Array.from(inner.current.children);
    children.forEach((item, index) => {
      const row = visibleRows[index];
      if (measured.has(row.id)) {
        return;
      }
      setMeasured((prev) => {
        const temp = new Map(prev);
        temp.set(row.id, item.getBoundingClientRect().height);
        return temp;
      })
    })
  }, [inner, measured, visibleRows]);
  return {
    innerTransform,
    totalHeight,
    handleScrollTop,
    visibleRows,
    measured,
  };
};
