'use client'

import { AnimatePresence, motion } from 'motion/react'

/** The keys being pressed, in the corner of a picture. */
export function KeyCaps({ keys }: { keys?: string[] | null }) {
  return (
    <div className="pointer-events-none absolute bottom-4 right-4 z-[80] flex gap-1.5">
      <AnimatePresence>
        {keys?.map((key, i) => (
          <motion.kbd
            // biome-ignore lint/suspicious/noArrayIndexKey: a key can be pressed twice
            key={key + i}
            initial={{ opacity: 0, transform: 'translateY(5px)' }}
            animate={{ opacity: 1, transform: 'translateY(0px)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14, ease: [0.19, 1, 0.22, 1] }}
            className="grid h-9 min-w-9 place-items-center rounded-lg border border-black/10 bg-white px-2.5 font-sans text-sm font-medium text-neutral-800 shadow-[0_1px_0_1px_rgb(0_0_0/.08),0_6px_16px_-6px_rgb(0_0_0/.35)]"
          >
            {key}
          </motion.kbd>
        ))}
      </AnimatePresence>
    </div>
  )
}
