import { useEffect, useMemo, useRef, useState } from 'react';
import { fixedRows, ROW_HEIGHT } from '../../data';
import './index.css';

/** 预渲染行数 */
const OVERSCAN = 5;

export const Listy = (props: {
  height: number;
}) => {
  const { height } = props;
  const [start, setStart] = useState(0);
  
  const [end, setEnd] = useState(Math.ceil(height / ROW_HEIGHT) + OVERSCAN);
  const visibleRows = useMemo(() => fixedRows.slice(start, end), [start, end]);
  const innerTransform = useMemo(() => `translateY(${start * ROW_HEIGHT}px)`, [start]);
  const placeholderHeight = fixedRows.length * ROW_HEIGHT;
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    container.current.onscroll = (e: Event) => {
      const scrollTop = (e.target as HTMLElement).scrollTop;
      setStart(Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN));
      setEnd(Math.min(fixedRows.length, Math.ceil((scrollTop + height) / ROW_HEIGHT) + OVERSCAN));
    }
  }, [])
  return (
    <div className="list" ref={container} style={{ height }}>
      <div className="placeholder" style={{ height: placeholderHeight }}>
        <div className="inner" style={{ transform: innerTransform }}>
          {visibleRows.map(row => (
            <div className="item" key={row.id}>{row.text}</div>
          ))}
        </div>
      </div>
    </div>
  );
};
