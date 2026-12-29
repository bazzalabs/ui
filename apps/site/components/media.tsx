import { asMarkdown } from 'fumadocs-core/server'
import Image from 'next/image'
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
  // In markdown a picture is its description, and one without any goes.
  if (asMarkdown()) return alt && <img src={src.light} alt={alt} />
  return (
    <div className={cn('responsive-image', wrapperClassName)}>
      <div className="relative size-full">
        <ThemedImage src={src} alt={alt} className={className} />
      </div>
    </div>
  )
}
