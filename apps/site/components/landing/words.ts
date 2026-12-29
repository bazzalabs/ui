/* Every word on the landing page, in one place.
   How it's written, from Rex, shadcn/ui, UI SDK and Base UI:
   1. A feature's name comes first, as the docs and code say it. The title beside it says what you get to do, without repeating the name.
   2. The text starts with something you do, then says what happens.
   3. Name real things: Maya, “is any of”, TanStack Query.
   4. Say it to one person, the way you'd say it across a desk. Short sentences, no sales words.
   5. One line with some character per section, on its opening. Everything under it is plain. */
import type { Menu } from '@/components/menu-icons'

export const hero = {
  title: 'Opinionated tools for building interfaces.',
  text: 'Menus and filters for React apps that have outgrown the basic ones. Bring your own styles, or copy in ours.',
}
export const openings = {
  menus: 'Learn one, and you know all six.',
  search: 'Any menu can hold five actions. With fifty, you type.',
  rows: 'They can do more than run an action.',
  filters:
    'For when there’s more in the table than anyone will scroll through.',
}
export const menuTexts: Record<Menu, string> = {
  'dropdown-menu': 'Choose an action or a setting from a button.',
  'command-menu': 'Type a few letters and run anything in your app.',
  'suggestion-menu': 'Type : or @ mid-sentence and pick from a list.',
  select: 'Choose one value from a list, or several.',
  'context-menu': 'Right-click something to see its actions.',
  combobox: 'Start typing a value, then pick it.',
}
export const features = {
  focusManagement: {
    name: 'Focus management',
    title: 'The cursor goes where you go.',
    text: 'Press → to open a submenu, and its search field is ready to type in. Move the mouse back to the first menu, and the cursor is back there too. Moving between rows never takes it out of the field.',
  },
  focusZones: {
    name: 'Focus zones',
    title: 'Add buttons without losing your place.',
    text: 'Tab goes to Clear, then Apply, then back to the search field. Your row stays highlighted, so the arrow keys carry on from there.',
  },
  hiddenInput: {
    name: 'Hidden input',
    title: 'Keep search out of the way.',
    text: 'A short menu doesn’t need a search field on show. Start typing and it appears, with your first letter already in it.',
  },
  fuzzySearch: {
    name: 'Fuzzy search',
    title: 'It works out of the box.',
    text: 'Add an input, and our own matching ranks rows as someone types. Want to match them your own way? Pass your own filter function.',
  },
  deepSearch: {
    name: 'Deep search',
    title: 'Search every submenu at once.',
    text: 'Type “ma” and get Maya, Marco, Marketing and Mobile app, without opening a single submenu. Each result says which one it came from.',
  },
  asyncNodes: {
    name: 'Async nodes',
    title: 'Load rows when someone needs them.',
    text: 'Fetch a submenu’s rows when it opens, or get a head start when the menu above it does. Use TanStack Query, SWR or your own fetch.',
  },
  deepAsync: {
    name: 'Deep search + async nodes',
    title: 'Find rows that haven’t loaded yet.',
    text: 'Start typing, and submenus nobody has opened fetch their rows and join the search. The rows you’re looking at stay put as more arrive. Or hold them back and show them all together.',
  },
  subpages: {
    name: 'Subpages',
    title: 'Skip the modal.',
    text: 'Can’t find the label you want? Create it on a page inside the same menu. Backspace takes you back.',
  },
  dragSelection: {
    name: 'Drag selection',
    title: 'Tick a whole list in one go.',
    text: 'Press a checkbox and keep going. Every row you cross is ticked, and the list scrolls when you reach the edge. On a keyboard, hold Shift and use the arrow keys.',
  },
  treeItems: {
    name: 'Tree items',
    title: 'Show rows inside rows.',
    text: 'Browse teams, folders or nested labels as a tree. Search it, and every match shows its path.',
  },
  shortcuts: {
    name: 'Shortcuts',
    title: 'Press D to duplicate.',
    text: 'Give a row a letter, and that key runs it while the menu is open.',
  },
  operators: {
    name: 'Operators',
    title: 'The grammar fixes itself.',
    text: 'Pick a second model and “is” becomes “is any of”. Flip it to “is none of”, and your picks stay.',
  },
  columnTypes: {
    name: 'Column types',
    title: 'Every column gets the right choices.',
    text: 'A date gets “is after”. A number gets “is between”. Text, yes or no, and lists of options each get their own.',
  },
  filtersAsData: {
    name: 'Filters as data',
    title: 'Save one anywhere.',
    text: 'Each one is a plain object. Put it in the URL, keep it in your database or send it to your API.',
  },
  locales: {
    name: 'Locales',
    title: 'Filter in six languages.',
    text: '“Is any of” comes translated. If yours isn’t there, add it.',
  },
  filterBar: {
    name: 'Filter bar',
    title: 'It reads like a sentence.',
    text: '“Model is any of Claude, GPT.” Click the middle to make it “is none of”, or the end to pick other models. Use it on a table, chart or list.',
  },
}
export const twoApis = {
  name: 'Two APIs',
  title: 'Write it as components, or as data.',
  components: {
    title: 'Components',
    text: 'Each row is a component, like the rest of your app. Start with this one.',
  },
  data: {
    title: 'Data',
    text: 'Each row is an object that says how to draw itself. You get the same menu, and search can find “In review” before anyone opens Status.',
  },
}
export const getStarted = {
  title: 'Make it yours.',
  text: 'Copy our styled components into your project and change anything you like. Or install the unstyled ones and bring your own CSS. Both are free and MIT licensed.',
  styled: 'Styled, with Tailwind',
  unstyled: 'Unstyled',
}
