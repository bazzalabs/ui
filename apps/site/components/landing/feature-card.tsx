import { MenuIcon } from '@/components/menu-icons'
import { type Menu, menuNames, menus } from '@/lib/menus'
import { cn } from '@/lib/utils'
import { ScenePlayer } from './scene/scene-player'
import type { SceneId } from './scenes'
import { Named } from './section-heading'

export const tile =
  'relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-tile'
/** Leaves room for the site header when a link jumps here. */
export const cardAnchor = 'scroll-mt-20 max-lg:scroll-mt-28'

type CaptionProps = {
  name: string
  title: string
  text: string
  /** The menus that have it. */
  worksIn?: Menu[] | 'every'
}

const WorksIn = ({ menus: on }: { menus: Menu[] | 'every' }) => (
  <ul
    aria-label="Works in"
    className="-ml-0.5 mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-quiet"
  >
    {on === 'every' ? (
      <li className="flex items-center gap-2.5">
        <span className="flex gap-2">
          {menus.map((menu) => (
            <MenuIcon key={menu} menu={menu} size={16} />
          ))}
        </span>
        Every menu
      </li>
    ) : (
      menus
        .filter((menu) => on.includes(menu))
        .map((menu) => (
          <li
            key={menu}
            className="flex items-center gap-1.5 whitespace-nowrap"
          >
            <MenuIcon menu={menu} size={16} />
            {menuNames[menu]}
          </li>
        ))
    )}
  </ul>
)

export const Caption = ({ name, title, text, worksIn }: CaptionProps) => (
  <div className="flex flex-1 flex-col p-6 pt-3 sm:px-7 sm:pb-7">
    <h4 className="text-[17px] font-medium tracking-[-0.015em] text-ink">
      <Named name={name} title={title} />
    </h4>
    <p className="mt-1.5 max-w-[52ch] text-[15px] leading-[1.55] text-quiet">
      {text}
    </p>
    {worksIn && <WorksIn menus={worksIn} />}
  </div>
)

/** One feature: a picture of it that plays, and what it does. */
export const FeatureCard = ({
  id,
  scene,
  height,
  ...caption
}: CaptionProps & { id?: string; scene: SceneId; height: string }) => (
  <div id={id} className={cn(tile, cardAnchor)}>
    <ScenePlayer
      scene={scene}
      className={cn('h-[320px] overflow-hidden', height)}
    />
    <Caption {...caption} />
  </div>
)
