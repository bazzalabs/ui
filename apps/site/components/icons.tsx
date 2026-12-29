import type { ReactNode } from 'react'

/** Drawn on a 16px box with one 1.5px round stroke and no fill. */
const icons = {
  book: (
    <>
      <path d="M8 4.25C6.9 3.2 5.2 2.75 2.75 2.75v9c2.45 0 4.15.45 5.25 1.5 1.1-1.05 2.8-1.5 5.25-1.5v-9C10.8 2.75 9.1 3.2 8 4.25Z" />
      <path d="M8 4.25v9" />
    </>
  ),
  steps: (
    <>
      <path d="m1.75 4 1.25 1.25 2.25-2.5" />
      <path d="m1.75 11 1.25 1.25 2.25-2.5" />
      <path d="M8.25 4.25h6M8.25 11.25h6" />
    </>
  ),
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
