import React from 'react';

export function BrandMark({ size = 24, light = false }) {
  return (
    <span className={`brand-mark ${light ? 'brand-mark-light' : ''}`} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M14 2.5C8.75 2.5 4.5 6.72 4.5 11.92C4.5 18.62 14 25.5 14 25.5C14 25.5 23.5 18.62 23.5 11.92C23.5 6.72 19.25 2.5 14 2.5Z"
          fill="currentColor"
          fillOpacity={light ? '0.2' : '0.16'}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M10.2 15.2L13 12.4L15 14.3L18.2 10.6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18.2" cy="10.6" r="1.5" fill="#FFC93C" />
      </svg>
    </span>
  );
}
