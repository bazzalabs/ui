import { describe, expect, it, vi } from 'vitest'
import { createMenuTreeResolver } from '../menu-tree/resolver.js'
import { MenuTreeStore } from './MenuTreeStore.js'

// A popup's page registry isn't state: registering, changing or removing a
// page that isn't open copies nothing and wakes none of the tree's readers,
// only the popup's page listeners (`subscribePages`), at once. State holds
// only the open pages' entries, which change (and tell their readers) with
// the stack.

const entry = (surfaceId: string, closeRootOnEsc = false) => ({
  surfaceId,
  closeRootOnEsc,
})

function treeWithListener() {
  const tree = new MenuTreeStore({ resolver: createMenuTreeResolver() })
  const listener = vi.fn()
  tree.subscribe(listener)
  return { tree, listener }
}

const openEntries = (tree: MenuTreeStore) => [
  ...tree.select('subpages', 'popup').pages,
]

describe('a popup’s page registry', () => {
  it('tells only its page listeners of closed pages, at once, and opens any page it has', () => {
    const { tree, listener } = treeWithListener()
    const pages = vi.fn()
    tree.subscribePages('popup', pages)
    const removals = Array.from({ length: 50 }, (_, at) =>
      tree.registerPage('popup', `p${at}`, entry(`s${at}`, at === 7)),
    )
    tree.registerPage('other', 'x', entry('x'))
    expect(listener).not.toHaveBeenCalled()
    expect(pages).toHaveBeenCalledTimes(50)
    expect(tree.pagesVersion('popup')).toBe(50)
    expect(tree.pagesVersion('other')).toBe(1)
    expect(tree.pageEntry('popup', 'p42')).toEqual(entry('s42'))
    expect(openEntries(tree)).toEqual([])

    expect(tree.openPage('popup', 'p7')).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(openEntries(tree)).toEqual([['p7', entry('s7', true)]])
    const page = { tree, popupId: 'popup', pageId: 'p7', surfaceId: 's7' }
    expect(tree.select('pageActive', page)).toBe(true)
    expect(tree.select('pageClosesRoot', page)).toBe(true)
    expect(tree.select('pageParentSurfaceId', page)).toBe('popup')

    // A closed page goes telling its listeners, and can't be opened after.
    removals[3]!()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(pages).toHaveBeenCalledTimes(51)
    expect(tree.pageEntry('popup', 'p3')).toBeNull()
    expect(tree.openPage('popup', 'p3')).toBe(false)

    // Its entry leaves state with the page.
    tree.goBack('popup')
    expect(openEntries(tree)).toEqual([])
    expect(tree.select('pageClosesRoot', page)).toBe(false)
  })

  it('promotes a closed page’s next registrant, telling its listeners, and opens it as its page', () => {
    const { tree, listener } = treeWithListener()
    const pages = vi.fn()
    tree.subscribePages('popup', pages)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const first = tree.registerPage('popup', 'a', entry('first'))
    tree.registerPage('popup', 'a', entry('second', true))
    // A duplicate's own registration changes nothing.
    expect(pages).toHaveBeenCalledTimes(1)
    first()
    expect(pages).toHaveBeenCalledTimes(2)
    expect(listener).not.toHaveBeenCalled()
    expect(tree.pageEntry('popup', 'a')).toEqual(entry('second', true))

    tree.openPage('popup', 'a')
    expect(openEntries(tree)).toEqual([['a', entry('second', true)]])
    const page = { tree, popupId: 'popup', pageId: 'a', surfaceId: 'second' }
    expect(tree.select('pageActive', page)).toBe(true)
  })

  it('tells its readers when an open page changes: its next registrant, or its leaving the stack', () => {
    const { tree, listener } = treeWithListener()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const first = tree.registerPage('popup', 'a', entry('first'))
    const second = tree.registerPage('popup', 'a', entry('second', true))
    tree.registerPage('popup', 'b', entry('b'))
    tree.openPage('popup', 'a')
    tree.openPage('popup', 'b')
    listener.mockClear()
    const pageB = { tree, popupId: 'popup', pageId: 'b', surfaceId: 'b' }
    expect(tree.select('pageParentSurfaceId', pageB)).toBe('first')

    first()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(tree.select('pageParentSurfaceId', pageB)).toBe('second')
    expect(tree.select('subpages', 'popup').stack).toEqual(['a', 'b'])

    second()
    expect(listener).toHaveBeenCalledTimes(2)
    expect(tree.select('subpages', 'popup').stack).toEqual(['b'])
    expect(openEntries(tree)).toEqual([['b', entry('b')]])
    expect(tree.select('pageParentSurfaceId', pageB)).toBe('popup')
  })

  it('starts again for a popup that forgot its subpages', () => {
    const { tree } = treeWithListener()
    const pages = vi.fn()
    const stop = tree.subscribePages('popup', pages)
    const before = tree.registerPage('popup', 'a', entry('a'))
    tree.dropSubpages('popup')
    expect(tree.pagesVersion('popup')).toBe(0)
    before()
    expect(tree.pageEntry('popup', 'a')).toBeNull()
    expect(pages).toHaveBeenCalledTimes(1)
    stop()
    tree.registerPage('popup', 'c', entry('c'))
    expect(pages).toHaveBeenCalledTimes(1)

    tree.registerPage('popup', 'b', entry('b'))
    expect(tree.pageEntry('popup', 'a')).toBeNull()
    expect(tree.pageEntry('popup', 'b')).toEqual(entry('b'))
  })
})
