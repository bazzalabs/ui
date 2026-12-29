import { FilterChip } from '../demo-app/filters'
import { ModelMarks } from '../demo-app/marks'
import { Icon } from '../icons'
import { type BaseState, type Beat, defineScene } from '../scene/types'

/** One filter, as the library's own translations write it. */
const translations = {
  en: { name: 'Model', operator: 'is any of', value: 'Claude, GPT' },
  fr: { name: 'Modèle', operator: 'est l’un de', value: 'Claude, GPT' },
  de: { name: 'Modell', operator: 'ist einer von', value: 'Claude, GPT' },
  nl: { name: 'Model', operator: 'is een van', value: 'Claude, GPT' },
  'zh-CN': { name: '模型', operator: '任意一个', value: 'Claude、GPT' },
  'zh-TW': { name: '模型', operator: '是任意一個', value: 'Claude、GPT' },
}
type Locale = keyof typeof translations
type State = BaseState & { locale: Locale }

export const locales = defineScene<State>({
  label: 'The same filter in six languages.',
  initial: { locale: 'en' },
  beats: (Object.keys(translations) as Locale[]).map(
    (locale): Beat<State> => [1700, { locale }],
  ),
  restAt: 2,
  lens: { size: [420, 120], frame: [520, 210], perspective: 1100 },
  camera: () => ({
    target: [170, 14],
    at: [50, 48],
    rotate: [6, -28, 2],
    scale: 1.42,
    focus: [54, 48, 260, 120],
  }),
  view: ({ locale }) => {
    const { name, operator, value } = translations[locale]
    return (
      <span className="lone-chips absolute left-0 top-0 flex w-[340px] justify-center">
        <FilterChip
          key={locale}
          icon={<Icon name="model" />}
          name={name}
          operator={operator}
          value={
            <>
              <ModelMarks models={['claude', 'gpt']} />
              {value}
            </>
          }
        />
      </span>
    )
  },
})
