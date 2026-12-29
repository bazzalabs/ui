import type { Metadata } from 'next'

/** What a link to a page shows elsewhere. Without a picture of its own, the page gets one with its words on it. */
export function shared(
  title: string,
  description: string | undefined,
  image = `/og?${new URLSearchParams({ title, ...(description && { description }) })}`,
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: { title, description, images: [image] },
    twitter: {
      title,
      description,
      images: [image],
      card: 'summary_large_image',
      creator: '@kianbazza',
    },
  }
}
