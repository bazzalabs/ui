/** How parts sit in each other in code, one to a line. A test keeps it complete. */

/**
 * The menus that share most of their parts. Those a menu doesn't have are left
 * out, and what's in them moves up.
 */
const menu = `
Root
  Trigger
    Icon
  Portal
    Backdrop
    Positioner
      Popup
        Arrow
        Surface
          Header
          Input
          List
            Item
              Shortcut
            LinkItem
            Group
              GroupLabel
            CheckboxGroup
              CheckboxItem
                CheckboxItemIndicator
            RadioGroup
              RadioItem
                RadioItemIndicator
            Submenu
              SubmenuTrigger
                SubmenuTriggerIndicator
            SubpageTrigger
            Tree
              TreeItem
                TreeConnector
            Separator
            Loading
            Empty
            GroupValue
            CheckboxGroupValue
            RadioGroupValue
            CommandMenuRadioGroupValue
          FocusZone
          Footer
        ScrollUpArrow
        ScrollDownArrow
        Subpage
          SubpageBack
          SubpageBackItem`

/** What's in the popup of Select and of Combobox. */
const choices = `
  Portal
    Backdrop
    Positioner
      Popup
        Arrow
        Surface
          SearchInput
          List
            Item
              ItemLabel
              ItemIndicator
            Group
              GroupLabel
            Separator
            Empty
        ScrollUpArrow
        ScrollDownArrow`

const anatomies: Readonly<Record<string, string>> = {
  'dropdown-menu': menu,
  'context-menu': menu,
  'command-menu': menu,
  'suggestion-menu': menu,
  select: `
Root
  Trigger
    Value
    Icon${choices.replace('SearchInput', 'Input')}`,
  combobox: `
Root
  InputWrapper
    Icon
    Input
    Clear${choices}`,
  kbd: `
Root
  Key`,
  'video-player': `
Root
  Video
    Track
  Poster
  BufferedIndicator
  Overlay
  Captions
  Controls
    PlayButton
    MuteButton
    VolumeSlider
      VolumeSliderControl
        VolumeSliderTrack
          VolumeSliderRange
          VolumeSliderThumb
    TimeDisplay
    SeekSlider
      SeekSliderControl
        SeekSliderTrack
          SeekSliderBuffered
          SeekSliderHover
          SeekSliderProgress
          SeekSliderThumb
          SeekSliderPreviewThumb
      SeekSliderPreviewTooltip
        SeekSliderPreviewTooltipPortal
          SeekSliderPreviewTooltipPositioner
            SeekSliderPreviewTooltipPopup
              Thumbnail
    CaptionsButton
    CaptionsMenu
      CaptionsMenuItem
    PlaybackRateButton
    PlaybackRateMenu
      PlaybackRateMenuItem
    QualityMenu
      QualityMenuItem
    PictureInPictureButton
    FullscreenButton
  Portal`,
  'filters-component': `
Provider
  Root
    Menu
      Trigger
    ListMobileContainer
      List
        Item
          Subject
          Operator
          Value
            OptionEditorContent
            TextEditorContent
            FilterValueDateController
            FilterValueNumberController
          Remove
    Actions`,
}

/** A part, and those that go inside it. */
export interface Branch {
  readonly name: string
  readonly inside: readonly Branch[]
}

/** The tree of a page's parts, without those that `has` doesn't know. */
export function anatomyOf(
  page: string,
  has: (part: string) => boolean,
): readonly Branch[] {
  const top: Branch[] = []
  const open: { depth: number; inside: Branch[] }[] = [
    { depth: -1, inside: top },
  ]
  for (const line of (anatomies[page] ?? '').split('\n')) {
    const name = line.trim()
    if (!has(name)) continue
    const depth = line.search(/\S/)
    while ((open.at(-1)?.depth ?? -1) >= depth) open.pop()
    const inside: Branch[] = []
    open.at(-1)?.inside.push({ name, inside })
    open.push({ depth, inside })
  }
  return top
}

/** The parts of a tree in the order they're in. */
export const flat = (tree: readonly Branch[]): string[] =>
  tree.flatMap(({ name, inside }) => [name, ...flat(inside)])
