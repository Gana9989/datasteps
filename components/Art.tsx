export function Brand() {
  return (
    <span className="brand flex items-center">
      <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden>
        {[14, 7, 0].map((y, i) => (
          <path
            key={y}
            transform={'translate(0 ' + y + ')'}
            d="m3 11 16-8a2 2 0 0 1 2 0l16 8a2 2 0 0 1 0 3l-16 8a2 2 0 0 1-2 0L3 14a2 2 0 0 1 0-3"
            fill={['#5030cf', '#8163ff', '#a993ff'][i]}
            stroke="var(--panel)"
            strokeWidth="1.6"
          />
        ))}
        <path d="m13 12 7-3.6 7 3.6-7 3.6Z" fill="#fff" />
      </svg>
      DataSteps
    </span>
  )
}

export function ModuleIcon({ id, size = 25 }: { id: string; size?: number }) {
  return (
    <svg width={size} height={size} aria-hidden viewBox="0 0 32 32" fill="none">
      {id === 'python' ? (
        <>
          <path
            fill="#3776ac"
            d="M15.6 1C9.8 1 9 3.2 9 5v4h7v1H5C2.4 10 1 13 1 16.5 1 21 3 23 5 23h3v-3.5c0-2.8 2-4.5 4.5-4.5h7c2.2 0 3.5-1.7 3.5-4V5c0-2.6-2.5-4-7.4-4Z"
          />
          <path
            fill="#ffca37"
            d="M16.4 31C22.2 31 23 28.8 23 27v-4h-7v-1h11c2.6 0 4-3 4-6.5C31 11 29 9 27 9h-3v3.5c0 2.8-2 4.5-4.5 4.5h-7C10.3 17 9 18.7 9 21v6c0 2.6 2.5 4 7.4 4Z"
          />
          <circle cx="12.5" cy="5.1" r="1.45" fill="white" />
          <circle cx="19.5" cy="26.9" r="1.45" fill="white" />
        </>
      ) : id === 'numpy' ? (
        <>
          <path d="m1.5 8 14.2-7L30 8l-14.3 7Z" fill="#56b9ec" />
          <path d="M1.5 9.7 15 16.4V31L1.5 24.1Z" fill="#4089d2" />
          <path d="M16.7 16.4 30 9.7v14.4L16.7 31Z" fill="#3459a2" />
          <path
            d="m8.7 4.2 14.4 7.4m-.1-7.3L8.4 11.6m0 1.1v15.4m-7.2-11.3 14 7"
            stroke="var(--panel)"
            strokeWidth="1.4"
          />
          <path
            d="M20 27v-9.6l6.6 5.8v-9.5"
            stroke="white"
            strokeWidth="1.75"
          />
        </>
      ) : id === 'pandas' ? (
        <g strokeWidth="3.4" stroke="var(--pandas)">
          <path d="M5 7v18m7-24v8m0 6v9m7-16v9m0 6v8m7-24v18" />
          <path d="M12 10.5v3" stroke="#ffa527" />
          <path d="M19 18.5v3" stroke="#eb397d" />
        </g>
      ) : id === 'matplotlib' ? (
        <>
          <circle cx="16" cy="16" r="14.7" stroke="#94a3bb" fill="#f5faff" />
          {[
            '#2791bd',
            '#ffaf36',
            '#5fac88',
            '#dd6b42',
            '#ffee73',
            '#529dd1',
            '#ff9f34',
            '#ffdb66',
            '#3099d4',
            '#4ed3b6',
            '#ffcb4a',
            '#da6659',
          ].map((color, i) => (
            <path
              key={i}
              transform={'rotate(' + i * 30 + ' 16 16)'}
              d={
                'M16 16v-' +
                [13, 8, 6, 10, 13, 9, 7, 12, 10, 7, 11, 8][i] +
                'l4 1Z'
              }
              fill={color}
            />
          ))}
          {[5, 10].map((r) => (
            <circle
              key={r}
              cx="16"
              cy="16"
              r={r}
              stroke="#647994"
              strokeWidth=".55"
            />
          ))}
        </>
      ) : (
        <>
          <clipPath id={'sea' + size}>
            <circle cx="16" cy="16" r="15" />
          </clipPath>
          <g clipPath={'url(#sea' + size + ')'}>
            <path fill="#b1dce1" d="M0 0h32v32H0z" />
            {['#70b9c3', '#4f9aaa', '#346d91', '#234376'].map((fill, i) => (
              <path
                key={i}
                d="M-1 11C12-5 18 21 33 6V35H-1Z"
                fill={fill}
                transform={'translate(0 ' + i * 5 + ')'}
                stroke="#e8f7f8"
                strokeWidth="1"
              />
            ))}
          </g>
        </>
      )}
    </svg>
  )
}

