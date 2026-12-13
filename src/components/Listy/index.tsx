import { useEffect, useRef } from 'react';
import { Row } from '../../data';
import { useVirtualWindow } from './useVirtualWindow';
import './index.css';

/**
 * 两种模式由参数区分，类型保证互斥：
 * - 传 rowHeight：定高，走纯算术布局，不测量
 * - 传 estimateHeight：不定高，渲染后测量真实高度
 */
export type ListyProps = {
  height: number;
  rows: Row[];
} & (
  | { rowHeight: number }
  | { estimateHeight: number }
);

export const Listy = (props: ListyProps) => {
  const { rows, height } = props;
  const rowHeight = 'rowHeight' in props ? props.rowHeight : undefined;
  const estimateHeight = 'estimateHeight' in props ? props.estimateHeight : 0;
  const container = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const {
    visibleRows,
    innerTransform,
    handleScrollTop,
    totalHeight,
    measured
  } = useVirtualWindow(rows, height, rowHeight, estimateHeight, inner);

  useEffect(() => {
    const el = container.current;
    if (!el) {
      return;
    }
    el.onscroll = handleScrollTop;
    return () => {
      el.onscroll = null;
    };
  }, [handleScrollTop])
  return (
    <div className="list" ref={container} style={{ height }}>
      {/* 占位：撑出总高，让滚动条反映全部内容 */}
      <div className="placeholder" style={{ height: totalHeight }}>
        {/* 切片容器：平移到切片起点行的顶边，钉在当前滚动位置 */}
        <div className="inner" ref={inner} style={{ transform: `translateY(${innerTransform}px)` }}>
          {visibleRows.map((row) => (
            <div
              className={rowHeight !== undefined ? 'item' : 'item item-auto'}
              key={row.id}
              style={{ height: rowHeight !== undefined ? rowHeight : measured.get(row.id) || 'auto' }}
            >
              {row.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
