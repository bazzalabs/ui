import { asMarkdown } from 'fumadocs-core/server'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Sources {
  readonly light: string
  readonly dark: string
}

/** A picture with a version for each theme. It fills the box it's in. */
const ThemedImage = ({
  src,
  alt = '',
  className,
}: {
  src: Sources
  alt?: string
  className?: string
}) =>
  (['light', 'dark'] as const).map((theme) => (
    <Image
      key={theme}
      src={src[theme]}
      alt={alt}
      fill
      sizes="(min-width: 45rem) 41rem, 100vw"
      className={cn(
        'object-contain',
        theme === 'light' ? 'dark:hidden' : 'hidden dark:block',
        className,
      )}
    />
  ))

/** In markdown a picture is its description, and one without any goes. */
const inWords = (src: Sources, alt?: string, caption?: string) => (
  <>
    {alt && <img src={src.light} alt={alt} />}
    {caption && <p>{caption}</p>}
  </>
)

interface MediaProps {
  readonly src: Sources
  readonly alt?: string
  readonly caption?: string
  /** The space between the picture and its frame. */
  readonly inset?: string
  readonly wrapperClassName?: string
}

/** A picture in a frame, with a caption under it. */
export function Media({
  src,
  alt,
  caption,
  inset,
  wrapperClassName,
}: MediaProps) {
  if (asMarkdown()) return inWords(src, alt, caption)
  return (
    <figure className="media">
      <div className={cn('media-frame', wrapperClassName)}>
        <div className="absolute" style={{ inset }}>
          <ThemedImage src={src} alt={alt} />
        </div>
      </div>
      {caption && <figcaption className="caption">{caption}</figcaption>}
    </figure>
  )
}

interface ResponsiveImageProps {
  readonly lightSrc: string
  readonly darkSrc: string
  readonly alt?: string
  readonly className?: string
  readonly wrapperClassName?: string
}

/** A picture as wide as the text. */
export function ResponsiveImage({
  lightSrc,
  darkSrc,
  alt,
  className,
  wrapperClassName,
}: ResponsiveImageProps) {
  const src = { light: lightSrc, dark: darkSrc }
  if (asMarkdown()) return inWords(src, alt)
  return (
    <div className={cn('responsive-image', wrapperClassName)}>
      <div className="relative size-full">
        <ThemedImage src={src} alt={alt} className={className} />
      </div>
    </div>
  )
}

/** A live component in a frame, without code. */
export function ComponentFrame({ children }: { children: ReactNode }) {
  if (asMarkdown()) return null
  return <div className="preview component-frame">{children}</div>
}

/** The components we have, each a link to its page. */
export function ComponentsList() {
  const url = '/docs/filters/introduction'
  const title = 'Data table filter'
  const text =
    'Powerful filtering library with modern components, for your next data table.'
  if (asMarkdown())
    return (
      <ul>
        <li>
          <a href={url}>{title}</a>: {text}
        </li>
      </ul>
    )
  return (
    <ul className="cards">
      <li>
        <Link className="card" href={url}>
          <span className="card-picture">
            <ThemedImage
              src={{
                light: '/changelog/2025-05-05/grouped-options-light.png',
                dark: '/changelog/2025-05-05/grouped-options-dark.png',
              }}
            />
          </span>
          <strong className="md-strong">{title}</strong>
          {text}
        </Link>
      </li>
    </ul>
  )
}

export function PageUnderConstruction() {
  asMarkdown()
  return (
    <div className="under-construction">
      <p className="md-p">
        <strong className="md-strong">This page is under construction.</strong>
      </p>
      <p className="md-p">Please check back again later.</p>
    </div>
  )
}
