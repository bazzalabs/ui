'use client'

/* The tab behind a popup while a label is made, as in the registry's `linear-subpage-label-creation` example:
   it rises from behind the popup, its dot follows the highlighted color, and its words go Create, Creating, Created. */
import { AnimatePresence, motion } from 'motion/react'
import type { CSSProperties } from 'react'
import { TextMorph } from 'torph/react'
import { Icon } from './icons'
import { ProgressDots } from './progress-dots'
import { useReducedMotion } from './scene/use-media'

export type CreateStep = 'idle' | 'creating' | 'created'
const words = { idle: 'Create', creating: 'Creating', created: 'Created' }

export function CreateTab({
  step,
  name,
  color,
  style,
}: {
  step?: CreateStep | null
  name: string
  color: string
  style: CSSProperties
}) {
  const reduced = useReducedMotion()
  const away = reduced
    ? { opacity: 0 }
    : { y: 50, filter: 'blur(4px)', opacity: 0, scale: 0.95 }
  return (
    <div
      className="absolute"
      style={{ ...style, transform: 'translateZ(22px)', zIndex: 40 }}
    >
      <AnimatePresence>
        {step && (
          <motion.div
            className="absolute -top-8 left-0 right-0 rounded-t-2xl border bg-muted pb-4 text-foreground"
            initial={away}
            animate={{ y: 0, filter: 'blur(0px)', opacity: 1, scale: 1 }}
            exit={away}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div className="flex items-center gap-2 px-4.5 py-2 text-xs">
              <AnimatePresence mode="wait" initial={false}>
                {step === 'idle' ? (
                  <motion.div
                    key="idle"
                    className="[&_svg]:size-4"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  >
                    <Icon name="label" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="progress"
                    initial={{ opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.75 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                  >
                    <ProgressDots done={step === 'created'} />
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="inline-flex items-center gap-1.5">
                <TextMorph className="text-muted-foreground">
                  {words[step]}
                </TextMorph>
                <div className="flex items-center gap-1">
                  <span
                    className="size-2 rounded-full transition-colors duration-150"
                    style={{ background: color }}
                  />
                  <span>{name}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
