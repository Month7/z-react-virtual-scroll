# z-react-window

虚拟滚动项目（React 18 + TS + Vite）。一个 `Listy` 组件同时支持定高和不定高两种模式。

## 问题

10 万条数据全量渲染时：DOM 节点 10 万个，首屏 Rendering 1s+ / Scripting 800ms+，任何 state 变化都要对 10 万节点做 reconciliation。

## 定高虚拟滚动原理

三个坐标系对齐的问题：**滚动位置（物理坐标）**、**数据索引（内容坐标）**、**DOM 渲染（可视窗口）**。

### DOM 结构

```
.list          固定高度，overflow-y: auto，滚动容器
  └─ .placeholder   height = total × ROW_HEIGHT，撑出"假"总高度，让滚动条真实
       └─ .inner    translateY(start × ROW_HEIGHT)，把切片钉到当前滚动位置
            └─ 可视区的十几条 item
```

### 核心链路

```
scrollTop ──→ start = floor(scrollTop / ROW_HEIGHT)
              end   = ceil((scrollTop + viewportHeight) / ROW_HEIGHT)
              slice(start, end) 渲染
```

- **placeholder 撑高**：内容只有十几条时，滚动容器撑不起大 scrollTop，必须用占位元素造出总高度
- **translateY 对齐**：inner 必须跟随 `start × ROW_HEIGHT` 平移，否则内容坐标（跟 start 走的 slice）和物理坐标（DOM 位置）错开，可见行会原地换血闪烁
- **取整方向**：`start` 向下取整、`end` 向上取整——顶部/底部半露的行也要收进 slice，两头都往"多渲染"偏，宁可多画一条不让边缘露白
- **overscan**：快速滚动时 React 重渲染落后于合成器滚动，切片两头各多渲染几条作为缓冲

## 不定高虚拟滚动原理（前缀和 + 二分）

每行高度已知（来自数据或测量缓存），不需要当场测量。索引 ↔ 像素的映射不再是乘除法，改用**前缀和 + 二分**。

### 前缀和约定

```
prefix[i] = h[0] + h[1] + … + h[i]      // 第 i 行的底边位置，长度 n
第 k 行占据 [prefix[k-1], prefix[k])       // prefix[-1] 视为 0
总高 = prefix[n-1]
```

前缀和严格递增，所以「像素位置 → 行号」可以在 O(log n) 内二分得到。

### 核心链路

| 用途 | 公式 | 二分写法（闭区间 `while (left <= right)`） |
|---|---|---|
| start（所在行） | 最小 i 使 `prefix[i] > scrollTop` | `prefix[mid] <= scrollTop` 收左界，返回 `left` |
| end（右开） | 最小 j 使 `prefix[j] >= scrollTop + vh`，再 **+1** | `prefix[mid] >= target` 收右界，返回 `left + 1` |
| translateY | `start === 0 ? 0 : prefix[start - 1]`（切片起点行的顶边 = 上一行底边） | |
| placeholder 高度 | `prefix[n - 1]` | |

两端取整方向和定高版一致：start 取「最后一个顶边 ≤ scrollTop 的行」（跨在顶边的行要画），end 取「底边 ≥ 视口底边的行」再右开（跨在底边的行也要画）。

拿 `[10, 20, 40, 60]`、scrollTop=35、视口 10 对拍：`prefix = [10, 30, 70, 130]` → start=2、end=3、translateY=30、总高=130。

### 账实相符

前缀和算的是「账」，DOM 画的是「实」，两者必须严格相等：

- item 必须内联 `style={{ height: row.height }}`，不能只靠 CSS 的固定值
- `.item` 不能加垂直 padding / border（content-box 会把真实高度撑离声明值，偏差随滚动距离累计放大）

## 不定高虚拟滚动原理（高度未知）

行高不在数据里，渲染出来才知道。思路是**先估算、渲染后测量回填**：坐标系（前缀和）不再是预先算好的常量，而是一个随测量不断修正的估算值。

### 与「前缀和 + 二分」的唯一区别

前缀和的原料从 `rows[i].height` 换成：

```
heights[i] = measured.get(row.id) ?? estimateHeight      // 测过用真实值，没测过用估算值
```

