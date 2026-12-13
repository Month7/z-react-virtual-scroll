/**
 * 布局策略：把「行号 ↔ 像素位置」的映射封装起来。
 *
 * 定高和不定高的虚拟滚动只有这四个问题不同，其余（滚动监听、切片、translateY、DOM 结构）完全共用。
 * 换一种高度来源时只需新增一个 factory，hook 和组件不用改。
 */
export interface Layout {
  /** 占位元素的总高度 */
  totalHeight: number;
  /** 第 index 行的顶边位置，用作切片容器的 translateY */
  offsetOf: (index: number) => number;
  /** scrollTop 落在第几行 */
  startRow: (scrollTop: number) => number;
  /** 视口底边对应的 slice 终点（右开，不含） */
  endIndex: (scrollTop: number, viewportHeight: number) => number;
}

/**
 * 定高：行号和像素之间是简单的乘除法，全部 O(1)，不分配任何数组。
 */
export const createFixedLayout = (count: number, rowHeight: number): Layout => {
  return {
    totalHeight: count * rowHeight,
    offsetOf: (index) => index * rowHeight,
    startRow: (scrollTop) => Math.floor(scrollTop / rowHeight),
    endIndex: (scrollTop, viewportHeight) => Math.ceil((scrollTop + viewportHeight) / rowHeight),
  };
};

/**
 * 不定高：行高已知（来自数据或测量缓存），用前缀和 + 二分完成映射。
 *
 * 前缀和约定（教科书版）：prefix[i] = h[0] + … + h[i]，即第 i 行的底边位置，长度 n。
 * 第 k 行占据 [prefix[k-1], prefix[k])，prefix[-1] 视为 0；总高 = prefix[n-1]。
 */
export const createMeasuredLayout = (heights: number[]): Layout => {
  const prefix: number[] = new Array(heights.length);
  prefix[0] = heights[0];
  for (let i = 1; i < prefix.length; i++) {
    prefix[i] = prefix[i - 1] + heights[i];
  }
  /** 二分：最小 i 使 prefix[i] > scrollTop，即底边超过 scrollTop 的第一行 = scrollTop 所在行 */
  const startRow = (scrollTop: number) => {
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
  };
  /**
   * 二分：最小 j 使 prefix[j] >= 视口底边，该行是最后一条可见行，slice 右开所以 end = j + 1。
   * 底边超过总高时 j = n，end = n + 1，由调用处夹回 n。
   */
  const endIndex = (scrollTop: number, viewportHeight: number) => {
    const target = scrollTop + viewportHeight;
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
  };
  return {
    totalHeight: prefix[prefix.length - 1] ?? 0,
    /** 切片起点行的顶边 = 上一行的底边，第 0 行顶边为 0 */
    offsetOf: (index) => (index === 0 ? 0 : prefix[index - 1]),
    startRow,
    endIndex,
  };
};
