import Link from 'next/link'
import { Brand } from '@/components/brand'
import { docs, GITHUB } from './links'

export const Footer = () => (
  <footer className="flex flex-wrap items-center justify-between gap-4 px-6 pt-8 text-sm/6 text-quiet">
    <Brand />
    <span className="flex gap-5">
      <Link className="hover:text-ink" href={docs.start}>
        Docs
      </Link>
      <a className="hover:text-ink" href={GITHUB}>
        GitHub
      </a>
    </span>
  </footer>
)
