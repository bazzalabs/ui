import { APP_SIZE, type AppState, AppWindow } from '../../demo-app/app-window'
import { defineScene, PRESS } from '../../scene/types'
import { REST } from '../cut-scene'
import type { TakeApart } from '../types'
import { MENU, SUBMENU } from './selectors'

const scene = defineScene<AppState>({
  label:
    'A chat app. Searching the filter menu finds a model in one of its submenus, a select in the settings sets the size of code, and a chat is mentioned in a reply.',
  initial: { reply: 'Try the one in ' },
  beats: [
    [1100, { pointer: null }],
    [600, { pointer: 'filter-button' }],
    PRESS,
    [800, { menuOpen: true }],
    [200, { pointer: null, query: 'c', highlight: 'claude' }],
    [900, { query: 'cl' }],
    [560, { pointer: 'option-claude@0.08' }],
    PRESS,
    [900, { models: ['claude'] }],
    [900, { pointer: 'settings', menuOpen: false, query: undefined }],
    PRESS,
    [500, { settings: true, pointer: null }],
    [800, { scrolled: true }],
    [600, { pointer: 'code-size' }],
    PRESS,
    [600, { sizesOpen: true, sizeHighlight: 12 }],
    [260, { pointer: 'size-13', sizeHighlight: 13 }],
    [260, { pointer: 'size-14', sizeHighlight: 14 }],
    [260, { pointer: 'size-15', sizeHighlight: 15 }],
    [700, { pointer: 'size-16', sizeHighlight: 16 }],
    PRESS,
    [1000, { codeSize: 16, sizesOpen: false }],
    [900, { pointer: 'settings-back' }],
    PRESS,
    [350, { settings: false }],
    [560, { pointer: 'filter-button', highlight: undefined }],
    PRESS,
    [450, { menuOpen: true }],
    [
      560,
      {
        pointer: 'field-subagents',
        highlight: 'subagents',
        submenu: 'subagents',
      },
    ],
    [400, { pointer: 'option-failed@0.09', highlight: 'failed' }],
    PRESS,
    [900, { failed: 'includes' }],
    [520, { pointer: null, mention: '@', mentionHighlight: 'record' }],
    [150, { mention: '@m' }],
    [150, { mention: '@me' }],
    [1900, { mention: '@men', mentionHighlight: 'search' }],
  ],
  lens: { size: APP_SIZE, frame: [1250, 700], minScale: 0.42, lift: 34 },
  camera: ({ mention, menuOpen, settings, codeSize, pointer }) => {
    // On the way to the settings' button, at the bottom of the rail.
    if (pointer === 'settings') {
      return {
        target: [230, 610],
        at: [55, 46],
        rotate: [40, 0, -22],
        scale: 1.2,
        focus: [52, 46, 470, 290],
      }
    }
    if (settings && pointer !== 'settings-back') {
      return {
        target: [900, 420],
        at: [62, 43],
        atSmall: [51, 43],
        rotate: [34, 0, 13],
        scale: 1.24,
        focus: [62, 38, 600, 320],
      }
    }
    if (mention) {
      return {
        target: [690, 420],
        at: [55, 47],
        rotate: [40, 0, -25],
        scale: 1.02,
        focus: [55, 46, 620, 330],
      }
    }
    if (menuOpen || codeSize) {
      return {
        target: [520, 290],
        at: [55, 46],
        rotate: [38, 0, -23],
        scale: 1.36,
        focus: [55, 46, 470, 270],
      }
    }
    return {
      target: [850, 430],
      at: [56, 46],
      rotate: [42, 0, -24],
      scale: 1.12,
      focus: [56, 46, 540, 300],
    }
  },
  view: (state) => <AppWindow state={state} />,
})

/** A whole app, and the menus and filters in it. */
export const hero: TakeApart = {
  scene,
  plan: {
    rotate: [54, -34],
    maxScale: 1.2,
    cuts: [
      {
        id: 'app',
        find: REST,
        height: 0,
        on: null,
        radius: 14,
        yours: true,
        solid: true,
      },
      {
        id: 'chips',
        find: '.sidebar-chips',
        height: 130,
        on: 'app',
        radius: 10,
        outline: true,
        grow: 3,
      },
      {
        id: 'mentions',
        find: `[data-target="composer"] ${MENU}`,
        height: 340,
        on: 'app',
        radius: 14,
        solid: true,
      },
      {
        id: 'menu',
        find: MENU,
        nth: 0,
        height: 250,
        on: 'app',
        radius: 14,
        solid: true,
      },
      {
        id: 'submenu',
        find: SUBMENU,
        height: 370,
        on: 'menu',
        radius: 14,
        solid: true,
      },
    ],
    callouts: [
      {
        name: 'Filter',
        on: 'chips',
        side: 'left',
        does: 'Reads like a sentence, and changes where it stands.',
      },
      {
        name: 'DropdownMenu',
        on: 'menu',
        side: 'left',
        does: 'Searches itself and every menu inside it.',
      },
      {
        name: 'DropdownMenu.Submenu',
        on: 'submenu',
        side: 'right',
        does: 'The same parts again, one level in.',
      },
      {
        name: 'SuggestionMenu',
        on: 'mentions',
        side: 'right',
        does: 'Opens at the caret, in a field you already have.',
      },
      {
        name: 'Your app',
        on: 'app',
        side: 'right',
        yours: true,
        does: 'Everything drawn with dashes is yours.',
      },
    ],
  },
}
