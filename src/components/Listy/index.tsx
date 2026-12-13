import { useEffect, useRef } from 'react';
import { Row } from '../../data';
import { useVirtualWindow } from './useVirtualWindow';
import './index.css';

export const Listy = (props: {
  height: number;
  rows: Row[];
  /** 不确定高度时，估算的子项高度 */
  guessHeight: number;
}) => {
  const { rows, height, guessHeight } = props;
  const container = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const {
    visibleRows,
    innerTransform,
    handleScrollTop,
    totalHeight,
    measured
  } = useVirtualWindow(rows, height, guessHeight, inner);

  useEffect(() => {
    const el = container.current;
    if (!el) {
      return;
    }
    el.onscroll = handleScrollTop;
    return () => {
      el.onscroll = null;
    };
  }, [handleScrollTop]);
  return (
    <div className="list" ref={container} style={{ height }}>
      {/* 占位：撑出真实总高，让滚动条反映全部内容 */}
      <div className="placeholder" style={{ height: totalHeight }}>
        {/* 切片容器：平移到切片起点行的顶边，钉在当前滚动位置 */}
        <div className="inner" ref={inner} style={{ transform: `translateY(${innerTransform}px)` }}>
          {visibleRows.map((row) => (
            <div 
              className="item item-auto" 
              key={row.id} 
              style={{ 
                height: measured.get(row.id) || 'auto', 
              }}
              >
                {row.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
