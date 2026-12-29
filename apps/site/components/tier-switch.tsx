import Link from 'next/link'
import type { Tier } from '@/lib/page-format'
import type { Page } from '@/lib/source'

const labels = {
  components: 'Component',
  primitives: 'Primitive',
} satisfies Record<Tier, string>

/** Which of a menu's two forms the page is about, and the way to the other. */
export const TierSwitch = ({ name, content, tier: current }: Page) =>
  content.tiers?.[1] && (
    <nav className="tier-switch tabs" aria-label="Component or primitive">
      {content.tiers.map((tier) => (
        <Link
          key={tier}
          className="tab"
          href={`/docs/${tier}/${name}`}
          aria-current={tier === current ? 'page' : undefined}
        >
          {labels[tier]}
        </Link>
      ))}
    </nav>
  )
