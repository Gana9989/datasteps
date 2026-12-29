// The three blocks echo the layers of the DataSteps mark.
export default function Summit() {
  return (
    <svg
      className="ds-summit"
      viewBox="0 0 265 190"
      aria-hidden="true"
      fill="none"
    >
      <ellipse
        cx="145"
        cy="161"
        rx="113"
        ry="16"
        fill="#6250cc"
        opacity=".12"
      />
      <path
        d="M23 106c-12-25 11-62 47-64 45-3 85 54 46 56-48 3-14-69 53-69"
        stroke="#9276ea"
        strokeWidth="2.5"
        strokeDasharray="4 7"
        strokeLinecap="round"
      />
      <path
        d="M203 92c18-38 35-40 32-22-2 10-20 31-31 37 40-31 63-12 34 2l-31 11"
        fill="#45bfac"
      />
      <path
        d="M69 134c-50-39-58-5-28 6l22 9c-29-22-15-59 6-15"
        fill="#7d69ed"
      />
      {(
        [
          [49, 130, 22, '#a490ff', '#8670e3'],
          [100, 100, 52, '#8265f8', '#6947dc'],
          [151, 70, 82, '#6242da', '#472ab3'],
        ] as const
      ).map(([x, y, h, light, dark], i) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
          <path d={'M0 0l15-10h51L51 0z'} fill="#c2b5ff" />
          <rect width="51" height={h} fill={light} />
          <path d={'M51 0l15-10v' + h + 'l-15 10z'} fill={dark} />
          {i < 2 ? (
            <path
              d="M19 10l5 4 8-9"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="m26 17 4 8 9 1-7 7 2 9-8-5-9 5 2-9-7-7 9-1Z"
              fill="#ffdc78"
            />
          )}
        </g>
      ))}
      <path
        d="M179 63V12"
        stroke="#413378"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M181 14c17-10 25 9 45-1l-7 14 7 11c-20 10-29-8-45 1Z"
        fill="#ff805c"
      />
      <path
        d="M74 14l4 12 12 4-12 4-4 12-4-12-12-4 12-4zm163 104 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"
        fill="#f5ac32"
      />
      <path d="M47 70l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="#8163ff" />
    </svg>
  )
}
