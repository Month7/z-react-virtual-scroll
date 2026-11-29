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

### 踩过的坑

1. **transform 写死 `translateY(0)`**：inner 钉死在 y=0，slice 换血时可见行文字原地跳变 → 闪烁；滚过一个视口后全空白
2. **scroll anchoring 自激振荡**：上述错位会让 Chrome 的滚动锚定反复修正 scrollTop（36 ↔ 68 无限往复，差值恰为一个 ROW_HEIGHT），停手后依然狂闪。修复 translateY 后回路断开；兜底可加 `overflow-anchor: none`
3. **重渲染慢一帧**：快速滚动时 React 重渲染落后于合成器滚动，上下边缘露白 → overscan（切片两头各多渲染几条）

## 性能对比

| | 全量渲染 | 虚拟滚动 |
|---|---|---|
| DOM 节点 | 100,000 | ~10 |
| 首屏主线程 | ~1.9s | 几十 ms |
| 每次滚动 re-render | 全量 diff | 十几条 diff |
