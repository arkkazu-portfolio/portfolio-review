import { useId } from 'react';

export function Artwork() {
  const id = useId().replaceAll(':', '');
  return (
    <svg className="artwork" viewBox="0 0 340 270" aria-hidden="true" focusable="false">
      <defs className="artwork__definitions">
        <linearGradient
          className="artwork__gradient"
          id={`${id}-metal`}
          x1="0"
          y1="0"
          x2="1"
          y2=".3"
        >
          <stop className="artwork__stop" stopColor="#3b3c39" />
          <stop className="artwork__stop" offset=".2" stopColor="#85867f" />
          <stop className="artwork__stop" offset=".36" stopColor="#f0f1ea" />
          <stop className="artwork__stop" offset=".5" stopColor="#94958e" />
          <stop className="artwork__stop" offset=".65" stopColor="#d6d8d0" />
          <stop className="artwork__stop" offset=".82" stopColor="#4b4d47" />
          <stop className="artwork__stop" offset="1" stopColor="#bcbfb6" />
        </linearGradient>
        <linearGradient
          className="artwork__gradient"
          id={`${id}-light`}
          x1="0"
          y1="0"
          x2=".3"
          y2="1"
        >
          <stop className="artwork__stop" stopColor="#f9faef" />
          <stop className="artwork__stop" offset=".27" stopColor="#caced3" />
          <stop className="artwork__stop" offset=".6" stopColor="#575b51" />
          <stop className="artwork__stop" offset="1" stopColor="#b0b5a8" />
        </linearGradient>
        <filter className="artwork__filter" id={`${id}-shadow`}>
          <feDropShadow
            className="artwork__shadow"
            dx="5"
            dy="15"
            stdDeviation="6"
            floodOpacity=".3"
          />
        </filter>
      </defs>
      <g className="artwork__sculpture" filter={`url(#${id}-shadow)`}>
        <path
          className="artwork__ribbon"
          d="M93 242C-5 123 23 41 139 55C266 70 287 215 179 215C96 215 68 110 174 98C268 87 330 157 301 245"
          fill="none"
          stroke={`url(#${id}-metal)`}
          strokeWidth="53"
        />
        <path
          className="artwork__edge"
          d="M95 241C-2 121 26 44 139 57C263 72 283 213 179 213"
          fill="none"
          stroke="#f1f3e8"
          strokeWidth="1.4"
          opacity=".65"
        />
        <path
          className="artwork__ribbon"
          d="M174 98C264 86 328 156 300 245"
          fill="none"
          stroke={`url(#${id}-light)`}
          strokeWidth="49"
        />
        <path
          className="artwork__edge"
          d="M174 74C273 62 354 159 325 251"
          fill="none"
          stroke="#e9ece2"
          strokeWidth="1"
          opacity=".7"
        />
      </g>
    </svg>
  );
}
