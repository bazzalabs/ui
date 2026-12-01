import { SuggestionMenu } from '@bazza-ui/react/suggestion-menu'

const handle = SuggestionMenu.createHandle()
export const App = () => {
  const ref = SuggestionMenu.useTextTrigger(handle, {
    triggers: [{ char: '@' }],
  })
  return (
    <>
      <textarea ref={ref} />
      <SuggestionMenu.Root handle={handle}>
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  <SuggestionMenu.Item value="ann">Ann</SuggestionMenu.Item>
                </SuggestionMenu.List>
              </SuggestionMenu.Surface>
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </>
  )
}
