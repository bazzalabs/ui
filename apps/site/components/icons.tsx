import type { ReactNode } from 'react'

/** Drawn on a 16px box with one 1.5px round stroke and no fill. */
const icons = {
  file: (
    <>
      <path d="M9 1.75H4.75C3.92 1.75 3.25 2.42 3.25 3.25v9.5c0 .83.67 1.5 1.5 1.5h6.5c.83 0 1.5-.67 1.5-1.5V5.5L9 1.75Z" />
      <path d="M9 1.75V5.5h3.75M5.75 8.5h4.5M5.75 11.25h4.5" />
    </>
  ),
  copy: (
    <>
      <rect x="5.75" y="5.75" width="8.5" height="8.5" rx="2" />
      <path d="M3.25 10.25c-.83 0-1.5-.67-1.5-1.5v-5c0-1.1.9-2 2-2h5c.83 0 1.5.67 1.5 1.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.5V8l2.25 1.5" />
    </>
  ),
  video: (
    <>
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" />
      <path d="M6.75 5.9v4.2L10.25 8l-3.5-2.1Z" />
    </>
  ),
  menus: (
    <>
      <path d="M2.25 2.25h5.5" />
      <rect x="2.25" y="5.25" width="11.5" height="8.5" rx="1.5" />
      <path d="M5 8.25h6M5 10.75h3.5" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.75" />
      <path d="m10.5 10.5 3.25 3.25" />
    </>
  ),
  filter: <path d="M1.75 4.25h12.5M4.25 8h7.5M6.5 11.75h3" />,
  lock: (
    <>
      <rect x="3.25" y="7.25" width="9.5" height="6.5" rx="1.5" />
      <path d="M5.25 7.25V5a2.75 2.75 0 0 1 5.5 0v2.25" />
    </>
  ),
  select: (
    <>
      <path d="M4.75 2.25h-.5c-1.1 0-2 .9-2 2v.5M2.25 7.25v1.5M2.25 11.25v.5c0 1.1.9 2 2 2h.5M7.25 2.25h1.5M11.25 2.25h.5c1.1 0 2 .9 2 2v.5" />
      <path d="m7.75 7.75 6 2.1-2.65 1.25-1.25 2.65-2.1-6Z" />
    </>
  ),
  chevron: <path d="m6 3.5 4.5 4.5L6 12.5" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 7.5v3.25M8 5.1v.01" />
    </>
  ),
  bulb: (
    <>
      <path d="M5.75 11.25c0-1.25-2-2.1-2-4.75a4.25 4.25 0 0 1 8.5 0c0 2.65-2 3.5-2 4.75h-4.5Z" />
      <path d="M6.5 14.25h3" />
    </>
  ),
  star: (
    <path d="m8 1.75 1.9 3.95 4.35.6-3.17 3.02.78 4.31L8 11.55l-3.86 2.08.78-4.31L1.75 6.3l4.35-.6L8 1.75Z" />
  ),
  alert: (
    <>
      <path d="M6.9 2.65 1.6 11.6a1.25 1.25 0 0 0 1.08 1.9h10.64a1.25 1.25 0 0 0 1.08-1.9L9.1 2.65a1.27 1.27 0 0 0-2.2 0Z" />
      <path d="M8 6.25v2.9M8 11.2v.01" />
    </>
  ),
  check: <path d="m3 8.5 3.25 3.25L13 4.75" />,
  link: (
    <>
      <path d="M6.75 9.25a2.75 2.75 0 0 0 3.89 0l2.3-2.3a2.75 2.75 0 0 0-3.89-3.89l-.8.8" />
      <path d="M9.25 6.75a2.75 2.75 0 0 0-3.89 0l-2.3 2.3a2.75 2.75 0 0 0 3.89 3.89l.8-.8" />
    </>
  ),
  sun: (
    <>
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.5v1M8 13.5v1M1.5 8h1M13.5 8h1M3.4 3.4l.7.7M11.9 11.9l.7.7M3.4 12.6l.7-.7M11.9 4.1l.7-.7" />
    </>
  ),
  moon: <path d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1Z" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof icons

export const Icon = ({
  name,
  className = '',
}: {
  name: IconName
  className?: string
}) => (
  <svg
    className={`icon ${className}`}
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {icons[name]}
  </svg>
)

/** The site's mark: a red and a blue circle, and the colour they make where they meet. */
export const Mark = () => (
  <svg viewBox="30 30 175 175" width="20" height="20" aria-hidden="true">
    <circle cx="90" cy="90" r="60" className="fill-red" />
    <circle cx="145" cy="145" r="60" className="fill-blue" />
    <path
      d="M149.81 85.19A60 60 0 0 1 85.19 149.81 60 60 0 0 1 149.81 85.19Z"
      className="fill-both"
    />
  </svg>
)

/** Bazza Labs' mark: pure black on light, pure white on dark. */
export const LabsMark = () => (
  <svg
    className="fill-black dark:fill-white"
    viewBox="0 0 142 160"
    width="17.75"
    height="20"
    aria-hidden="true"
  >
    <path d="M99.7394 139.456C101.707 138.002 102.867 135.701 102.867 133.255V91.548L137.183 75.8531C139.927 74.598 141.687 71.8577 141.686 68.8403L141.684 36.2835C141.684 33.056 139.673 30.1701 136.646 29.0513L60.0962 0.763534C57.1353 -0.330634 53.8408 -0.048561 51.109 1.53303L25.9333 16.1084C23.102 17.7476 23.4705 21.9461 26.544 23.0671L106.493 52.226L68.7749 66.3577C65.3632 67.636 63.3117 71.1278 63.856 74.7303L70.3826 117.928L35.1894 96.3604L35.7411 56.8634C35.7791 54.1426 34.3801 51.6031 32.06 50.1813L5.96797 34.1912C3.40082 32.618 0.101708 34.4629 0.0980311 37.4738L0.00537687 113.35C0.0020968 116.036 1.39691 118.531 3.68717 119.934L66.206 158.248C68.8847 159.889 72.2915 159.741 74.818 157.874L99.7394 139.456Z" />
  </svg>
)
