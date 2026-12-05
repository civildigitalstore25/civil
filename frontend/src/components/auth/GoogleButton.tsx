import React, { useLayoutEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';

interface GoogleButtonProps {
  onCredential: (credential: string) => void;
  onError: () => void;
}

/** Google renders this button in an iframe with a fixed pixel width, so measure the column first. */
export const GoogleButton: React.FC<GoogleButtonProps> = ({ onCredential, onError }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const measured = boxRef.current?.offsetWidth || 320;
    // Google accepts 200-400px.
    setWidth(Math.max(200, Math.min(400, Math.floor(measured))));
  }, []);

  return (
    <div ref={boxRef} className="flex w-full min-h-[44px] justify-center">
      {width && (
        <GoogleLogin
          onSuccess={({ credential }) => credential && onCredential(credential)}
          onError={onError}
          text="continue_with"
          shape="pill"
          size="large"
          width={width}
        />
      )}
    </div>
  );
};

export default GoogleButton;