export function Buddy() {
  return (
    <svg
      viewBox="0 0 180 112"
      fill="none"
      width="164"
      role="img"
      aria-label="A smiling purple cube waving"
    >
      <defs>
        <linearGradient id="side" x1="1" x2=".2" y1=".1" y2="1">
          <stop stopColor="#8c74fe" />
          <stop offset="1" stopColor="#6345ea" />
        </linearGradient>
        <linearGradient id="front" x1=".2" y1="0" x2=".9" y2="1">
          <stop stopColor="#c4b4ff" />
          <stop offset="1" stopColor="#9079fa" />
        </linearGradient>
      </defs>
      <ellipse cx="89" cy="100" rx="49" ry="5.2" fill="#7651ec" opacity=".13" />
      <g
        stroke="#352462"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M72 78 70 97M99 83l3 14M57 55Q43 70 46 81" />
        <path
          d="M70 98q0-8-8-5-5 2-5 5Zm32 0q0-8 8-5 5 2 5 5Z"
          fill="#352462"
        />
        <path d="M120 59q21 1 20-21" />
        <circle cx="46" cy="81" r="2.6" fill="#352462" />
      </g>
      <g
        stroke="#583ac5"
        strokeWidth="1.7"
        strokeLinejoin="round"
        transform="rotate(-6 85 58)"
      >
        <path
          d="M54 38Q54 34 59 32L78 21Q82 19 87 20L122 28Q126 29 126 35V70Q126 75 122 77L104 88Q100 90 95 89L59 80Q54 79 54 74Z"
          fill="url(#side)"
        />
        <path
          d="m55 37 45 9 24-15L86 20q-4-1-8 1L58 32q-4 2-3 5Z"
          fill="#dbceff"
        />
        <path
          d="M54 39q0-6 6-4l36 8q6 1 6 7v33q0 8-7 6L59 80q-5-1-5-7Z"
          fill="url(#front)"
        />
        <path
          d="M58 43q-1-5 5-3l20 4"
          stroke="white"
          opacity=".55"
          strokeLinecap="round"
        />
        <g stroke="none" fill="#291b52">
          <ellipse cx="66" cy="57" rx="2.8" ry="4.3" />
          <ellipse cx="89" cy="61" rx="2.8" ry="4.3" />
          <g fill="#ffafd0">
            <ellipse cx="63" cy="64" rx="4.6" ry="2.6" />
            <ellipse cx="92" cy="68" rx="4.6" ry="2.6" />
          </g>
        </g>
        <path
          d="M74 65q3 7 9 1"
          stroke="#302057"
          strokeLinecap="round"
          strokeWidth="2.6"
        />
      </g>
      <path
        d="M140 44q-6 0-7-6l-1-6q0-4 3-1l2 3-1-8q0-4 3-2l2 8 2-8q2-3 3 0l-1 9 4-4q3-1 2 2l-4 9q-2 5-7 4Z"
        stroke="#342263"
        strokeWidth="1.4"
        fill="#392765"
      />
      <path
        d="M39 24q2 10 10 11-8 1-10 11-2-10-10-11 8-1 10-11Zm100 42q1.5 7 7 8-6 1-7 8-1-7-7-8 5-1 7-8Z"
        fill="#ffbe37"
      />
      <path
        d="M19 58q2 7 7 8-6 1-7 8-1-7-7-8 5-1 7-8ZM110 3q1 7 7 8-6 1-7 8-2-7-7-8 5-1 7-8Z"
        fill="#9c85f9"
      />
      <path
        d="m153 20 4-5m-1 12 6-2m-18-9 1-6"
        stroke="#9775ee"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
