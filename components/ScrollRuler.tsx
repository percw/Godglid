import React, { useLayoutEffect, useRef } from 'react';

interface ScrollRulerProps {
  min: number;
  max: number;
  step?: number;
  /** Null until something is measured. The ruler then rests on `start`. */
  value: number | null;
  start?: number;
  /** Steps between the numbers on the ruler. */
  labelEvery?: number;
  label: string;
  unit: string;
  onChange: (value: number) => void;
}

const STEP_PX = 10;

/** A measuring tape that is dragged under a fixed mark, so nothing has to be typed. */
export const ScrollRuler: React.FC<ScrollRulerProps> = ({
  min,
  max,
  step = 1,
  value,
  start = 0,
  labelEvery = 10,
  label,
  unit,
  onChange,
}) => {
  const tape = useRef<HTMLDivElement>(null);
  const position = useRef<number | null>(null);
  const mouse = useRef<{ x: number; scroll: number } | null>(null);
  const steps = Math.round((max - min) / step);
  const current = Math.min(max, Math.max(min, value ?? start));

  // Moves the tape when the value comes from somewhere else than a drag
  useLayoutEffect(() => {
    if (position.current === current || !tape.current) return;
    position.current = current;
    tape.current.scrollLeft = ((current - min) / step) * STEP_PX;
  }, [current, min, step]);

  const set = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    if (clamped !== value) onChange(clamped);
  };

  const readTape = () => {
    const at = min + Math.round(tape.current!.scrollLeft / STEP_PX) * step;
    if (at === position.current) return;
    position.current = at;
    if (at % 5 === 0) navigator.vibrate?.(6);
    onChange(at);
  };

  const keys: Record<string, number> = {
    ArrowRight: step,
    ArrowUp: step,
    ArrowLeft: -step,
    ArrowDown: -step,
    PageUp: step * labelEvery,
    PageDown: -step * labelEvery,
  };

  return (
    <div className="relative h-20 rounded-xl overflow-hidden bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#334155]">
      <div
        ref={tape}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={value === null ? undefined : `${value} ${unit}`}
        onScroll={readTape}
        onKeyDown={(e) => {
          if (!(e.key in keys)) return;
          e.preventDefault();
          set(current + keys[e.key]);
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse') return;
          mouse.current = { x: e.clientX, scroll: tape.current!.scrollLeft };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (mouse.current) tape.current!.scrollLeft = mouse.current.scroll + mouse.current.x - e.clientX;
        }}
        onPointerUp={() => (mouse.current = null)}
        onPointerCancel={() => (mouse.current = null)}
        className="h-full overflow-x-auto overflow-y-hidden no-scrollbar overscroll-x-contain cursor-grab active:cursor-grabbing select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0066FF]"
      >
        <div className="h-full px-[50%] box-content" style={{ width: steps * STEP_PX }}>
          <div className="relative h-full" style={{ width: steps * STEP_PX }}>
            {Array.from({ length: steps + 1 }, (_, i) => {
              const big = i % labelEvery === 0;
              return (
                <React.Fragment key={i}>
                  <span
                    className={`absolute top-0 w-px ${
                      big
                        ? 'h-9 bg-[#0E1726] dark:bg-[#F1F5F9]'
                        : i % 5 === 0
                        ? 'h-6 bg-[#64748B]'
                        : 'h-4 bg-[#94A3B8] dark:bg-[#475569]'
                    }`}
                    style={{ left: i * STEP_PX }}
                  />
                  {big && (
                    <span
                      className="absolute bottom-2 w-12 -ml-6 text-center text-sm font-bold tabular-nums"
                      style={{ left: i * STEP_PX }}
                    >
                      {String(min + i * step).replace('-', '−')}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -ml-0.5 h-12 w-1 rounded-b bg-[#0066FF] dark:bg-[#00D2FF]"
      />
    </div>
  );
};
