import React, { useLayoutEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';

interface GoogleButtonProps {
  onCredential: (credential: string) => void;
  onError: () => void;
}

/** Google accepts 200-400px. */
const clampWidth = (px: number) => Math.max(200, Math.min(400, Math.floor(px)));

/**
 * Google draws this button in an iframe with a fixed pixel width, so it cannot stretch with CSS.
 * We measure the column and redraw the button whenever the column width changes (rotation, resize),
 * so it always lines up with the other full-width buttons.
 */
export const GoogleButton: React.FC<GoogleButtonProps> = ({ onCredential, onError }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const update = () => {
      const next = clampWidth(box.clientWidth || 320);
      setWidth((prev) => (prev !== null && Math.abs(prev - next) < 4 ? prev : next));
    };
    update();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(update, 120);
    });
    observer.observe(box);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={boxRef} className="flex w-full h-11 items-center justify-center overflow-hidden">
      {width && (
        <GoogleLogin
          key={width}
          onSuccess={({ credential }) => credential && onCredential(credential)}
          onError={onError}
          text="continue_with"
          shape="pill"
          size="large"
          logo_alignment="center"
          width={width}
        />
      )}
    </div>
  );
};

export default GoogleButton;
