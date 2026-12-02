# z-react-window

虚拟滚动项目（React 18 + TS + Vite）。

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

## 不定高虚拟滚动原理（高度已知）

每行高度由数据自带（`varRows[i].height`），不需要渲染后测量。索引 ↔ 像素的映射不再是乘除法，改用**前缀和 + 二分**。

### 代码分层

```
useVirtualWindow.ts   hook：前缀和、两个二分、start/end/偏移/总高，全部由 scrollTop 派生
index.tsx             组件：只负责 DOM 结构、绑 onscroll、把 hook 的结果贴到 style 上
```

scrollTop 是 hook 里唯一的 state，其余全是 `useMemo` 派生——滚动回调只做 `setScrollTop`。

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

## 性能对比

| | 全量渲染 | 虚拟滚动 |
|---|---|---|
| DOM 节点 | 100,000 | ~10 |
| 首屏主线程 | ~1.9s | 几十 ms |
| 每次滚动 re-render | 全量 diff | 十几条 diff |
