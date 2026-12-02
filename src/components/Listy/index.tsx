import { useEffect, useRef } from 'react';
import { VarRow } from '../../data';
import { useVirtualWindow } from './useVirtualWindow';
import './index.css';

export const Listy = (props: {
  height: number;
  rows: VarRow[]
}) => {
  const { rows, height } = props;

  const {
    visibleRows,
    innerTransform,
    handleScrollTop,
    totalHeight
  } = useVirtualWindow(rows, height);

  const container = useRef<HTMLDivElement>(null);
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
      {/* 占位：撑出真实总高，让滚动条反映全部内容 */}
      <div className="placeholder" style={{ height: totalHeight }}>
        {/* 切片容器：平移到切片起点行的顶边，钉在当前滚动位置 */}
        <div className="inner" style={{ transform: `translateY(${innerTransform}px)` }}>
          {/* 行高由数据决定，必须与 hook 里前缀和使用的 height 完全一致 */}
          {visibleRows.map(row => (
            <div className="item" key={row.id} style={{ height: row.height }}>{row.text}</div>
          ))}
        </div>
      </div>
    </div>
  );
};
