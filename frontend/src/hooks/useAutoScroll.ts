import { useEffect, useRef } from 'react';

const SPEED_PX_PER_SECOND = 40;
/** How long the strip stays still after a visitor lets go of it. */
const RESUME_DELAY_MS = 2500;

/**
 * Slowly scrolls a horizontal strip whose content is two identical halves, looping seamlessly.
 * It is a native scroll container, so visitors can still swipe it. It rests on hover, on touch,
 * on keyboard focus, while off screen, and for visitors who prefer reduced motion.
 */
export const useAutoScroll = <T extends HTMLElement>(enabled: boolean) => {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let hovered = false;
    let touching = false;
    let visible = false;
    let resumeAt = 0;
    let position = el.scrollLeft;
    let last = 0;
    let frame = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 100);
      last = now;
      frame = requestAnimationFrame(tick);
      if (hovered || touching || now < resumeAt || el.querySelector(':focus-visible')) return;

      // Browsers may round scrollLeft, so keep the exact position here unless the visitor moved it.
      if (Math.abs(el.scrollLeft - position) > 2) position = el.scrollLeft;
      position += (SPEED_PX_PER_SECOND * elapsed) / 1000;
      const half = el.scrollWidth / 2;
      if (position >= half) position -= half;
      el.scrollLeft = position;
    };

    const update = () => {
      cancelAnimationFrame(frame);
      if (!visible || reducedMotion.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(el);

    const onPointerEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hovered = true;
    };
    const onPointerLeave = () => {
      hovered = false;
    };
    const onTouchStart = () => {
      touching = true;
    };
    const onTouchEnd = () => {
      touching = false;
      resumeAt = performance.now() + RESUME_DELAY_MS;
    };
    // Keeps waiting while the strip is still gliding after a swipe.
    const onScroll = () => {
      const now = performance.now();
      if (now < resumeAt) resumeAt = now + RESUME_DELAY_MS;
    };

    el.addEventListener('pointerenter', onPointerEnter);
    el.addEventListener('pointerleave', onPointerLeave);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    el.addEventListener('scroll', onScroll, { passive: true });
    reducedMotion.addEventListener('change', update);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('pointerenter', onPointerEnter);
      el.removeEventListener('pointerleave', onPointerLeave);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('scroll', onScroll);
      reducedMotion.removeEventListener('change', update);
    };
  }, [enabled]);

  return ref;
};
