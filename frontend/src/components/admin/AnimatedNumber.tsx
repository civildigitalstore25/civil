import React, { useEffect, useRef, useState } from 'react';
import { useSeen } from '../../hooks/useSeen';

const DURATION_MS = 900;

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
}

/** Counts up from zero when first seen, then from the old value to the new one whenever it changes. */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({ value, format }) => {
  const { ref, seen } = useSeen<HTMLSpanElement>();
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    if (!seen) return;
    const from = shownRef.current;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : DURATION_MS;
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      shownRef.current = progress === 1 ? value : Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      setShown(shownRef.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [seen, value]);

  return (
    <span ref={ref} className="tabular-nums">
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
};

export default AnimatedNumber;
