import React from 'react';

interface MovingTitleProps {
  text: string;
}

/**
 * One-line title that scrolls sideways in a seamless loop, whatever its length.
 * The text is rendered twice for the loop; the copy is hidden from screen readers.
 * Pauses while its card (`.group`) is hovered or focused. Styles: `.moving-title` in index.css.
 */
export const MovingTitle: React.FC<MovingTitleProps> = ({ text }) => (
  <span className="moving-title">
    <span
      className="moving-title__track"
      style={{ ['--moving-title-duration' as string]: `${Math.max(9, Math.round(text.length * 0.3))}s` }}
    >
      <span className="moving-title__text">{text}</span>
      <span className="moving-title__text moving-title__copy" aria-hidden="true">
        {text}
      </span>
    </span>
  </span>
);

export default MovingTitle;
