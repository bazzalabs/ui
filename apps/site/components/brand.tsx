import Link from 'next/link'
import { LabsMark, Mark } from './icons'

/** Bazza Labs, then this project: the way home from every page. */
export const Brand = ({ onClick }: { onClick?: () => void }) => (
  <Link className="brand" href="/" aria-label="bazza/ui home" onClick={onClick}>
    <LabsMark />
    <svg
      className="brand-slash"
      viewBox="0 0 10 20"
      width="10"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M8.5 1.5 1.5 18.5" />
    </svg>
    <span className="brand-project">
      <Mark />
      bazza/ui
    </span>
  </Link>
)
