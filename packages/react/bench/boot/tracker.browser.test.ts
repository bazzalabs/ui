import { installTracker } from './harness.js'

installTracker()

/** Runs `act` as an armed step and returns the DOM changes it counted. */
async function changesOf(act: () => void) {
  window.__track.arm('now')
  act()
  const { mutations } = await window.__track.settle(20)
  await window.__track.quiet(0, 0)
  return mutations
}

let list: HTMLUListElement

beforeEach(() => {
  list = document.createElement('ul')
  list.innerHTML = '<li id="a">a</li><li id="b">b</li>'
  document.body.append(list)
})

afterEach(() => {
  list.remove()
})

describe("the boot bench's change tracker", () => {
  it("doesn't count a node added and taken away in one batch", async () => {
    expect(
      await changesOf(() => {
        // A hidden copy of a field, laid out to measure its caret, then dropped.
        const mirror = document.createElement('div')
        mirror.style.visibility = 'hidden'
        mirror.textContent = 'measured'
        document.body.append(mirror)
        mirror.getBoundingClientRect()
        mirror.remove()
      }),
    ).toBe(0)
  })

  it('counts a node that was on the page, moved and then taken away', async () => {
    expect(
      await changesOf(() => {
        const a = document.getElementById('a') as HTMLElement
        list.append(a)
        a.remove()
      }),
    ).toBeGreaterThan(0)
  })

  it('counts a node added, taken away and added again', async () => {
    expect(
      await changesOf(() => {
        const row = document.createElement('li')
        list.append(row)
        row.remove()
        list.append(row)
      }),
    ).toBeGreaterThan(0)
  })
})
