import { useEffect, useRef, useState } from 'react';

/** True from the first moment the element is on screen, so its entrance animation is not missed below the fold. */
export const useSeen = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.2 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [seen]);

  return { ref, seen };
};