前缀和、二分、start/end、translateY、总高的公式全部不变，只是都从 `heights` 派生。已测行是真实值、未测行是估算值，两者混在同一个数组里累加。

### 三份数据

```
measured       Map<行 id, 真实高度>   只增不改，滚回已测区域不用重测
estimateHeight 未测行的估算高度
heights        两者合并，参与前缀和计算
```

按行 `id` 而不是下标存高度，列表增删、排序后每一行查到的仍是自己的高度。

### 测量回路

```
1. scrollTop 变 → 切片 [start, end) 渲染
2. 未测行：height: auto，交给内容自然撑开
3. useLayoutEffect：读每个未测行的真实高度 → measured.set(row.id, h)
4. heights → 前缀和重算 → 再渲染：这些行变为固定高度
```

- **在 useLayoutEffect 里测量**：DOM 提交后、浏览器绘制前完成回填和重渲染，用户看不到「估算高度 → 真实高度」的中间态
- **高度问 DOM，身份问数据**：`inner.children` 的第 i 个节点对应切片第 i 行，高度用 `getBoundingClientRect()` 读，`id` 从 `visibleRows[i]` 取
- **只测一次**：已测过的行直接跳过，没有新测量就不更新 state，避免无意义的重渲染
- **估算偏大时自动收敛**：首帧切片盖不满视口 → 测量后重算 → 补渲染几行，同一帧内收敛

### 固有现象

- **滚动条长度会变**：总高 = 已测部分的真实值 + 未测部分的估算值，越往下滚测得越多，总高不断修正。估算越准变化越小
- **需要 `overflow-anchor: none`**：总高变化会触发浏览器的滚动锚定修正，与 translateY 互相干扰，关闭后由自己的坐标系全权负责

## 两种模式的统一

### 参数设计

用可辨识联合（discriminated union）区分模式，由类型保证两种参数互斥：

```ts
type ListyProps = { height: number; rows: Row[] } & (
  | { rowHeight: number }       // 定高
  | { estimateHeight: number }  // 不定高
)
```

传了 `rowHeight` 就是定高，传了 `estimateHeight` 就是不定高；不需要额外的 `mode` 参数，也不会出现「声明定高却没传行高」的矛盾组合。

### 布局策略

两种模式真正不同的只有四个问题，把它们收敛成一个 `Layout` 接口：

```ts
interface Layout {
  totalHeight: number;                                  // 占位多高
  offsetOf(index: number): number;                      // 第 index 行的顶边（translateY 用）
  startRow(scrollTop: number): number;                  // scrollTop 落在哪一行
  endIndex(scrollTop: number, viewport: number): number; // slice 右开的 end
}
```

| | `createFixedLayout` | `createMeasuredLayout` |
|---|---|---|
| 行号 ↔ 像素 | 乘除法，O(1) | 前缀和 + 二分，O(log n) |
| 额外内存 | 无 | 一个前缀和数组 |
| 测量 | 不需要 | 渲染后测量回填 |

滚动监听、切片、overscan、translateY、DOM 结构两种模式完全共用，hook 只负责按参数选一个 layout。

定高模式省下的开销按收益排序：不做测量那一轮重渲染、不调用会强制浏览器布局的 `getBoundingClientRect()`、不分配高度数组；查找从 O(log n) 变 O(1) 的收益最小。

### 代码分层

```
layouts.ts            纯函数：Layout 接口 + 定高 / 不定高两个 factory，不依赖 React
useVirtualWindow.ts   hook：选 layout、由 scrollTop 派生切片范围和偏移、不定高时的测量回路
index.tsx             组件：DOM 结构、绑 onscroll、按模式决定行的样式
```

`scrollTop` 是 hook 里唯一的滚动状态，切片范围和偏移全部由它派生，滚动回调只做 `setScrollTop`。

## 性能对比

| | 全量渲染 | 虚拟滚动 |
|---|---|---|
| DOM 节点 | 100,000 | ~10 |
| 首屏主线程 | ~1.9s | 几十 ms |
| 每次滚动 re-render | 全量 diff | 十几条 diff |
