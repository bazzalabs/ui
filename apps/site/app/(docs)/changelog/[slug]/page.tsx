import { format } from 'date-fns'
import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { ResponsiveImage } from '@/components/media'
import { prose } from '@/components/prose'
import { Toc } from '@/components/toc'
import { Topbar } from '@/components/topbar'
import { shared } from '@/lib/metadata'
import { changelogEntries } from '@/lib/source'
import author from '@/public/bazza.png'

type Props = PageProps<'/changelog/[slug]'>

export const dynamicParams = false

export const generateStaticParams = () =>
  changelogEntries.map(({ slug }) => ({ slug }))

const findEntry = async (params: Props['params']) => {
  const { slug } = await params
  return changelogEntries.find((entry) => entry.slug === slug)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = await findEntry(params)
  if (!entry) notFound()
  const { title, ogImageUrl } = entry.content
  return {
    title,
    ...shared(`${title} — Changelog`, undefined, ogImageUrl),
    alternates: { canonical: entry.url },
  }
}

/** The day itself, wherever the site is built: frontmatter dates are midnight in UTC. */
const inWords = (date: Date) =>
  format(
    new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    'iiii, MMMM do, yyyy',
  )

export default async function ChangelogPage({ params }: Props) {
  const entry = await findEntry(params)
  if (!entry) notFound()
  const { title, publishedAt } = entry.content
  const { body: Body, toc } = await entry.content.load()
  return (
    <>
      <Topbar
        parent={{ title: 'Changelog', url: '/changelog/latest' }}
        title={title}
      />
      <div className="page-columns">
        <article>
          <p className="entry-date">{inWords(publishedAt)}</p>
          <h1 className="page-title">{title}</h1>
          <a className="entry-author md-link" href="https://x.com/kianbazza">
            <Image src={author} alt="" width={24} height={24} />
            Kian Bazza
          </a>
          <Body components={{ ...prose, ResponsiveImage }} />
        </article>
        {toc.length > 0 && <Toc items={toc} />}
      </div>
    </>
  )
}
