import Link from 'next/link'
import type { Menu } from '@/components/menu-icons'
import { cn } from '@/lib/utils'
import { loadApiSamples } from './api-samples/load'
import { Command } from './command'
import { DeepAsyncCard } from './deep-async-card'
import { FeatureCard } from './feature-card'
import { FilterBarCard } from './filter-bar-card'
import { Footer } from './footer'
import { GetStarted } from './get-started'
import { Hero } from './hero'
import { docs, installCommand } from './links'
import { MenusRow } from './menus-row'
import { Pausable } from './scene/playback'
import { SectionHeading } from './section-heading'
import { SiteHeader } from './site-header'
import { TwoApis } from './two-apis'
import { features, getStarted, openings } from './words'
import './landing.css'

const sections = [
  { id: 'menus', name: 'Menus' },
  { id: 'search', name: 'Search' },
  { id: 'rows', name: 'Rows' },
  { id: 'filters', name: 'Filters' },
]

const container = 'mx-auto max-w-[1600px] px-3 sm:px-8'
const section = 'scroll-mt-8 pt-24 lg:pt-36'
const cards = 'grid gap-1.5 [&>*]:min-w-0'
const cardHeight = 'sm:h-[400px] xl:h-[440px]'
const actionMenus: Menu[] = ['dropdown-menu', 'context-menu', 'command-menu']

const wrapOnPhones =
  'max-sm:[&_code]:!whitespace-pre-wrap max-sm:[&_pre]:!whitespace-pre-wrap max-sm:[&_pre]:[overflow-wrap:anywhere]'

export async function LandingPage({ className }: { className?: string }) {
  return (
    <Pausable className={cn('landing', className)}>
      <SiteHeader sections={sections} endId="start" darkBandId="filters" />
      <main>
        <div className="p-1.5">
          <Hero sections={sections} />
        </div>
        <MenusRow className={container} />

        <section
          id="search"
          aria-label="Search"
          className={cn(container, section)}
        >
          <SectionHeading sub name="Search" text={openings.search} />
          <div className={cn(cards, 'menu-pictures')}>
            <div className={cn(cards, 'lg:grid-cols-[1.35fr_1fr]')}>
              <FeatureCard
                id="focus"
                scene="focusManagement"
                height={cardHeight}
                {...features.focusManagement}
                worksIn={['dropdown-menu', 'context-menu']}
              />
              <FeatureCard
                id="buttons"
                scene="focusZones"
                height={cardHeight}
                {...features.focusZones}
                worksIn={actionMenus}
              />
            </div>
            <div className={cn(cards, 'md:grid-cols-2')}>
              <FeatureCard
                id="hidden"
                scene="hiddenInput"
                height={cardHeight}
                {...features.hiddenInput}
                worksIn={['dropdown-menu', 'context-menu', 'select']}
              />
              <FeatureCard
                id="ranking"
                scene="fuzzySearch"
                height={cardHeight}
                {...features.fuzzySearch}
                worksIn="every"
              />
            </div>
            <div className={cn(cards, 'lg:grid-cols-[1.35fr_1fr]')}>
              <FeatureCard
                id="deep-search"
                scene="deepSearch"
                height={cardHeight}
                {...features.deepSearch}
                worksIn={actionMenus}
              />
              <FeatureCard
                id="async"
                scene="asyncNodes"
                height={cardHeight}
                {...features.asyncNodes}
                worksIn={actionMenus}
              />
            </div>
            <DeepAsyncCard />
          </div>
        </section>

        <section id="rows" aria-label="Rows" className={cn(container, section)}>
          <SectionHeading sub name="Rows" text={openings.rows} />
          <div className={cn(cards, 'menu-pictures')}>
            <div className={cn(cards, 'lg:grid-cols-[1fr_1.35fr]')}>
              <FeatureCard
                id="pages"
                scene="subpages"
                height={cardHeight}
                {...features.subpages}
                worksIn={actionMenus}
              />
              <FeatureCard
                id="drag"
                scene="dragSelection"
                height={cardHeight}
                {...features.dragSelection}
                worksIn={actionMenus}
              />
            </div>
            <div className={cn(cards, 'md:grid-cols-2')}>
              <FeatureCard
                id="tree"
                scene="treeItems"
                height={cardHeight}
                {...features.treeItems}
                worksIn={['dropdown-menu', 'context-menu', 'suggestion-menu']}
              />
              <FeatureCard
                id="shortcuts"
                scene="shortcuts"
                height={cardHeight}
                {...features.shortcuts}
                worksIn={actionMenus}
              />
            </div>
            <TwoApis samples={await loadApiSamples()} />
          </div>
        </section>

        <section
          id="filters"
          aria-label="Filters"
          className="band dark mt-28 scroll-mt-10 bg-page py-24 text-body lg:mt-44 lg:py-36"
        >
          <div className={container}>
            <SectionHeading name="Filters" text={openings.filters}>
              <div className="grid gap-3 lg:w-[470px]">
                <Command
                  code={installCommand('filters')}
                  className="[&_.code]:!text-[12.5px] lg:max-xl:[&_.code]:!text-[11.5px] [&_code]:!whitespace-pre-wrap [&_pre]:!whitespace-pre-wrap [&_pre]:[overflow-wrap:anywhere]"
                />
                <Link
                  href={docs.filters}
                  className="group/docs inline-flex items-center gap-1.5 text-[14px] font-medium text-ink"
                >
                  <span className="underline decoration-line decoration-1 underline-offset-4 group-hover/docs:decoration-current">
                    Filters docs
                  </span>
                </Link>
              </div>
            </SectionHeading>
            <div className={cards}>
              <FilterBarCard />
              <div className={cn(cards, 'md:grid-cols-2')}>
                <FeatureCard
                  scene="operators"
                  height="sm:h-[380px]"
                  {...features.operators}
                />
                <FeatureCard
                  scene="columnTypes"
                  height="sm:h-[380px]"
                  {...features.columnTypes}
                />
                <FeatureCard
                  scene="filtersAsData"
                  height="sm:h-[400px]"
                  {...features.filtersAsData}
                />
                <FeatureCard
                  scene="locales"
                  height="sm:h-[400px]"
                  {...features.locales}
                />
              </div>
            </div>
          </div>
        </section>

        <div id="start" className={cn(container, 'pb-16 pt-24 lg:pt-36')}>
          <GetStarted>
            <Command
              label={getStarted.styled}
              code={installCommand('dropdown-menu')}
              className={wrapOnPhones}
            />
            <Command
              label={getStarted.unstyled}
              code="npm install @bazza-ui/react @bazza-ui/filters"
              className={wrapOnPhones}
            />
          </GetStarted>
          <Footer />
        </div>
      </main>
    </Pausable>
  )
}
