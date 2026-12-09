# @bazza-ui/react

## 0.1.0-canary.24

### Patch Changes

- [#740](https://github.com/bazzalabs/ui/pull/740) [`e5e5d68`](https://github.com/bazzalabs/ui/commit/e5e5d68683c15b8e8b4d1d0e8a3bcd44fa58b856) Thanks [@kianbazza](https://github.com/kianbazza)! - Submenu and subpage defs take `getNodes`, which builds a branch's child nodes when they're first needed: when the branch opens, when a deep search walks into it, or when something reads its node's children. Opening a menu whose submenus hold thousands of values each now builds none of them until one opens or a search reaches it. It's called at most once per def object in a menu, so it can build new defs on each call, and every node type works in what it returns, at any depth.

  - It isn't called as the menu opens, except with a custom `getResolvedId` or `idScope="menu"`, which resolve the whole tree then.
  - Subpages and loaders under it register once it's called; an `eager` or `parent-open` loader under it starts then.
  - The branch's own `asyncNodes` still load as their mode says, and their rows join its nodes once it's read.
  - New content keeps what's under a branch that was read registered, calling the new def's `getNodes` once if something under it needs it.
  - With both `nodes` and `getNodes`, `getNodes` wins and development warns.

  `SubmenuDef`'s `getNodes` has the details. `nodes` is unchanged, a getter on it included.

  `isPopupMenuNode` no longer reads a node's `children` to tell a node from a def, so it doesn't resolve a branch it's given.

## 0.1.0-canary.23

### Patch Changes

- [#737](https://github.com/bazzalabs/ui/pull/737) [`704d0c5`](https://github.com/bazzalabs/ui/commit/704d0c5b292d77c194bfd6e82d86dc1151a58ffe) Thanks [@kianbazza](https://github.com/kianbazza)! - Opening a menu with many subpages costs far less: a `Subpage` that hasn't opened yet sets up nothing of its own (its store and the contexts around its content come with its first open, and stay after), and a page that registers, changes or goes while it isn't open no longer copies the popup's page registry or wakes every part that reads the menu's state: only its popup's subpage stack hears of it. Consumer components render, mount, unmount and run their effects at the same times as before, and read the same values in the same commits: a closed `Subpage`'s children still don't render, a page's search is still kept between visits, and a data-first page's `renderContent` still renders with the menu and again, in the same flush, once its pages have registered.

- [#734](https://github.com/bazzalabs/ui/pull/734) [`338308c`](https://github.com/bazzalabs/ui/commit/338308ce531507b24d654ed09621bfd6b1405930) Thanks [@kianbazza](https://github.com/kianbazza)! - Open menus with many rows faster. In a `DropdownMenu`, `ContextMenu`, `CommandMenu`, `Select`, `Combobox` or `SuggestionMenu`, a row's element is tracked without rendering the row again, so a row with a `value` or `id` renders once as the menu opens (a row whose value is its text still renders again once it reads it, as before). Each item holds one store subscription instead of three, and `Select.Item` and `Combobox.Item` no longer register their select handler again on every render.

  A row now makes one generated id instead of two, so rows' generated DOM ids change on the client and the server (`item-_r_b_` becomes `item-_r_a_`), and ids generated after them on the client can shift too. A row's DOM id from its `id` prop is unchanged.

  Fix an item losing what selecting it does after its `disabled`, `keywords`, `shortcut`, `forceOrder`, `forceScore` or group changed: an `Item` with the same `onSelect` (disabled, then enabled again, say) closed the menu on a click or Enter without calling it. And of two rows with the same value and different `onSelect` callbacks, unmounting the earlier row now keeps the later row's callback.

- [#738](https://github.com/bazzalabs/ui/pull/738) [`587d5ff`](https://github.com/bazzalabs/ui/commit/587d5ffddbfe00b2f3cb91a71945335fd8f3d85b) Thanks [@kianbazza](https://github.com/kianbazza)! - Render a menu's trigger once as it mounts. `DropdownMenu.Trigger`, `Select.Trigger`, `CommandMenu.Trigger` and each `SubmenuTrigger` rendered a second time as they mounted, for their element and their popup layer's parts. A trigger now keeps its element in state only while `openOnHover` needs it, and reads the layer's keys as each key comes, so a page of closed menus mounts in one commit.

## 0.1.0-canary.22

### Patch Changes

- [#724](https://github.com/bazzalabs/ui/pull/724) [`de59ea9`](https://github.com/bazzalabs/ui/commit/de59ea96424097b1dfcf435de13a801145a5bf41) Thanks [@kianbazza](https://github.com/kianbazza)! - Escape in a menu portaled into a Base UI popup now closes only the menu, and focus returns to its trigger. A `DropdownMenu`, `ContextMenu`, `Select` or `Combobox` whose `Portal` was given a `container` inside a Base UI portal (the `Dialog`, `Drawer` or `Popover` it's opened from, to keep a scoped theme, say) took itself for a Base UI popover open inside its own popup and left the key alone. The Base UI popup closed on it, with reason `escape-key`, and the menu unmounted with it. A menu portaled anywhere else, the page's body included, wasn't affected. Escape still goes to a consumer's Base UI `Popover` open inside the menu.

- [#731](https://github.com/bazzalabs/ui/pull/731) [`c49a36d`](https://github.com/bazzalabs/ui/commit/c49a36db372f98623e2e9c801c6324d4d363f0c2) Thanks [@kianbazza](https://github.com/kianbazza)! - Searching menus with thousands of rows is faster: `commandScore` (the default `filter`) rules out most rows without formatting them and matches the rest without regular expressions, and a data-first surface searching with the built-in filter keeps each row's prepared text between keys and, while the query only grows, scores only the rows the previous key matched. Every score, and so the order of results, is exactly what it was.

- [#730](https://github.com/bazzalabs/ui/pull/730) [`1540363`](https://github.com/bazzalabs/ui/commit/1540363e2d895bd11ad391255af75e49467a7059) Thanks [@kianbazza](https://github.com/kianbazza)! - Props written inline no longer redo work on every render. An inline `deepSearch={{ … }}` no longer runs the deep search again on each render (it ran twice per keystroke), and an inline `onHighlightChange`, `onValueChange`, `onValuesChange` or `onInputValueChange` no longer renders every row again. The same goes for an inline `debug`, `collisionPadding`, `collisionAvoidance`, `collisionBoundary`, `SubmenuTrigger` `delay` or `GroupValue` `positional` (an equal object is the same value; one changed in place is still seen), for an inline `initialFocus` or `finalFocus` function on a `Popup`, and for an inline `onSelect` (on `Item`, `TreeItem` and the other rows), `onCheckedChange`, `onSelectAsync`, an `Input`'s `onValueChange` or `Combobox.Surface`'s `onSearchChange`. A row of a Select or Combobox with `items` finds its label through a lookup built once per `items` array instead of searching the array; an array changed in place is still read as it is.

  A callback that changes between renders is now always called in its latest version, as `onOpenChange` already was.

  Functions called while rendering (`filter`, `normalizeSearch`, `isItemEqualToValue`, `itemToStringLabel`, `itemToStringValue`) and `getAriaSelectionText` keep their identity: define them outside the component, or memoize them.

- [#728](https://github.com/bazzalabs/ui/pull/728) [`13a7927`](https://github.com/bazzalabs/ui/commit/13a7927f03c65dc63b06aaeadf4a71a8f9d03559) Thanks [@kianbazza](https://github.com/kianbazza)! - Data-first menus get faster with large content: a submenu's or subpage's children are resolved only once something reads them (the branch opens, a deep search reaches it, or a render reads its `nodes`), and content re-supplied in the same order (fresh defs of the same rows) updates the existing nodes without re-resolving the branches no one shows. Opening, searching and toggling items in menus with thousands of rows does a fraction of the work it did. What menus render, their default Resolved IDs and their events don't change. A custom `getResolvedId`, or `idScope: 'menu'`, still resolves the whole menu up front.

  Fixes a custom `getResolvedId` that reads `node.parent.id`: a node added by new content now sees its parent's final Resolved ID. Before, it saw the id its parent had at sibling index 0, so a function that also read the parent's `index` could give the node an id that didn't match its parent's.

- [#726](https://github.com/bazzalabs/ui/pull/726) [`f987078`](https://github.com/bazzalabs/ui/commit/f987078408708df0a59e0767c60940344ab10916) Thanks [@kianbazza](https://github.com/kianbazza)! - Name the groups of virtualized menus built from `GroupValue` rows. Rows that share a `groupId` with no `Group` around them, as a virtualizer's flat heading and item rows are, now have their options described (`aria-describedby`) by the group's `GroupLabel` text, which stays after the heading row scrolls out of view. `GroupValue` takes a new `label` prop: pass the group's name on each of its rows to name the group even while its heading row isn't rendered.

- [#733](https://github.com/bazzalabs/ui/pull/733) [`7c2c738`](https://github.com/bazzalabs/ui/commit/7c2c7381b8a8b2a12b99e747cff89a525d05bda0) Thanks [@kianbazza](https://github.com/kianbazza)! - Searching a data-first menu with thousands of results does less work after matching: results are sorted once instead of twice, the list's rows are collected in one pass, and keeping results in place between searches costs less. In a virtualized data-first list, keyboard order comes straight from the list's rows while no row's part changes its `disabled` (JSX rows next to them are still placed by document position), new virtualized items no longer rebuild the list's rows, and positions are worked out over the rows that render rather than every row. What shows, its order and what render functions receive are unchanged.

  Fixes results with an infinite `forceOrder` or `forceScore` (`Infinity`, `-Infinity`) sorting in an arbitrary order: they now sort as any other value, and rows that tie on an infinite forced order still sort by kind, then score.

## 0.1.0-canary.21

### Patch Changes

- [#721](https://github.com/bazzalabs/ui/pull/721) [`8b5e574`](https://github.com/bazzalabs/ui/commit/8b5e5746e28fbe0395506dee677f1b4670ac634f) Thanks [@kianbazza](https://github.com/kianbazza)! - A menu no longer closes when focus moves back to the element that had it just before the menu opened, as Base UI's popups don't. This could happen while a pointer was held down outside the menu: then focus leaving its popup closes it. `DropdownMenu`, `ContextMenu`, `Select`, a non-modal `CommandMenu` and submenus closed there, modal or not. The close was reported as `focus-out`, or as `outside-press` when the held press was outside the menu and not on an element from `getDismissExemptElements`. Moving focus anywhere else under a held pointer still closes them, as before and as in Base UI.

  - A submenu now stays open when focus moves back to its parent's `List` this way, since that's where focus was as the submenu opened.
  - `Combobox` and `SuggestionMenu` don't change: focus leaving the input still closes them. A modal or `'trap-focus'` `CommandMenu` still never closes on a focus move.

- [#718](https://github.com/bazzalabs/ui/pull/718) [`3f373ed`](https://github.com/bazzalabs/ui/commit/3f373ed388d180af8f07359249afac004c5dc2e2) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `getDismissExemptElements` to `Select.Root`, `Combobox.Root` and `SuggestionMenu.Root`, as `DropdownMenu.Root`, `ContextMenu.Root` and `CommandMenu.Root` have it: elements outside the menu whose press, or focus moving to them, doesn't close it, read when the event happens. A modal menu's backdrop takes presses on the elements under it, so on a modal `Select` or `Combobox` it only reaches elements stacked above the backdrop. Combobox still exempts its own `InputWrapper`, `Clear` and `Icon`, and SuggestionMenu its host input, alongside the elements you return. Combobox's focus stays in its input, and its input's blur still closes it when focus leaves without a press: a press on an exempt element keeps it open, wherever that press moves focus, but tabbing from its input to one closes it.

## 0.1.0-canary.20

### Minor Changes

- [#715](https://github.com/bazzalabs/ui/pull/715) [`e8766d7`](https://github.com/bazzalabs/ui/commit/e8766d75ed64b36639e3c84055f27fee145a1edb) Thanks [@kianbazza](https://github.com/kianbazza)! - `CommandMenu.Root` takes `inline`, which draws the menu in place with no popup: its `Surface`, `Input`, `List`, pages and data-first `content` render where the root is, always open. Leave out `Trigger`, `Portal`, `Backdrop` and `Popup`.

  - Nothing closes it: choosing a row runs its `onSelect` and keeps the menu, its search and its open page as they were, and a press outside it or `Escape` on its first page does nothing.
  - It traps no focus and locks no scroll: `Tab` moves on through the page. It takes no focus as it mounts; give its `Input` `autoFocus` where it should.
  - Pages work as in the popup: `Backspace` in an empty page `Input` goes back a page, and so does `Escape`, since there's nothing to close (`closeRootOnEsc` doesn't apply inline). Opening a page focuses its `Input`, and going back focuses the first page's. Data-first subpages and their `asyncNodes` loaders work as in the popup, a page that searches as you type into it included.
  - Its first row is highlighted as it mounts, and the best match after each search.
  - `open`, `defaultOpen`, `onOpenChange`, `onOpenChangeComplete`, `hotkey`, `modal` and `getDismissExemptElements` don't apply to an inline menu. Changing `inline` remounts the menu.
  - It listens for no press outside it: a press on the page costs it nothing.

  `@bazza-ui/react/command-menu` now also exports the subpage hooks `DropdownMenu` and `ContextMenu` export: `useSubpageStack`, `useMaybeSubpageStack` and `SubpageStackContextValue` (open a page from code with `openPage(pageId)`, or read the open pages from `stack`), and `useSubpageContext`, `useMaybeSubpageContext` and `SubpageContextValue`.

  This replaces holding a menu root open by hand with `@bazza-ui/react/internal/popup-menu` (`usePopupMenuRoot`, `PopupMenuProviders`, `PopupSurfaceIdContext`, `SubpageStackContext`, `DataPopupContext`), which stopped working in 0.1.0-canary.19: a `CommandMenu.Subpage` under such a root throws "Subpage components must be used within a PopupMenu.Popup".

### Patch Changes

- [#709](https://github.com/bazzalabs/ui/pull/709) [`27ed836`](https://github.com/bazzalabs/ui/commit/27ed8365a3bc07b99b4c30be0c99fd86eb8fe4f3) Thanks [@kianbazza](https://github.com/kianbazza)! - In development, an Escape `keydown` dispatched at `window` while a menu is open no longer throws `TypeError: Failed to execute 'contains' on 'Node'`. The check that warns of an Escape the popup's `onKeyDown` didn't take now passes over a key that isn't at an element, so the menu closes as it does in production. An Escape dispatched at `document` already worked and is unchanged.

- [#711](https://github.com/bazzalabs/ui/pull/711) [`12d453a`](https://github.com/bazzalabs/ui/commit/12d453aaa6276b70bcd5b251fe0a384fe880ca42) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `getDismissExemptElements` to `DropdownMenu.Root` and `ContextMenu.Root`, as `CommandMenu.Root` has it: elements outside the menu whose press, or focus moving to them, doesn't close it or its submenus, read when the event happens. A modal menu's backdrop takes presses on the elements under it, so on a modal menu it only reaches elements stacked above the backdrop. Since canary.19, an element outside a menu no longer keeps it open by carrying `data-popup-open`: return it from `getDismissExemptElements` instead.

- [#713](https://github.com/bazzalabs/ui/pull/713) [`c869249`](https://github.com/bazzalabs/ui/commit/c86924932614bb5ba560e47d8077c0fcdbacb3b4) Thanks [@kianbazza](https://github.com/kianbazza)! - A press outside a menu that a listener stops before it reaches its target no longer closes the menu, as on Base UI's dismissal before canary.19. This covers `ContextMenu`, `DropdownMenu`, `Select`, `Combobox`, `SuggestionMenu` and `CommandMenu`, modal or not.

  - A click whose propagation an element's capture handler stops (an `onClickCapture` that calls `event.stopPropagation()`) leaves the menu open. In canary.19 it closed the menu about a frame later. This includes the click that a touch's lift fires after a press-and-hold opened a `ContextMenu`.
  - The same goes for each event of a press outside the menu: a stopped `mousedown`, `touchstart`, `touchmove` or `touchend` doesn't close the menu itself. The press can still close it through its other events, as on Base UI: a tap whose touch events are stopped closes it on its `mousedown`.
  - A mouse or pen press whose `pointerdown` is stopped before its target now closes the menu on its `mousedown`, as Base UI's menu does. The `outside-press` close's event is then the `mousedown`, and it comes before focus moves, as for a press nobody stopped: a controlled menu its consumer keeps open hears `outside-press`, then `focus-out`. In canary.19 it heard `outside-press` once. If the `mousedown` is stopped too, or never fires, the press doesn't close the menu, unless focus leaves it. Before, the stopped `pointerdown` closed it on its own.
  - A press stopped after it reached its target (in a bubbling `onClick`) still closes the menu, as before.

- [#710](https://github.com/bazzalabs/ui/pull/710) [`9a346fe`](https://github.com/bazzalabs/ui/commit/9a346fea3d36c1043071374491def2d12631f9e1) Thanks [@kianbazza](https://github.com/kianbazza)! - `DropdownMenu.Trigger`, `Select.Trigger` and `CommandMenu.Trigger` keep the `aria-disabled` of a component they render. A trigger rendered as Base UI's `<Button disabled focusableWhenDisabled />` lost its `aria-disabled="true"` in canary.19, so screen readers announced it as available while it ignored clicks. The same happened to a trigger given `disabled` itself, rendered as a `focusableWhenDisabled` `Button`. Both have `aria-disabled="true"` again, as with Base UI's own triggers.

- [#712](https://github.com/bazzalabs/ui/pull/712) [`f2f6321`](https://github.com/bazzalabs/ui/commit/f2f632175e5d77f4e184edf007d9705e847ca16e) Thanks [@kianbazza](https://github.com/kianbazza)! - `DropdownMenu.Trigger` and `CommandMenu.Trigger` inside a Base UI composite, such as a `Toolbar` or `Menubar`, leave their `tabIndex` to the composite again, as Base UI's `Menu.Trigger` and `Dialog.Trigger` do. Since canary.19, a trigger rendering `Toolbar.Button` (`<DropdownMenu.Trigger render={<Toolbar.Button />} />`) set `tabIndex={0}`, so the toolbar had an extra Tab stop.

  Inside a composite, `DropdownMenu.Trigger`, `CommandMenu.Trigger` and `Select.Trigger` also set `aria-disabled` when they render a native `<button>`, as Base UI's triggers do, so a disabled trigger rendering `Toolbar.Button` is announced as disabled again.

  `Select.Trigger` follows Base UI's `Select.Trigger`, which sets its own `tabIndex`: `0`, or `-1` while disabled, inside a composite too. So a `Select.Trigger` rendering `Toolbar.Button` is still its own Tab stop, as Base UI's is, and a disabled `Select.Trigger` now has `tabIndex={-1}` where it had `0`.

## 0.1.0-canary.19

### Minor Changes

- [#694](https://github.com/bazzalabs/ui/pull/694) [`1120ab9`](https://github.com/bazzalabs/ui/commit/1120ab90659d23dc17e100023ad8907b1ee80290) Thanks [@kianbazza](https://github.com/kianbazza)! - `Combobox` now runs on our own popup layer instead of Base UI's popover: its root, portal, positioner, popup, backdrop and arrow are ours, and it no longer ships any of Base UI's popover. It opens, positions, locks the page's scroll, marks the page, keeps focus in its input, and closes as before, with these changes:

  - **Breaking change.** `Combobox.Root.Props` no longer extends Base UI's `PopoverRoot.Props`: `Combobox.Root` no longer takes a Base UI popover `handle` (so a Base UI `Popover.Trigger` with that handle no longer opens it), `triggerId` or `defaultTriggerId`, and its `children` can't be a function.
  - **Breaking change.** `Combobox.Positioner.Props` no longer extends Base UI's `PopoverPositioner.Props`, and `Combobox.Positioner.State` is Combobox's own. The placement props are the same (`anchor`, `side`, `align`, `sideOffset`, `alignOffset`, `collisionBoundary`, `collisionPadding`, `collisionAvoidance`, `sticky`, `arrowPadding`, `positionMethod`, `disableAnchorTracking`), with `direction` added; `align`, in the props and the state, is still `start`, `center` or `end`.
  - A modal combobox's backdrop is cut out around its `InputWrapper`, or around its input when there's no wrapper, as Base UI's combobox cuts out its input group. Before, it covered the whole page, the `Icon` and `Clear` included.
  - A press on the `InputWrapper` beside the input (not on its `Icon`, `Clear` or another interactive element in it) keeps focus in the input and leaves the combobox open, as Base UI's `Combobox.InputGroup` does. Before, it closed the combobox (`outside-press`) and focus went to the page's `body`.
  - Tab out of the input moves focus to the next tabbable element, and closes the combobox (`focus-out`). Before, focus went to the page's `body`. With nothing tabbable after the input, Tab moves focus into the popup, which stays open; before, it closed the combobox.
  - Focus moving to an element in the popup outside its `List` (a button beside it), or a press on one, leaves the combobox open. Before, it closed it (`focus-out` or `outside-press`).
  - A touch outside the combobox closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down. A `<label>` in the popup that clicks a control outside still closes it, now as focus moves to the control (`focus-out`) instead of `outside-press`.
  - `actionsRef.current.close()` now closes the combobox while its input has focus. Before, it did nothing then.
  - Escape in the input closes the combobox even when the input's `onKeyDown` calls `event.preventBaseUIHandler()`, as Base UI's own combobox does. Before, the combobox stayed open.
  - With two unrelated comboboxes open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
  - Inside a Base UI `Dialog`, Escape in the input closes only the combobox, and focus stays in the input. Before, it closed the Dialog too. The combobox now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
  - A Base UI popup opened from inside the combobox (a Base UI `Popover`) now portals to `body`. Before, it nested inside the combobox's portal element. Pass its portal a `container` to keep it nested.
  - The combobox's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its popup has no focus guards around it (`data-base-ui-focus-guard`). The input, positioner, popup, backdrop and arrow keep their data attributes and CSS variables.

- [#643](https://github.com/bazzalabs/ui/pull/643) [`e42563d`](https://github.com/bazzalabs/ui/commit/e42563d0635b3c835034314730587b839390f6f4) Thanks [@kianbazza](https://github.com/kianbazza)! - `CommandMenu.Root`'s `onOpenChange` is now typed with its event details, which it already received: `(open, eventDetails: CommandMenu.Root.ChangeEventDetails) => void`, with the reason (`'imperative-action'` for the `hotkey`, `'escape-key'`, `'outside-press'`, …) and `cancel()` to keep the menu as it is. Handlers that only read `open` still work. The types are exported as `CommandMenuOpenChangeEventDetails` and `CommandMenuOpenChangeReason`.

  Add `getDismissExemptElements` to `CommandMenu.Root`: elements outside the menu whose press, or focus moving to them, doesn't close it, read when the event happens. It applies to non-modal menus (`modal={false}`); a modal menu's backdrop takes presses outside it.

- [#702](https://github.com/bazzalabs/ui/pull/702) [`7ca16fb`](https://github.com/bazzalabs/ui/commit/7ca16fb319fd2e30f9b1b1e87bfbf7432e1fdc28) Thanks [@kianbazza](https://github.com/kianbazza)! - `CommandMenu` now runs on our own dialog layer instead of Base UI's `Dialog`: its root, trigger, portal, backdrop and popup are ours, and it no longer ships any of Base UI's dialog. It opens from its trigger or its hotkey, locks the page's scroll, marks the page, traps, moves and returns focus, counts a command menu nested in it, and closes as before, with these changes:

  - **Breaking change.** `CommandMenu.Trigger` no longer takes Base UI's `handle` or `payload`: put the trigger inside its `CommandMenu.Root`. `CommandMenu.Trigger.Props`, `Portal.Props`, `Backdrop.Props` and `Popup.Props` no longer extend Base UI's dialog part props; every other prop they took stays.
  - `CommandMenu.Root` takes `modal="trap-focus"`: focus stays in the menu, but the page's scroll isn't locked and no backdrop covers it.
  - The popup's and backdrop's `state.transitionStatus` is typed `'starting' | 'ending' | undefined`. It was never `'idle'` for a command menu, and the type no longer lists it, so comparing it with `'idle'` is now a type error.
  - A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down.
  - With two unrelated command menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
  - A click outside that no press made (a script's `click()`) still closes a non-modal menu, now after the clicked element's own handlers have run instead of before.
  - Inside a Base UI `Dialog`, the menu no longer counts as a dialog nested in it: the Dialog's popup has no `data-nested-dialog-open` or `--nested-dialogs` for it, and the menu's popup has no `data-nested`. Its `CommandMenu.Backdrop` now renders there, where a nested dialog's was hidden: set it up as for a top-level menu. The menu now portals to `body`; before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` and `aria-hidden` marks fall on the Dialog's portal element where they fell on the Dialog's popup. Escape and a press on the page still close the menu alone.
  - A press on a non-modal command menu's backdrop inside a Base UI `Dialog` no longer closes the Dialog too.
  - A Base UI popup opened from inside the menu (a Base UI `Popover`) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested.
  - The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The trigger, backdrop and popup keep their data attributes and CSS variables.

- [#663](https://github.com/bazzalabs/ui/pull/663) [`b9b5be0`](https://github.com/bazzalabs/ui/commit/b9b5be0f3749134e581c1154c5dcc043aee57bc9) Thanks [@kianbazza](https://github.com/kianbazza)! - Every menu part now runs your event handler before its own, as Base UI does, and `event.preventBaseUIHandler()` in it skips the part's. This changes the order for:

  - the press on every row (`pointerdown` on `Item`, `RadioItem`, `CheckboxItem`, `LinkItem`, `SubpageTrigger`, `SubpageBackItem`, `Select.Item`, `Combobox.Item`);
  - the `pointerdown` that keeps focus in the input on `List`, `Surface`, `SubmenuTrigger`, `Combobox.Clear` and `Combobox.Icon`;
  - `Popup`'s pointer enter and move, `ScrollArrow`'s pointer enter and leave, and `SubmenuTrigger`'s pointer enter and move;
  - `Input`'s Backspace that goes back a subpage;
  - the popups' `onPointerDownCapture`.

  A few steps still run whatever your handler does (a `preventBaseUIHandler()` call, or an error it throws, in your handler or your `render` element's), because the menu breaks without them: a popup reporting the pointer over it, a submenu trigger recording the pointer's trail, a scroll arrow stopping on leave, a popup claiming a press inside it, and a disabled `LinkItem` cancelling its click. The click a CheckboxItem's drag release fires still never reaches your `onClick`.

  Migration: your `pointerdown` handler on these parts now sees `event.defaultPrevented === false`, since the part hasn't kept focus yet. Call `event.preventBaseUIHandler()` in it to skip the part's handling (a row's press and drag selection, the focus-keeping `preventDefault()`, the submenu trigger's press, the subpage Backspace).

- [#687](https://github.com/bazzalabs/ui/pull/687) [`aa32946`](https://github.com/bazzalabs/ui/commit/aa32946aa25570a653ca5e4bf955f6990f70da19) Thanks [@kianbazza](https://github.com/kianbazza)! - `ContextMenu` now runs on our own popup layer instead of Base UI's popover: its root, portal, positioner, popup, backdrop, arrow and submenus are ours. It opens, positions, locks the page's scroll, marks the page, moves and returns focus, and closes as before, with these changes:

  - A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. Starting to scroll the page outside the menu no longer closes it. A mouse or pen press still closes it as it goes down (`closeOnOutsidePress="pointerdown"`, the default) or as it clicks (`"click"`).
  - With two unrelated context menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both. With focus in one of them, Escape still closes only that one.
  - Inside a Base UI `Dialog` (or another Base UI popup), the menu now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
  - A Base UI popup opened from inside the menu (a Base UI `Popover`) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested.
  - Such a Base UI popup also keeps its own count of the `data-base-ui-inert` marks on the page. While it's open, it marks the menu's portal element where it used to mark the menu's positioner. When it closes, it removes the page's mark even though the menu is still open. Nothing in the menu reads the mark, so the menu behaves the same; only Base UI popups do.
  - The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The positioner, popup, backdrop and arrow keep their data attributes and CSS variables.

- [#668](https://github.com/bazzalabs/ui/pull/668) [`09ead1a`](https://github.com/bazzalabs/ui/commit/09ead1a85aafeef092070a6c39f20884d77c26d6) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `defineNodes` for data-first `content`, on `DropdownMenu`, `ContextMenu`, `CommandMenu`, `SuggestionMenu` and `Combobox` (and from `@bazza-ui/react/internal/popup-menu`). It checks each node against the definition of its own kind: a field that kind doesn't have (an `href` on an `item`, a `render` on a `subpage`, a `minQueryLength` on a static loader) is a type error at that field, in groups, submenus, subpages and tree items too, and each `render` callback gets its parameters' types. It returns its argument as it is, keeping its literal types, so the result can be passed as `content` or nested in another node's `nodes`. Unlike an array annotated as `NodeDef[]`, it also checks nodes a `.map()` builds. Its result is a literal tuple: annotate it `NodeDef[]` when the array changes later.

  ```tsx
  const content = DropdownMenu.defineNodes([
    {
      kind: "item",
      value: "Copy",
      render: ({ props }) => (
        <DropdownMenu.Item {...props}>Copy</DropdownMenu.Item>
      ),
    },
    { kind: "separator", id: "separator" },
  ]);
  ```

- [#690](https://github.com/bazzalabs/ui/pull/690) [`f86b464`](https://github.com/bazzalabs/ui/commit/f86b464af70fb2f49c8798da53084767f4152cb2) Thanks [@kianbazza](https://github.com/kianbazza)! - Add detached triggers to `DropdownMenu`, as Base UI's popover has them. Create a handle with `DropdownMenu.createHandle<Payload>()` and pass it as `handle` to `DropdownMenu.Root` and to any `DropdownMenu.Trigger`, inside the root or anywhere else on the page.

  - A trigger can give the menu a `payload`. The root's `children` can be a function, `({ payload }) => …`, which receives the payload of the trigger the menu is open from.
  - A click on a detached trigger opens the menu there. A click on the trigger the menu is open from closes it (`trigger-press`). With `modal={false}`, a click on another trigger moves the menu to it. A modal menu (the default) closes instead, because its backdrop takes the click, as with Base UI's modal popover. `handle.open(id)` moves it either way.
  - With `modal={false}`, a press on a trigger inside the root while the menu is open from another trigger now moves the menu to it (`trigger-press`), as Base UI's popover does. Before, it closed the menu. A press on the trigger the menu is open from still closes it as the press goes down (`closeOnOutsidePress="pointerdown"`).
  - A detached trigger is disabled with its root (`disabled` on `DropdownMenu.Root`), with the `disabled` and `data-disabled` attributes, as a trigger inside the root is.
  - The handle opens the menu from a trigger by its `id` (`handle.open(id)`), closes it (`handle.close()`), and says whether it's open (`handle.isOpen`).
  - `DropdownMenu.Trigger` now passes its `id` to its trigger, so `triggerId` and `defaultTriggerId` on the root name it. Before, they named no trigger.
  - When the menu moves from one trigger to another while open, `onOpenChange` is called with `true` and the new trigger, as Base UI's popover calls it. Calling `eventDetails.cancel()` keeps the menu where it is. Before, the move wasn't reported.
  - `eventDetails.trigger` is now the trigger an open change came from, as in Base UI: in the `onOpenChange` of `DropdownMenu`, `Select` and `Combobox`, and of every submenu (`DropdownMenu.Submenu`, `ContextMenu.Submenu`), whose changes name its `SubmenuTrigger` whatever made them (a hover, a key, a close).

- [#689](https://github.com/bazzalabs/ui/pull/689) [`0cdd498`](https://github.com/bazzalabs/ui/commit/0cdd49838798e50527d8bdf8b6561c47661e7de6) Thanks [@kianbazza](https://github.com/kianbazza)! - `DropdownMenu` now runs on our own popup layer instead of Base UI's popover: its root, trigger, portal, positioner, popup, backdrop, arrow and submenus are ours. It opens, positions, locks the page's scroll, marks the page, moves and returns focus, and closes as before, with these changes:

  - **Breaking change.** `DropdownMenu.Root` no longer takes a Base UI popover `handle` (`Popover.createHandle()`), and a Base UI `Popover.Trigger` with that handle no longer opens the menu. Use `DropdownMenu.createHandle()` and `DropdownMenu.Trigger` instead (detached triggers, in this release). `DropdownMenu.Root.Props` no longer extends Base UI's `PopoverRoot.Props`; it keeps `triggerId` and `defaultTriggerId`.
  - A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. Starting to scroll the page outside the menu no longer closes it. A mouse or pen press still closes it as it goes down (`closeOnOutsidePress="pointerdown"`, the default) or as it clicks (`"click"`).
  - With two unrelated dropdown menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both. With focus in one of them, Escape still closes only that one.
  - When the menu was opened with a click and then moves to a second trigger that opens on hover, focus stays in the menu. Before, it went back to the first trigger.
  - Inside a Base UI `Dialog` (or another Base UI popup), the menu now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
  - A Base UI popup opened from inside the menu (a Base UI `Popover`) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested. It also keeps its own count of the `data-base-ui-inert` marks on the page: while it's open, it marks the menu's portal element where it used to mark the menu's positioner, and when it closes, it removes the page's mark even though the menu is still open. Nothing in the menu reads the mark, so the menu behaves the same; only Base UI popups do.
  - In browsers whose `focus()` doesn't take `preventScroll` (Chrome on Android, Samsung Internet), a press outside no longer returns focus to the trigger, so the page doesn't scroll, as Base UI's popover has it.
  - The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The trigger, positioner, popup, backdrop and arrow keep their data attributes and CSS variables.

- [#698](https://github.com/bazzalabs/ui/pull/698) [`bada77e`](https://github.com/bazzalabs/ui/commit/bada77ecb5c7370b5ae6de4b7550000a0ac2ae12) Thanks [@kianbazza](https://github.com/kianbazza)! - The menu engine no longer uses Base UI's popover. Its shared parts are typed as our own popup layer's, and submenus take only their own props:

  - **Breaking change.** A submenu (`DropdownMenu.Submenu`, `ContextMenu.Submenu`) no longer takes `handle`, `modal`, `triggerId`, `defaultTriggerId` or a function as `children`. Base UI's `Menu.SubmenuRoot` doesn't take them either. A detached trigger can no longer open a submenu: a submenu opens from its `SubmenuTrigger`. A submenu is never modal on its own; it follows its root. `triggerId` and `defaultTriggerId` only ever left the submenu unplaced, and a function as `children` rendered nothing.
  - The `Portal`, `Popup`, `Backdrop` and `Arrow` of every popover menu (`DropdownMenu`, `ContextMenu`, `Select`, `Combobox`, `SuggestionMenu`, where it has the part), and the `Positioner` of `DropdownMenu`, `ContextMenu` and `SuggestionMenu`, are typed as our popup layer's parts instead of Base UI's popover's. Each takes every prop it took. Their `State` types (`DropdownMenu.Popup.State`, …) are ours too, with the same fields, and like Base UI's they take no field they don't declare: reading one is a type error. The positioner's and arrow's `state.align` also lists `'list-start'`, an alignment the positioner takes.
  - Their `Positioner.Props` declares every placement prop it took from Base UI (`side`, `sideOffset`, `align`, `alignOffset`, `collisionBoundary`, `collisionPadding`, `collisionAvoidance`, `sticky`, `arrowPadding`, `positionMethod`, `disableAnchorTracking`, `anchor`), so the API reference now lists them, and adds `direction`. Its `anchor` still takes a virtual element whose `getBoundingClientRect()` returns a plain object with the rect's sides and size, not only a `DOMRect`.
  - A popup's or backdrop's `state.transitionStatus` is typed `'starting' | 'ending' | undefined`. It was never `'idle'` for a menu, and the type no longer lists it, so comparing it with `'idle'` is now a type error.
  - **Breaking change** for direct consumers of the `@bazza-ui/react/internal/popup-menu` subpath: `PopupMenuProviders` no longer provides a popup layer. In a menu root of your own around Base UI's `Popover.Root`, the shared popup parts (`PopupMenuPortal`, `PopupMenuPositioner`, `PopupMenuPopup`, `PopupMenuBackdrop`, `PopupMenuArrow`) now throw. Use a menu's own root (`DropdownMenu.Root`, …) instead. The subpath no longer brings in Base UI's popover.

- [#664](https://github.com/bazzalabs/ui/pull/664) [`94162a4`](https://github.com/bazzalabs/ui/commit/94162a4dd109e9c933cb6232f1c6cad06bba6129) Thanks [@kianbazza](https://github.com/kianbazza)! - The menus' own document and trigger listeners no longer act on an event before your React handler for it:

  - `DropdownMenu.Trigger` and `Select.Trigger` close their open menu on `pointerdown` after your `onPointerDown` (`event.preventBaseUIHandler()` in it skips the close; the click then closes the menu instead), and your `onClick` now sees the click that press fires. A press that closed the menu without a click (released off the trigger, or a right-click) no longer swallows the next click or key that opens it.
  - During a keyboard span or a drag selection, your `onKeyDown` sees Escape before the menu cancels the gesture.
  - A press inside a `SuggestionMenu` popup reaches your `onMouseDown` before the menu keeps focus in the input; `event.preventBaseUIHandler()` in the popup's `onMouseDown` lets the press take focus.

  Migration: an `onClick` on a trigger now also runs for the click of a press that closed the menu. An `onKeyDown` that calls `event.stopPropagation()` on Escape during a keyboard span or a drag selection still cancels the gesture, just after the event's dispatch.

- [#653](https://github.com/bazzalabs/ui/pull/653) [`da5803f`](https://github.com/bazzalabs/ui/commit/da5803fbf2fa1a7f99f007974f6df21867f7c164) Thanks [@kianbazza](https://github.com/kianbazza)! - Calling `event.preventBaseUIHandler()` in your own event handler on a menu part now skips the part's own handling of that event, as it does on Base UI components. For example, an `Item`'s `onClick` that calls it doesn't select the item, and a `List`'s `onKeyDown` that calls it doesn't move the highlight. Called from a handler you pass to the part itself, it skips only the handlers on that element: the parts and Base UI components the event bubbles to still handle it. Called from a `render` element's handler, it works as it does with Base UI: the Base UI handlers above it are skipped too. It applies to the click, key, focus, blur, context menu and touch handlers, and to most pointer handlers, of the dropdown menu, context menu, command menu, suggestion menu, select and combobox parts. A disabled `LinkItem` still never follows its link. It doesn't apply yet to handlers whose part acts before yours runs:

  - a row's `onPointerDown`, and the `onPointerDown` of `List`, `Surface`, `SubmenuTrigger`, `Combobox.Clear` and `Combobox.Icon`;
  - `Popup`'s and `ScrollArrow`'s pointer enter, move and leave, and the popups' `onPointerDownCapture`;
  - an `Input`'s `onKeyDown` for the Backspace that goes back a subpage.

  `event.preventDefault()` keeps the effect it has today.

- [#662](https://github.com/bazzalabs/ui/pull/662) [`f94989d`](https://github.com/bazzalabs/ui/commit/f94989dab84918cacbc5d67818b4bfa7a2b1b487) Thanks [@kianbazza](https://github.com/kianbazza)! - A consumer's `event.preventDefault()` in a handler on a menu part no longer skips the part's own handling: it only blocks the browser's default action, as in Base UI. Call `event.preventBaseUIHandler()` to skip the part's handling instead. This applies to every row's click and pointer move, `SubpageBack`, `SubmenuTrigger`'s pointer enter, move and leave, the List's, Input's and Surface's keys, the Combobox input's focus, blur, click and keys, `Combobox.Clear` and `Combobox.Icon` clicks, `ContextMenu.Trigger`'s context menu and touch start, and `CommandMenu.Backdrop`'s press, including a handler on the part's `render` element. A `preventDefault()` from an element inside the part (a child's handler) still keeps the part's handling out, as the Surface's Tab and the List's keys always have.

  Migration: if you call `event.preventDefault()` in a menu part's handler to stop the menu (for example to keep `CommandMenu.Backdrop` from closing the menu), call `event.preventBaseUIHandler()` instead.

- [#666](https://github.com/bazzalabs/ui/pull/666) [`90def45`](https://github.com/bazzalabs/ui/commit/90def458d03f85ad2c8b6e74ad21e14d29f49e71) Thanks [@kianbazza](https://github.com/kianbazza)! - `Select` and `Combobox` work inside a Base UI `Field`, as Base UI's own Select and Combobox do. `Field.Label` names `Select.Trigger` and `Combobox.Input`, and `Field.Description` and `Field.Error` describe them. The Field's `name` and `disabled` apply, an invalid Field marks the control `aria-invalid` and `data-invalid`, and the control shows the Field's state as `data-valid`, `data-touched`, `data-dirty`, `data-filled` and `data-focused` (also on `Select.Trigger.State` and `Combobox.Input.State`). Picking a value marks the Field dirty and validates it in `onChange` mode; leaving the control, or dismissing the Select's popup from outside it, touches the Field and validates it in `onBlur` mode. A `Form` submits the value under the Field's name and focuses the control when it's invalid. Inside a Field, a disabled control (by the Field's `disabled` or its own) isn't submitted, with a `Form` or natively, as Base UI's own aren't. The Field sees an empty single value (`''` after `Combobox.Clear`) as `null`, as Base UI's Combobox reports it.

  `required` now keeps a form from submitting while nothing is selected, inside a Field or not: beside the hidden inputs, which the browser never validates, a visually hidden `<textarea>` validates the selection. It's hidden from assistive technology and from Tab, a `<textarea>` doesn't stop Enter in the form's own text field from submitting it, and focusing it (as the browser does to show its message) focuses the trigger or input. What a form submits is unchanged, a disabled control outside a Field included. `Select.Trigger` and `Combobox.Input` set `aria-required` when the root is `required`; otherwise they keep the consumer's `aria-required` and `aria-invalid`, which an invalid Field's `aria-invalid` overrides.

- [#692](https://github.com/bazzalabs/ui/pull/692) [`7472138`](https://github.com/bazzalabs/ui/commit/747213897ca54f7c9cf3c289b79b2618cb6a8750) Thanks [@kianbazza](https://github.com/kianbazza)! - `Select` now runs on our own popup layer instead of Base UI's popover: its root, trigger, portal, positioner, popup, backdrop and arrow are ours, and it no longer ships any of Base UI's popover. It opens, aligns its selected item with the trigger, positions, locks the page's scroll, marks the page, moves and returns focus, and closes as before, with these changes:

  - **Breaking change.** `Select.Root.Props` no longer extends Base UI's `PopoverRoot.Props`: `Select.Root` no longer takes a Base UI popover `handle` (so a Base UI `Popover.Trigger` with that handle no longer opens it), `triggerId` or `defaultTriggerId`, and its `children` can't be a function.
  - **Breaking change.** `Select.Positioner.Props` no longer extends Base UI's `PopoverPositioner.Props`, and `Select.Positioner.State` is Select's own. The placement props are the same (`anchor`, `side`, `align`, `sideOffset`, `alignOffset`, `collisionBoundary`, `collisionPadding`, `collisionAvoidance`, `sticky`, `arrowPadding`, `positionMethod`, `disableAnchorTracking`), with `direction` added; `align`, in the props and the state, is still `start`, `center` or `end`.
  - A touch outside the select closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down (`closeOnOutsidePress="pointerdown"`, the default) or as it clicks (`"click"`).
  - With two unrelated selects open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
  - Inside a Base UI `Dialog` (or another Base UI popup), the select now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
  - A Base UI popup opened from inside the select (a Base UI `Popover`) now portals to `body`. Before, it nested inside the select's portal element. Pass its portal a `container` to keep it nested. While it's open, it marks the select's portal element.
  - The select's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The trigger's generated `id` no longer starts with `base-ui-` (inside a `Field`, it's still the Field's control id). The trigger, positioner, popup, backdrop and arrow keep their data attributes and CSS variables.

- [#643](https://github.com/bazzalabs/ui/pull/643) [`e42563d`](https://github.com/bazzalabs/ui/commit/e42563d0635b3c835034314730587b839390f6f4) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** A submenu's `onOpenChange` (`DropdownMenu.Submenu`, `ContextMenu.Submenu`) now reports every change with its reason: hovering the trigger or aiming at the submenu (`'trigger-hover'`), ArrowRight or a keyboard highlight (`'list-navigation'`), ArrowLeft and Ctrl+H (`'list-navigation'`), Escape (`'escape-key'`, also when Escape closes the whole menu), Tab out of the submenu (`'focus-out'`), another row taking the highlight (`'sibling-open'`), and the whole menu closing (with the menu's reason, such as `'item-press'` or `'outside-press'`), as well as a press on the trigger. It reported only presses and Base UI's own dismissal before. `eventDetails.cancel()` keeps the submenu as it is (a canceled ArrowLeft, Ctrl+H or Escape keeps focus in it; focus goes back to the parent menu once that close happens), and a submenu with a controlled `open` now opens on hover and keyboard when its handler applies the change. A hover asks once: after a canceled or unapplied open, moving over the trigger doesn't ask again until the pointer leaves and comes back.

  The details are typed as `DropdownMenu.Submenu.ChangeEventDetails` (and the ContextMenu one), the same shape as the menu's own open-change details (`reason`, `event`, `cancel()`, `isCanceled`), whose reason now includes `'list-navigation'`, `'sibling-open'` and the menu's close reasons. They no longer have Base UI's `preventUnmountOnClose()`. A handler annotated with Base UI's `Popover.Root.ChangeEventDetails` needs the new type.

- [#696](https://github.com/bazzalabs/ui/pull/696) [`1c3a4e8`](https://github.com/bazzalabs/ui/commit/1c3a4e8317497f995d26a202dcc7981313ddb2d7) Thanks [@kianbazza](https://github.com/kianbazza)! - `SuggestionMenu` now runs on our own popup layer instead of Base UI's popover: its root, portal, positioner, popup and arrow are ours, and it no longer ships any of Base UI's popover. It opens from its handle, places its popup against the caret, marks the page, keeps focus in its host, and closes as before, with these changes:

  - **Breaking change.** `SuggestionMenu.Root.Props` no longer extends Base UI's `PopoverRoot.Props`: `SuggestionMenu.Root` no longer takes `defaultTriggerId`. `onOpenChangeComplete` stays.
  - Tab out of the host moves focus to the next tabbable element, and closes the menu (`focus-out`). Before, focus went to the page's `body`.
  - From a focusable element in the popup (a field beside the list), Tab and Shift+Tab move focus in the page's order, and the menu stays open, as Base UI's combobox does: Tab past the popup, Shift+Tab to the element before it. Before, Tab left focus on a hidden focus guard, and Shift+Tab sent it back to the host.
  - A host inside an open popup (a `DropdownMenu`'s, say) whose `SuggestionMenu.Root` renders elsewhere now counts as part of that popup: picking a suggestion leaves the popup open. Before, it closed it (`outside-press`). A press outside both closes both, the enclosing popup's `onOpenChange` called first.
  - A press on a host inside a shadow root no longer closes the menu. Before, it was taken for a press outside.
  - A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down.
  - With two unrelated suggestion menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
  - Inside a Base UI `Dialog`, the menu now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
  - A Base UI popup opened from inside the menu (a Base UI `Popover`) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested.
  - The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its popup has no focus guards around it (`data-base-ui-focus-guard`). The positioner, popup and arrow keep their data attributes and CSS variables.

- [#646](https://github.com/bazzalabs/ui/pull/646) [`3dfef7d`](https://github.com/bazzalabs/ui/commit/3dfef7d1c649432a1ebd8778a3c438de0e4e7d9b) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `useLoader` to `DropdownMenu`, `ContextMenu`, `CommandMenu` and `SuggestionMenu`, for reading where a data-first loader stands as one status. Call it inside a data-first `Surface`: with no argument it follows the surface's own `asyncContent`, and with a branch's `node.id` it follows the loader that branch runs for deep search. It returns a `LoaderState`: `idle`, `debouncing` (a new search waits out the loader's `debounce`), `loading`, `refreshing` (loading while it still shows earlier rows), `settled` or `error`, each but `idle` with the `token` of the query it answers. It re-renders only when that loader's state changes, and returns `idle` outside a data-first `Surface`. The `LoaderState` and `QueryToken` types are exported too.

  The deprecated `AsyncState` booleans (`useDataList().async.isLoading` and the rest) now say what to use instead: `useLoader` for one loader's status, and the matching flag on `useAsyncMenuCoordinator()` (`isAnyLoading`, `isAnyFetching`, `isQueryLoading`, …) for the aggregate across loaders.

### Patch Changes

- [#654](https://github.com/bazzalabs/ui/pull/654) [`78f7c65`](https://github.com/bazzalabs/ui/commit/78f7c65139d396ba19da7ff2a72e0baa0bdf94c0) Thanks [@kianbazza](https://github.com/kianbazza)! - A dropdown menu, context menu, command menu, suggestion menu, select or combobox popup with no exit animation now finishes closing in the frame it closes when the keyboard, an item press or your code closes it: `onOpenChangeComplete(false)` runs before the next paint, and the closed popup is never painted. Before, it stayed on screen, closed, for one more frame. A popup that closes with its submenus reports each one's close, the submenus first. When another popup closes with it (another menu, a popover), every close finishes a frame later, as before, inner ones first. A close a press makes (outside the popup, on the command menu's backdrop, or in your own `onPointerDown`) still finishes a frame later, as before, so focus returns where it did. A popup with an exit animation still finishes closing when the animation ends.

- [#612](https://github.com/bazzalabs/ui/pull/612) [`cc57e84`](https://github.com/bazzalabs/ui/commit/cc57e843ed2114ab443f6d04342b35999ae22f4f) Thanks [@kianbazza](https://github.com/kianbazza)! - `Combobox.Icon` is now its own part, so only the combobox's icon toggles the popup and keeps focus in the input. Before, any menu icon rendered anywhere inside a `Combobox.Root` (for example a `DropdownMenu.Icon` nested in a combobox) picked up that behaviour, and a menu popup or list nested inside an `input-embedded` combobox was marked `data-input-embedded` too. `ComboboxIconProps` and `ComboboxIconState` now describe `Combobox.Icon` itself.

- [#661](https://github.com/bazzalabs/ui/pull/661) [`740f3d1`](https://github.com/bazzalabs/ui/commit/740f3d10a1564aed5d4a6f45169da4ef15da4c60) Thanks [@kianbazza](https://github.com/kianbazza)! - `CommandMenu.Popup` now shares its popup wiring (subpages, data-first content, close timing, outside-press handling) with the other menus' popups. Nothing it renders or does changes.

- [#659](https://github.com/bazzalabs/ui/pull/659) [`e4942a7`](https://github.com/bazzalabs/ui/commit/e4942a744279e796f402e025293cce1f564aafe5) Thanks [@kianbazza](https://github.com/kianbazza)! - Data-first menu parts read their popup's data from the menu itself and their Surface's data from a context of their own, instead of `DataPopupContext` and `DataSurfaceContext`. Both contexts are still provided with the same values. If you render your own `DataPopupContext.Provider` or `DataSurfaceContext.Provider` inside a menu, your own code still reads its value, but the menu's parts no longer use it: a data-first Surface and its List no longer register their data or publish their resolved nodes into your provider, and a List under your `DataSurfaceContext.Provider` no longer becomes a data-first List.

- [#627](https://github.com/bazzalabs/ui/pull/627) [`f657128`](https://github.com/bazzalabs/ui/commit/f657128cd8f60f2577cb6f62629b2626aa4b01dd) Thanks [@kianbazza](https://github.com/kianbazza)! - Data-first menus now hand their list the rows to show in one go, instead of every rendered row registering itself and being scored again. Typing in a data-first search re-renders only the rows whose output changes; a key that keeps every row re-renders none. In a 1,000-row data-first menu, the first key into an empty search goes from about 24 ms to about 7 ms, and the first key that narrows the list from about 20 ms to about 13 ms. When a search reorders rows that were already mounted, their `data-first` and `data-last` attributes now follow the new order.

- [#699](https://github.com/bazzalabs/ui/pull/699) [`ca0d4b6`](https://github.com/bazzalabs/ui/commit/ca0d4b6f258998fba76d6398dcd5acdaeedf605f) Thanks [@kianbazza](https://github.com/kianbazza)! - The menu engine gains a dialog on its own popup layer, ready for `CommandMenu` to move off Base UI's `Dialog`. No menu uses it yet, and nothing a menu renders or does changes. The popover menus' trigger and popup are now built from code the dialog shares, which keeps a dialog free of the popovers' positioning and hover code.

- [#703](https://github.com/bazzalabs/ui/pull/703) [`e0d8633`](https://github.com/bazzalabs/ui/commit/e0d86337b55bd87bec081b85c4793bde9217a058) Thanks [@kianbazza](https://github.com/kianbazza)! - Client modules carry `'use client'` again, so a React Server Component can import every entry and render a menu directly. A Server Component can also use the values the entries export: the data attributes and CSS variables, `createHandle`, `defineNodes`, `commandScore`, `defaultFilter`, `isApplePlatform` and the loaders' `toAsyncLoaderResult` helpers.

- [#665](https://github.com/bazzalabs/ui/pull/665) [`ab8aa95`](https://github.com/bazzalabs/ui/commit/ab8aa95afeb721a6659586bae3292e0593ce3017) Thanks [@kianbazza](https://github.com/kianbazza)! - `Select` and `Combobox` no longer call `onValueChange` when you pick the value that's already selected (single selection): a row whose value `isItemEqualToValue` matches the current one, or a clearable `null` row while nothing is selected. The popup still closes. Multiple selection is unchanged: picking a row toggles it.

  `isItemEqualToValue` is now always called as `(itemValue, selectedValue)`, as its type says, when showing a row as selected and when adding or removing a value in multiple selection too (those passed the selected value first). It's never called with an empty value (`null`, `undefined` or `''`, as after `Combobox.Clear`): an empty side matches only itself. A comparer that isn't symmetric may need its arguments swapped.

- [#669](https://github.com/bazzalabs/ui/pull/669) [`0b94114`](https://github.com/bazzalabs/ui/commit/0b941146d9f9c61ec9d1ff220f553bdf17b97495) Thanks [@kianbazza](https://github.com/kianbazza)! - `@bazza-ui/react` now depends on `@floating-ui/dom` (`^1.8.0`, the version Base UI already brings in), for the menus' upcoming own positioning. Nothing uses it yet, and no menu's behaviour or bundle changes.

- [#608](https://github.com/bazzalabs/ui/pull/608) [`64fc447`](https://github.com/bazzalabs/ui/commit/64fc4474bbef8294f966c577b42ee88cbabfef41) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix menu groups that a search hid staying hidden when a later search matched their items. Typing "audi" and then replacing it with "apple" now shows the Fruits group with Apple, instead of no rows. A group around a `RadioGroup` or `CheckboxGroup` now shows when a search matches an item inside it, instead of hiding along with it.

  A `Group`, `RadioGroup` or `CheckboxGroup` hidden by a search now stays in the DOM, empty, with the `hidden` attribute, `display: none` and (on `Group`) `data-hidden`, so its items are still searched. Styles that pick the first group with `:first-child` will now match the hidden group; use `[data-first]` (or `[data-first-group]`) instead.

- [#636](https://github.com/bazzalabs/ui/pull/636) [`a596cce`](https://github.com/bazzalabs/ui/commit/a596cce282bb0076126445f851fa76e22d15da2f) Thanks [@kianbazza](https://github.com/kianbazza)! - Menus with a value for `autoHighlightFirst` (such as a `Select` highlighting its selected value) no longer move the highlight back to that row when they re-render with a new `onHighlightChange` function, a new `items` or `virtualItems` array, or another setting that changes identity on every render. The row is highlighted when the menu opens, or when its rows first arrive (for example `virtualItems` loaded after the menu opened), and when `autoHighlightFirst` changes; in between, the highlight stays where the keyboard or pointer moved it. A menu whose popup stays mounted while closed now highlights the row again each time it opens, and a value for `autoHighlightFirst` on a subpage's surface now highlights its row when the subpage opens.

- [#637](https://github.com/bazzalabs/ui/pull/637) [`d1dce4a`](https://github.com/bazzalabs/ui/commit/d1dce4af3c950d507bac633c4d21961afe336cde) Thanks [@kianbazza](https://github.com/kianbazza)! - Keep a data-first subpage open when the menu's `content` changes while it is open. Before, any new `content` array sent the menu back to its first page. Now the open page stays, with its search and highlight, as long as its id is still in the new content; a page whose id is gone closes, leaving the deepest page that is still there. This holds for pages that loaders added too: rows from the root's `asyncContent` (append or replace mode), from an open page's own loader, and from a data-first submenu's loader, including when the submenu's parent row re-renders. One case still closes: a page loaded by another page's loader inside a submenu, when the root `content` changes.

- [#705](https://github.com/bazzalabs/ui/pull/705) [`5a07c15`](https://github.com/bazzalabs/ui/commit/5a07c1501dbb76ff317ff65defd6933aaca4ae95) Thanks [@kianbazza](https://github.com/kianbazza)! - Arrow keys move the highlight faster in large menus whose rows are written as JSX: the menu no longer re-sorts every row by its place in the page on each key press, and keeps that order until rows move. In a 3,000-row menu, ArrowDown takes about a third of the time it did.

  When two rows share a `shortcut`, the key still selects the one that registered last. In a data-first list it now selects the later of the two mounted rows in the list's order; it used to select the one that last mounted or changed a part prop. Removing one of them now leaves the key working for the other (it used to stop working).

- [#645](https://github.com/bazzalabs/ui/pull/645) [`a5fef80`](https://github.com/bazzalabs/ui/commit/a5fef802e059506d3017a55deb05f778c013d59c) Thanks [@kianbazza](https://github.com/kianbazza)! - A data-first menu's loaders now hear a new search in the same update as its rows. While a query loader waits out its `debounce`, `useDataList().async` and `useAsyncMenuCoordinator()` report it as fetching from the render that shows the new search, instead of one render later, and typing during the wait takes one render per key. Vanilla, SWR and TanStack Query loaders, and custom `Loader` components, report the same results as before.

  The booleans on `AsyncState` (`useDataList().async`: `isLoading`, `isFetching`, `isInitialLoading`, `isRefetching`, `isAllRefetching`, and the `isStatic*` and `isQuery*` flags) are deprecated. They keep their values for one more release, while each loader's state becomes one status: idle, debouncing, loading, refreshing, settled or error. `skippedMenus` isn't deprecated.

  Two coordinator details change (`useAsyncMenuCoordinator()`):

  - `setRootReveal` still replaces the reveal until the root list publishes its own again, but `settled: true` no longer reveals results while the root loader is still loading the search: `rootReveal.settled` is only true while the menu's loaders say the root loader has settled too.
  - Each entry of `loaders` (and `root`) carries the loader's current `config`, not the one it had when it first reported.

- [#584](https://github.com/bazzalabs/ui/pull/584) [`7c7670f`](https://github.com/bazzalabs/ui/commit/7c7670f1f0944a21cb8b303f6108e63c2194c439) Thanks [@kianbazza](https://github.com/kianbazza)! - Moving the pointer from a submenu trigger toward its submenu no longer re-renders every row in the menu. Rows used to re-render each time the aim guard turned on or off, though only submenu triggers render from it.

- [#706](https://github.com/bazzalabs/ui/pull/706) [`aa943c9`](https://github.com/bazzalabs/ui/commit/aa943c962941763f55317aac7a5395cafaf76bab) Thanks [@kianbazza](https://github.com/kianbazza)! - An app's bundler can now drop the parts of other menus it doesn't use. Every component and context the package makes as it loads is marked `/* @__PURE__ */`, so a bundler leaves out the ones an app never renders, even where they share a file in `dist` with the ones it does: a Select app no longer ships DropdownMenu's checkbox items and submenus. Combobox, SuggestionMenu and ContextMenu also no longer ship the open-on-hover code, which only DropdownMenu's and Select's triggers use.

  An app rendering a typical menu of each family, bundled from `dist` with rolldown (minified, gzip):

  | App            | Before    | After    | Change    |
  | -------------- | --------- | -------- | --------- |
  | Combobox       | 101,744 B | 84,573 B | −17,171 B |
  | SuggestionMenu | 100,353 B | 85,106 B | −15,247 B |
  | Select         | 101,995 B | 88,215 B | −13,780 B |
  | CommandMenu    | 82,935 B  | 74,458 B | −8,477 B  |
  | ContextMenu    | 97,180 B  | 94,127 B | −3,053 B  |
  | DropdownMenu   | 97,733 B  | 97,891 B | +158 B    |

- [#596](https://github.com/bazzalabs/ui/pull/596) [`7d6e8fc`](https://github.com/bazzalabs/ui/commit/7d6e8fcfc2dbd0cb9d4a21dae05b8794b847b82c) Thanks [@kianbazza](https://github.com/kianbazza)! - Rows that mount together are now sorted once, and items that mount together are re-scored once, instead of once per row or item. Opening a long menu, or clearing a search that brings hundreds of rows back, used to take hundreds of milliseconds.

  Which item is highlighted changes in two cases:

  - With `filter={false}`, items that mount together highlight the first of them in `orderedItems`, not the first to register.
  - When the highlighted item registers again in one commit, for example because its `shortcut` or `keywords` changed, it stays highlighted. The highlight used to move to the first row.

  For direct users of the store (`DropdownMenuStore`, `ContextMenuStore`, `SelectStore`, `ComboboxStore`): `registerRow` and `registerItem` no longer update `state.orderedRows`, `state.filteredItems`, `state.filteredCount` or `state.highlightedId` right away. They publish at the next `flushPendingRegistrations()`, which the list calls from a layout effect, or in a microtask at the latest. `getVisibleItemIds()` and `selectByShortcut()` flush first. The store state gains a `registrationBatch` counter that re-renders the list when rows or items register outside its own commit.

- [#643](https://github.com/bazzalabs/ui/pull/643) [`e42563d`](https://github.com/bazzalabs/ui/commit/e42563d0635b3c835034314730587b839390f6f4) Thanks [@kianbazza](https://github.com/kianbazza)! - Menus (`DropdownMenu`, `ContextMenu`, `CommandMenu`, `SuggestionMenu`, `Select`, `Combobox`) decide every open and close in one place:

  - A close the root's `onOpenChange` cancels, or a controlled `open` the consumer hasn't set to `false` yet, no longer closes the open submenus or drops keyboard focus from them; a press outside the whole menu, or on its backdrop, is the root's to decide, also for its submenus, and a press on, or focus moving to, an element the menu exempts (`getDismissExemptElements`) doesn't close its submenus either. Submenus close when the menu does, whatever closed it (a press, Escape, a controlled `open`, `actionsRef.close()`), and report the menu's reason instead of `'none'`. For a controlled `open`, that's the reason of the last close the consumer was told of, whenever it sets `open` to `false` (in its handler, with `flushSync`, or in a later task); if the consumer sets it with no close asked for since the menu last opened or synced the prop, the submenus report `'none'`. A submenu inside a submenu reports the reason its submenu closed with (`'sibling-open'`, `'list-navigation'`, `'escape-key'`, …), once.
  - A press inside the menu, or on content it portals out, no longer makes a later focus-out (Tab out of the menu) report `'outside-press'`.
  - A root's `onOpenChange` that changes between renders is now called: the menu kept calling the one from its first render.
  - The engine's `closeAll` (on `ListboxContextValue`, and in the `PopupMenuProviders`, `usePopupMenuKeyboard` and `useListboxKeyboard` props), `registerSurface`'s `setOpen` there and on the contexts, the submenu context's and `SubmenuInterface`'s `setOpen` take an optional `reason` and `event`: calling code is unaffected, and a `closeAll` you supply must accept the optional reason.
  - `useListboxKeyboard` (and `usePopupMenuKeyboard`) no longer move focus back to the parent, or suppress reopening, when ArrowLeft, Ctrl+H or Escape asks a submenu to close: the submenu's consumer can cancel the close, or apply it later, and the hook can't see when it happens. The engine's submenus do it themselves once they close; a direct caller of `useListboxKeyboard` with its own `SubmenuInterface` must return focus from its submenu when it closes. ArrowLeft and Ctrl+H close a submenu without a `focusOwner` too, as Escape does.

- [#697](https://github.com/bazzalabs/ui/pull/697) [`b7ade14`](https://github.com/bazzalabs/ui/commit/b7ade14f607874ceb670dd8601a860b7c7eb1d07) Thanks [@kianbazza](https://github.com/kianbazza)! - Tidy the menu engine now that every popover menu runs on our own popup layer. Nothing a menu renders or does changes:

  - The popup placement no longer carries an unused mode that wrote the popup's position on its element. The positioner renders the position, as it already did.
  - A step a menu part always runs after your event handler, whatever that handler does, now runs once per event on an element. Where two of a part's handlers on the same element both wrapped it, it ran twice, to the same effect. On another element the event reaches, it still runs.

- [#582](https://github.com/bazzalabs/ui/pull/582) [`091e148`](https://github.com/bazzalabs/ui/commit/091e14889092fe1d6784d6c48a35d8e52a373d51) Thanks [@kianbazza](https://github.com/kianbazza)! - Typing in a menu's `Input` now re-renders only the rows whose visibility changes, for rows passed to `List` as JSX children. Every mounted item and separator used to re-render on each keystroke, even when it stayed visible or hidden. Data-first lists, and `List` children passed as a function, still re-render their visible rows on each keystroke. The store also gains `isItemVisible` and `hasSearch` selectors.

- [#625](https://github.com/bazzalabs/ui/pull/625) [`9b66eb4`](https://github.com/bazzalabs/ui/commit/9b66eb47a1eefaca157cf98d3d3abdb0a7c9bf91) Thanks [@kianbazza](https://github.com/kianbazza)! - Name menu groups in a way VoiceOver keeps announcing. With options inside `role="group"`, VoiceOver stops reading the highlighted option in every browser, so no group renders `role="group"` or `role="radiogroup"` any more: `Group`, `RadioGroup`, `CheckboxGroup` and the default data-first group containers all render `role="presentation"`, and the data-first containers drop their `aria-label`. A group with a name now renders a `hidden` copy of it, and every option in the group points `aria-describedby` at it, ahead of any ids passed to the option's own `aria-describedby`. An unlabelled group inside a labelled one, such as a `RadioGroup` inside a `Group`, keeps the outer group's name on its options.

  `Group`, `RadioGroup` and `CheckboxGroup` take a new `label` prop that sets the group's name. Without it, the group is named by its `GroupLabel`'s text, and it keeps that text after the label row unmounts, so a group that stays mounted around the rows of a windowed list keeps its options described once the label scrolls away. A group whose window opens past its label row needs `label`, since its `GroupLabel` never mounts.

  `RadioGroup` and `CheckboxGroup` no longer set `aria-disabled`; their items still do. Tests that find a group's label by its text alone, such as `getByText('Fruits')`, now find two matches.

- [#652](https://github.com/bazzalabs/ui/pull/652) [`8f7ad45`](https://github.com/bazzalabs/ui/commit/8f7ad45e40f2a4f64e4ef04312c6163a106472c5) Thanks [@kianbazza](https://github.com/kianbazza)! - Menus build submenu aim guarding and checkbox range selection only when they use them, and members that never use them ship less code: `Select`, `Combobox` and `SuggestionMenu` are about 6 KB smaller (gzip), `CommandMenu` about 3 KB, and `DropdownMenu` and `ContextMenu` about 2 KB.

  The root's `debug` prop (`showSafeTriangleArea`, `logAimGuardEvents`) now works in development builds only. A production build ignores it and leaves out the safe-triangle overlay and the aim guard's log lines.

- [#586](https://github.com/bazzalabs/ui/pull/586) [`6f1acc4`](https://github.com/bazzalabs/ui/commit/6f1acc46729f6632395dd678bad017fd10dd9279) Thanks [@kianbazza](https://github.com/kianbazza)! - A menu with a submenu no longer listens to every pointer move on the page while it's open. The pointer trail used to aim at a submenu is now recorded only while a submenu trigger is hovered, and while the pointer is on its way from the trigger to the submenu. Whether the pointer is heading for the submenu is now judged from its path across the trigger, not from its last few positions anywhere on the page. When a fast pass records only one position inside the trigger, the point where the pointer left is used as the second. When a trigger scrolls past a pointer that didn't move over it, its submenu now closes instead of staying open. Aim guard trace details are also no longer built on each pointer move unless `logAimGuardEvents` is on.

- [#667](https://github.com/bazzalabs/ui/pull/667) [`9d72d4d`](https://github.com/bazzalabs/ui/commit/9d72d4df53e33de6b0678250cf2fd121cba96516) Thanks [@kianbazza](https://github.com/kianbazza)! - `DropdownMenu`, `ContextMenu`, `CommandMenu`, `SuggestionMenu`, `Select` and `Combobox` now set up their roots through one shared setup. Nothing they render or do changes.

- [#583](https://github.com/bazzalabs/ui/pull/583) [`7a8e431`](https://github.com/bazzalabs/ui/commit/7a8e43188635ff8f9a93cf629859700919ebbe46) Thanks [@kianbazza](https://github.com/kianbazza)! - Menu rows look up their `data-first`, `data-last`, `data-first-group`, `data-last-group`, `data-first-in-group` and `data-last-in-group` state instead of scanning every mounted row. The positions are worked out once each time the row order changes, so a store update in a long menu no longer costs time proportional to the square of its row count.

- [#585](https://github.com/bazzalabs/ui/pull/585) [`fcf806c`](https://github.com/bazzalabs/ui/commit/fcf806c8b2772c3785025e6fae2b257a0b6e2c76) Thanks [@kianbazza](https://github.com/kianbazza)! - Measuring row widths for `--row-width` now forces one layout per batch of rows instead of one per row. Each batch applies the measuring styles to every row, reads every width, then restores the styles. Measurement also no longer calls `getComputedStyle` for each row when its debug logging is off.

- [#660](https://github.com/bazzalabs/ui/pull/660) [`5544122`](https://github.com/bazzalabs/ui/commit/554412227a69466275b39968cbdc741871df607f) Thanks [@kianbazza](https://github.com/kianbazza)! - Every menu now does the same cleanup when its popup's close completes. `Select` and `Combobox` now reset their List's row width (`measureRowWidth`) and go back from an open subpage to the root page when the close completes, as the other menus do; before, a kept-mounted `Select` reopened on the subpage it closed on. `SuggestionMenu` now runs the same search step too: its search is its query, which stays as it is. A List with `measureRowWidth` in a kept-mounted popup (`keepMounted`) now measures its rows again each time the popup opens again, so `--row-width` is set after a reopen; before, it stayed unset after the first close in every menu but `Select` and `Combobox`, which now reset it too. `onOpenChangeComplete` still runs once, after the cleanup.

- [#701](https://github.com/bazzalabs/ui/pull/701) [`ccbfd60`](https://github.com/bazzalabs/ui/commit/ccbfd60537e66027a88114839f5c19263db2bd79) Thanks [@kianbazza](https://github.com/kianbazza)! - A modal menu closed by a press on the page keeps its cover until that press is over, so the press's click lands on the cover. Inside a modal Base UI `Dialog`, that press closes the menu alone, as it did before the menus moved onto our own popup layer.

- [#655](https://github.com/bazzalabs/ui/pull/655) [`4684a04`](https://github.com/bazzalabs/ui/commit/4684a0432739e6b72f21b1496ba17d2d8f03cbfc) Thanks [@kianbazza](https://github.com/kianbazza)! - A menu root's `setDisabled()` now takes effect at once: calling `setDisabled(true)` and then asking the root to open in the same handler is refused. Before, the open went through until the root rendered again.

- [#644](https://github.com/bazzalabs/ui/pull/644) [`daef0e1`](https://github.com/bazzalabs/ui/commit/daef0e12223c0cf30172e208df686257047685bb) Thanks [@kianbazza](https://github.com/kianbazza)! - A menu's open state is its store's alone: a controlled `open` that the consumer applies on its next render, in a transition, or from an external store now behaves as an uncontrolled one does.

  - A submenu with a controlled `open` (`DropdownMenu.Submenu`, `ContextMenu.Submenu`):
    - the pointer heading for it holds the aim guard while its prop follows, as it does for an uncontrolled submenu, instead of letting the rows it crosses take the highlight;
    - ArrowRight that opens it moves focus into it once it opens;
    - a change taken back before the prop arrives reaches `onOpenChange` (the pointer leaving after a hover asked to open it reports the close), so the submenu doesn't open after the pointer has gone;
    - a close the consumer hasn't applied leaves it open, as its prop says: a hover doesn't ask to open it again, and a sibling's highlight asks to close it again;
    - an open the consumer took but hasn't applied is taken back (`onOpenChange(false)`) when the pointer aiming at it moves on without reaching it, so a late prop doesn't open it beside another row.
  - A controlled menu opened by touch (`Select`, `DropdownMenu`, `ContextMenu`, a submenu) records it when its prop applies the open, so `Select` anchors instead of aligning the selected item, and scroll arrows behave as they do for an uncontrolled one.
  - A change Base UI started (Escape, an outside press, a trigger press) that doesn't go through, because the root's `onOpenChange` cancels it or the menu refuses it (a disabled menu, an exempt element), is canceled for Base UI too, which then skips its own handling of the event: Escape isn't `preventDefault()`ed.
  - A `Combobox` close its consumer cancels no longer freezes the list's filtering.
  - `onOpenChange` isn't called for a change that changes nothing (closing a menu that's closed, with nothing pending), or for the same change asked again in the same task or for the same event (two listeners of one key), as `SuggestionMenu` already did.
  - A submenu's `suppressAutoOpenRef` set to `false` clears the suppression again. A write made while no trigger is mounted is kept for the trigger, and applies only if the trigger mounts highlighted, as before: one that mounts unhighlighted ends it, as losing the highlight does.

- [#641](https://github.com/bazzalabs/ui/pull/641) [`0138aa0`](https://github.com/bazzalabs/ui/commit/0138aa05068768864d072f327f1626a8088c4dc4) Thanks [@kianbazza](https://github.com/kianbazza)! - A submenu no longer closes under the pointer when the pointer enters its popup during the close delay without moving. An `onPointerEnter` or `onPointerMove` passed to a submenu's `Popup` no longer replaces the menu's own handling: the submenu still notices the pointer arriving, the rows of the parent menu stop being held for the aim guard, and your handler runs once after it. When the pointer turns back toward a submenu that is about to close, or misses it while aiming, the time it has to reach the popup now starts again.

- [#640](https://github.com/bazzalabs/ui/pull/640) [`2370285`](https://github.com/bazzalabs/ui/commit/23702857dcd92c823ab5f99c80770a03f6344976) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix several submenu timing cases:

  - Moving the pointer off a closed submenu trigger no longer starts a close timer that could close a submenu you then opened with ArrowRight.
  - ArrowRight during a submenu's close delay now cancels the close.
  - A submenu whose popup stays mounted while closed (`keepMounted`, or an exit animation) no longer reopens when the pointer later moves toward it.
  - Moving back onto an open submenu trigger no longer starts an open timer that could reopen a submenu you had just closed with a press.
  - With `openOnHighlight` off, aiming back at a submenu's popup during its close delay now cancels the close.
  - ArrowRight on a submenu held closed by a controlled `open` no longer moves keyboard focus into it, so arrow keys keep working in the parent menu.

- [#658](https://github.com/bazzalabs/ui/pull/658) [`353dc86`](https://github.com/bazzalabs/ui/commit/353dc867da25bd82860c414a4c2d8dd0e8d8b8b2) Thanks [@kianbazza](https://github.com/kianbazza)! - Menu parts read a popup's subpages (which page is open, and how to go back) from the menu itself instead of `SubpageStackContext` and `SubpageContext`. Both contexts are still provided with the same values. If you render your own `SubpageStackContext.Provider` or `SubpageContext.Provider` inside a menu, your own code still reads its value, but the menu's subpage triggers, back parts and surfaces below it no longer navigate or show pages through it.

- [#657](https://github.com/bazzalabs/ui/pull/657) [`be95570`](https://github.com/bazzalabs/ui/commit/be955701a724f749fb275734f802cefaf46701e1) Thanks [@kianbazza](https://github.com/kianbazza)! - Menu parts read which surface they're in, and queue their row width measurements, through the menu itself instead of `SurfaceContext`, `PopupSurfaceIdContext` and `RowWidthContext`. Those contexts are still provided with the same values. If you render your own `SurfaceContext.Provider` or `RowWidthContext.Provider` inside a menu, your own code still reads its value, but the menu's rows below it no longer register in its store or measure through it.

- [#656](https://github.com/bazzalabs/ui/pull/656) [`1996b0f`](https://github.com/bazzalabs/ui/commit/1996b0fb7d4cd8de9482682ee059e055227fb450) Thanks [@kianbazza](https://github.com/kianbazza)! - Menu parts read their menu's settings (`disabled`, selection, tab and positioning settings) from the menu itself instead of from `PopupMenuContext` and the `*StoreContext` contexts. Those contexts are still provided with the same values. If you render your own `PopupMenuContext.Provider` or `*StoreContext.Provider` inside a menu, your own code still reads its value, but it no longer changes how the menu's parts below it behave.

- [#651](https://github.com/bazzalabs/ui/pull/651) [`f3efd8b`](https://github.com/bazzalabs/ui/commit/f3efd8b778cba9ce161da2c581b32264d712ddd3) Thanks [@kianbazza](https://github.com/kianbazza)! - `@bazza-ui/react` now declares `"sideEffects": false`: importing any of its modules does nothing outside it, so a bundler may drop the modules an app never uses. No module ran anything on import, so nothing changes at runtime.

- [#702](https://github.com/bazzalabs/ui/pull/702) [`7ca16fb`](https://github.com/bazzalabs/ui/commit/7ca16fb319fd2e30f9b1b1e87bfbf7432e1fdc28) Thanks [@kianbazza](https://github.com/kianbazza)! - Event handlers on `DropdownMenu.Trigger`, `Select.Trigger` and `ContextMenu.Trigger` now type `event.preventBaseUIHandler()`. Calling it already skipped the trigger's own handling; TypeScript rejected the call. Event handlers on `Select.Positioner` and `Combobox.Positioner` keep typing it, now that the positioners are ours rather than Base UI's.

## 0.1.0-canary.18

### Minor Changes

- [#602](https://github.com/bazzalabs/ui/pull/602) [`8deecbb`](https://github.com/bazzalabs/ui/commit/8deecbb58c024db1cdd1b71059b6c1a52e4f6d82) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `forceOrderMinScore` to data-first node defs (items, link items, tree items, radio and checkbox items, submenus, subpages). A row whose search score is below it sorts by score, as if it had no `forceOrder`, and still shows. Use it to lead with a row only when it matches well: with `forceOrder: -1, forceOrderMinScore: 0.5`, a "System" theme option leads for "sys" but no longer outranks "Settle" for "sett". `forceScore`, when set, is the score compared. Without it, `forceOrder` applies to every match as before.

### Patch Changes

- [#601](https://github.com/bazzalabs/ui/pull/601) [`150bf4a`](https://github.com/bazzalabs/ui/commit/150bf4ab8cacb676a3de08a67fa70483f3670afc) Thanks [@kianbazza](https://github.com/kianbazza)! - Data-first surfaces now use their `filter` prop. A custom `filter` scores rows in search and deep search, with `forceScore` still taking precedence, where before every data-first search used `commandScore`. `filter={false}` turns filtering off: the surface shows its rows as it does with no search, which suits `content` you filter yourself or a query loader that filters on the server.

## 0.1.0-canary.17

### Minor Changes

- [#527](https://github.com/bazzalabs/ui/pull/527) [`cc5d8dd`](https://github.com/bazzalabs/ui/commit/cc5d8dd97fe27d9c1fe8285e68a4b7c9994a69ec) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `asyncContentMode` to data-first surfaces. With `'append'`, rows from `asyncContent` are added after `content` instead of replacing it, and local rows stay ahead of loaded ones while searching. A loaded row with the same Resolved ID as a local row is dropped so the local row wins, and a loaded group with the same ID as a local group adds its new rows to that group. The default, `'replace'`, keeps today's behaviour.

- [#528](https://github.com/bazzalabs/ui/pull/528) [`cea81b3`](https://github.com/bazzalabs/ui/commit/cea81b3eefd4cdd09418853f02e16755cecbf930) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `asyncContentReveal` to data-first surfaces. `'stream'` (the default) shows rows from `asyncContent` as soon as they load. `'block'` waits until the loader has finished for the current search and then shows everything at once; while a new search loads, the previous list stays on screen unchanged, without the loading state. `Empty` now waits until the surface's `asyncContent` has finished for the current search, so "no results" no longer shows while a refetch still holds the previous search's rows.

- [#504](https://github.com/bazzalabs/ui/pull/504) [`ae86a2f`](https://github.com/bazzalabs/ui/commit/ae86a2fb9999592077a84727ebb2d32a5633c41d) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `CheckboxGroupDef` (`kind: 'checkbox-group'`) to the data-first API of the dropdown menu, context menu, and command menu, with `defineCheckboxGroup`, `CheckboxGroupRenderParams`, and a `checkboxGroupSearchBehavior` deep-search option that works like `radioGroupSearchBehavior`.

- [#503](https://github.com/bazzalabs/ui/pull/503) [`ac064f9`](https://github.com/bazzalabs/ui/commit/ac064f9badbb8cbdc5537a7878487d33dd34e420) Thanks [@kianbazza](https://github.com/kianbazza)! - Add the `CheckboxGroup` part and the headless `CheckboxGroupValue` provider to the dropdown menu, context menu, and command menu. A checkbox group owns the checked state of the `CheckboxItem` parts inside it as one array of values and reports every change through a single `onValueChange`.

- [#506](https://github.com/bazzalabs/ui/pull/506) [`171a20f`](https://github.com/bazzalabs/ui/commit/171a20fcb43ca50ac3d0dab92449f7652b5a37d7) Thanks [@kianbazza](https://github.com/kianbazza)! - Render data-first checkbox groups in lists, submenus, subpages, and deep-search results. Rows inside a `CheckboxGroupDef` read their checked state from the group automatically, so a custom `render` only needs to shape the container.

- [#508](https://github.com/bazzalabs/ui/pull/508) [`b1bfc02`](https://github.com/bazzalabs/ui/commit/b1bfc02c7493f7b453438fc321d4ee256f2cc1f1) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `rangeSelection`, `dragSelection`, and `getAriaSelectionText` props to the dropdown menu, context menu, and command menu roots, the `'range-selection'` and `'drag-selection'` change reasons, and a `data-pending` attribute on `CheckboxItem` for rows whose previewed checked state differs from the committed one. The gestures themselves land in follow-up changes.

- [#510](https://github.com/bazzalabs/ui/pull/510) [`a5437c7`](https://github.com/bazzalabs/ui/commit/a5437c777d4009be52d5271489e996c3b82296d8) Thanks [@kianbazza](https://github.com/kianbazza)! - Add drag selection to the dropdown menu, context menu, and command menu. Set `dragSelection="keep"` or `dragSelection="rubber-band"` on the root, then press a checkbox item with a mouse or pen and drag across others to set them all to the pressed item's new state. Rows preview while dragging (`data-pending`) and commit once on release; Escape cancels.

- [#512](https://github.com/bazzalabs/ui/pull/512) [`8d6ef8c`](https://github.com/bazzalabs/ui/commit/8d6ef8c09ab8f9c9cab287689b8dd4f2d47c4a40) Thanks [@kianbazza](https://github.com/kianbazza)! - Hold Shift while moving the highlight with the arrow keys, Home, or End to preview a span of checkbox items; releasing Shift commits it as one change. Escape cancels. This is the keyboard form of drag selection and follows the root's `rangeSelection` prop.

- [#529](https://github.com/bazzalabs/ui/pull/529) [`070dc1e`](https://github.com/bazzalabs/ui/commit/070dc1ea940e421427393c09c7022f057bc1af53) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `debounce` to query loaders (`createQueryLoader`, `createSWRQueryLoader`, `createVanillaQueryLoader`). The loader receives the search only after it stops changing for that many milliseconds, and counts as fetching while it waits, so the menu doesn't show "no results" or treat the search as finished too early.

- [#509](https://github.com/bazzalabs/ui/pull/509) [`77f15eb`](https://github.com/bazzalabs/ui/commit/77f15eb31747366a8470965545272db9ef4e5cd5) Thanks [@kianbazza](https://github.com/kianbazza)! - Add range selection to the dropdown menu, context menu, and command menu: shift-click a checkbox item, or press Shift+Enter on the highlighted one, to set every checkbox item between it and the last one you interacted with to the same state. On by default; turn it off with `rangeSelection={false}` on the root. A range never closes the menu.

- [#513](https://github.com/bazzalabs/ui/pull/513) [`fd34cae`](https://github.com/bazzalabs/ui/commit/fd34cae57d08ef2f4ea1ed39bf389e00c57cc270) Thanks [@kianbazza](https://github.com/kianbazza)! - Menus announce range and drag selection commits to screen readers ("3 items checked") through a built-in polite status region. Override the text with the root's `getAriaSelectionText(count, checked)` for localization.

- [#534](https://github.com/bazzalabs/ui/pull/534) [`a2035b5`](https://github.com/bazzalabs/ui/commit/a2035b52f70fb7a324517b54a0a182b33ab58b05) Thanks [@kianbazza](https://github.com/kianbazza)! - `SuggestionMenu` anchors the popup to the host's text. `anchor` is a function returning a `DOMRect`, measured again whenever the page or the field scrolls, so the popup follows the text. A new position is computed only when the rect changes, and returning `null` keeps the last position. `SuggestionMenu.Positioner` places the popup below and aligned to the start by default. If there's no room below, it opens above, and it stays on that side until it closes instead of flipping while the user types. It never moves beside the anchor, where it would cover the text.

- [#533](https://github.com/bazzalabs/ui/pull/533) [`0a7cd71`](https://github.com/bazzalabs/ui/commit/0a7cd711965fe7e2c84de9530614781e08ebd1c5) Thanks [@kianbazza](https://github.com/kianbazza)! - `SuggestionMenu` gives the host input the right ARIA while open. An `<input>` becomes a combobox. A `<textarea>` or contenteditable keeps its textbox role and gets no `aria-expanded`. The host's own attributes come back when the menu closes. `aria-activedescendant` follows the highlight only after the user moves it with the keyboard, so screen readers keep reading what's typed. A status region announces the count of settled results and the row Enter would choose (for example "5 results, first: Alice Smith"); format it with the new `getAriaResultsText` prop.

- [#532](https://github.com/bazzalabs/ui/pull/532) [`bd83e7b`](https://github.com/bazzalabs/ui/commit/bd83e7bf09042ccc491f6008be5d24fd935ef658) Thanks [@kianbazza](https://github.com/kianbazza)! - `SuggestionMenu` handles the keyboard from the host input. Pass key presses to `handle.handleKeyDown(event)`: while the menu is open, ↑/↓, Ctrl+N/P and Home/End move the highlight, Enter chooses the highlighted row, and Escape closes the menu without closing an enclosing dialog. It returns `true` when the menu used the key. Tab, caret keys, typing, modified keys and keys pressed during IME composition stay with the input. The menu closes when the input loses focus, but not when focus moves into the menu or the window loses focus, and pressing inside the menu keeps focus in the input.

- [#535](https://github.com/bazzalabs/ui/pull/535) [`74af92f`](https://github.com/bazzalabs/ui/commit/74af92fa901f0f2be26cdf054c80bc024d5369a1) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `noResults` to `SuggestionMenu.Root`. With `'empty'` (the default) the menu stays open and shows `Empty` when nothing matches, and Enter reaches the host input. With `'close'` the menu closes once every search for the query has finished empty (reason `'no-results'`), before the empty popup is painted. An `update()` with the same query leaves it closed, for example when only the caret moved. An `update()` with any other query searches again. `SuggestionMenu.useAsyncMenuCoordinator` is available for showing a "searching…" indicator while results refetch.

- [#536](https://github.com/bazzalabs/ui/pull/536) [`7265a98`](https://github.com/bazzalabs/ui/commit/7265a981ef315e4878743339f13f46ab76a61fe8) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `SuggestionMenu.attachTextTrigger(menu, field, { triggers })` and its React hook `SuggestionMenu.useTextTrigger(menu, { triggers })`, which make an `<input>` or `<textarea>` a suggestion menu host with no other code.

  - Typing a trigger such as `@` opens the menu with the text after it as the query.
  - The popup is anchored at the trigger character, laid out with the field's own font and wrapping, and it follows the field when it scrolls.
  - Keys the menu uses are forwarded to it and go no further, so an app's own Enter handler doesn't also run.
  - After Escape, or once a row is chosen, the menu stays closed until the trigger is typed again.
  - A handle shared by several fields follows the one with focus.
  - Each trigger can allow spaces, require the start of a line, or wait for a minimum query length.
  - The payload is the match, with the `from`–`to` range to replace when a row is chosen. It's readable as `menu.payload`, alongside the new `menu.query`.

- [#531](https://github.com/bazzalabs/ui/pull/531) [`7656130`](https://github.com/bazzalabs/ui/commit/765613013fe54ffc7f2c3523f6ad889bb046becc) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `SuggestionMenu` (`@bazza-ui/react/suggestion-menu`), a menu for `/` commands, `@` mentions and `:` emoji typed into an editor or text field. A handle created with `SuggestionMenu.createHandle()` connects the menu to its host input: the host attaches itself with `attach()`, opens or updates the menu with `update({ query, anchor, payload })` and closes it with `close()`, including from non-React editor code. DOM focus stays in the host input, the menu is never modal, and pressing the host input doesn't dismiss it.

- [#530](https://github.com/bazzalabs/ui/pull/530) [`3ed70f5`](https://github.com/bazzalabs/ui/commit/3ed70f506d99bee0be0635433612d1035e9be476) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `keepPreviousData` to `createVanillaQueryLoader`. When enabled, the last results stay on screen while the next search loads, reported as a background refetch so `Loading` doesn't flash. The vanilla query loader also reports a new search as loading from the first render after it changes, instead of one render later.

### Patch Changes

- [#569](https://github.com/bazzalabs/ui/pull/569) [`25cc2bc`](https://github.com/bazzalabs/ui/commit/25cc2bcf0d05df1b3769dbc81ccd832e1606368a) Thanks [@kianbazza](https://github.com/kianbazza)! - Build with `tsdown` instead of `tsup`.

  - Fixes the CommonJS entry points of `@bazza-ui/react`. `require('@bazza-ui/react/dropdown-menu')` and six other subpaths threw `SyntaxError: Unexpected token ','` because a shared chunk did not parse.
  - `@bazza-ui/react` no longer ships `.d.cts` files. Types still resolve through the same `.d.ts` files for both `import` and `require`.
  - `@bazza-ui/filters/tanstack-table` now also exports the `CreateTSTColumns` type, the parameter type of `createTSTColumns`.
  - The published JavaScript is smaller. Runtime exports are unchanged.

- [#540](https://github.com/bazzalabs/ui/pull/540) [`50cb8aa`](https://github.com/bazzalabs/ui/commit/50cb8aa695f5e052c34244666a5aecf5dcab1b39) Thanks [@kianbazza](https://github.com/kianbazza)! - `Combobox.Clear` is now hidden (or disabled, with `keepMounted`) when a single-value combobox has no selection. It treated the empty `null` value as a selection before.

- [#567](https://github.com/bazzalabs/ui/pull/567) [`0190a86`](https://github.com/bazzalabs/ui/commit/0190a864f4caa13807876e1044212f67cda494e2) Thanks [@kianbazza](https://github.com/kianbazza)! - `Combobox.Positioner` now applies its `render` prop when `layout="input-embedded"`. It was ignored before.

- [#539](https://github.com/bazzalabs/ui/pull/539) [`1222f8c`](https://github.com/bazzalabs/ui/commit/1222f8c9ed39be57b235aa2e0d28f07dd2576b82) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix a crash when a menu search contains `^`, a backtick, or already-decomposed accented text. `^` and backtick now match literally instead of being folded away; other diacritic folding is unchanged.

- [#541](https://github.com/bazzalabs/ui/pull/541) [`1ab4808`](https://github.com/bazzalabs/ui/commit/1ab4808c19ef5d152e26c67bbbb4933a2be72f2e) Thanks [@kianbazza](https://github.com/kianbazza)! - `ContextMenu.Root` now calls `onOpenChange` with the `'trigger-context-menu'` reason and the native `contextmenu` or `touchstart` event when the menu opens from a right-click or long-press. It reported `'none'` with a placeholder event before.

- [#578](https://github.com/bazzalabs/ui/pull/578) [`09b825a`](https://github.com/bazzalabs/ui/commit/09b825a2df932ec4d6305fb3066be4e4b23def3c) Thanks [@kianbazza](https://github.com/kianbazza)! - Menus with a controlled `open` prop now highlight the first row when they open and after each search, and the command menu hotkey closes a menu that was opened through the prop.

- [#511](https://github.com/bazzalabs/ui/pull/511) [`59efdf4`](https://github.com/bazzalabs/ui/commit/59efdf4f8f5ab5986a87032f8c936d2200ceb391) Thanks [@kianbazza](https://github.com/kianbazza)! - Drag selection now auto-scrolls the list when the pointer nears or passes its top or bottom edge, so a drag can reach rows that are not on screen.

- [#514](https://github.com/bazzalabs/ui/pull/514) [`8a7cd70`](https://github.com/bazzalabs/ui/commit/8a7cd70678b4852103c07bd1a5ed30f33d187374) Thanks [@kianbazza](https://github.com/kianbazza)! - Toggling a checkbox item through its indicator (`CheckboxItemIndicator`'s `state.toggle()`) now sets the range selection anchor, so a later shift-click ranges from that item.

- [#523](https://github.com/bazzalabs/ui/pull/523) [`92897ca`](https://github.com/bazzalabs/ui/commit/92897caf8cc7af78eb1fa9ddc1e34d62c960d9a8) Thanks [@kianbazza](https://github.com/kianbazza)! - Data-first menus keep the highlighted row when their rows change without the search changing, for example when async results arrive or a loader refetches. The highlight still moves to the first row when the search changes, or when the highlighted row disappears or becomes disabled.

- [#563](https://github.com/bazzalabs/ui/pull/563) [`8a199f1`](https://github.com/bazzalabs/ui/commit/8a199f1551305e06718167096e199eb3ee44950a) Thanks [@kianbazza](https://github.com/kianbazza)! - Menu positioners now always render `data-align`. Previously it was only present for `align="list-start"` on a horizontal side; `align="start"`, `"center"` and `"end"`, the defaults, and `list-start` on a vertical side rendered no `data-align` at all.

- [#567](https://github.com/bazzalabs/ui/pull/567) [`0190a86`](https://github.com/bazzalabs/ui/commit/0190a864f4caa13807876e1044212f67cda494e2) Thanks [@kianbazza](https://github.com/kianbazza)! - `VideoPlayer.VolumeSlider`, `VideoPlayer.SeekSlider`, `VideoPlayer.SeekSliderTrack`, `VideoPlayer.SeekSliderProgress` and `VideoPlayer.SeekSliderThumb` now pass their other props (such as `className`, `disabled` and `data-*` attributes) to the element when a `render` function is given. They were dropped before.

## 0.1.0-canary.16

### Patch Changes

- [#516](https://github.com/bazzalabs/ui/pull/516) [`bbfedea`](https://github.com/bazzalabs/ui/commit/bbfedea65e831639891c6cf97122a514f812f5bb) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix function `className` and `style` props being ignored on most parts. Parts such as `Select.Trigger`, `Select.Item`, `Combobox.Input`, `DropdownMenu.Item`, `Kbd.Root` and the rest of the menu parts now call the function with the part's state and apply the result. Before, the function reached the DOM as-is: the element got no class and React logged a warning, and a function `style` threw in development. Positioners, `Backdrop`, `ContextMenu.Trigger` and the video player sliders no longer silently drop a function `style` when adding their own styles. `SeekSlider` also keeps its CSS variables when given a `style`.

## 0.1.0-canary.15

### Minor Changes

- [#495](https://github.com/bazzalabs/ui/pull/495) [`c32178f`](https://github.com/bazzalabs/ui/commit/c32178f6f55e5825436349e103c7f895dd833277) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `disabledBranchBehavior` to `DeepSearchConfig` (`'exclude' | 'inherit'`, default `'exclude'`) for choosing how descendants of a disabled submenu or subpage participate in deep search. By default they are left out of results while the disabled trigger still appears; `'inherit'` shows them as disabled, non-selectable deep results instead. An explicit `includeInDeepSearch` on the branch def always takes precedence.

### Patch Changes

- [#494](https://github.com/bazzalabs/ui/pull/494) [`463dec9`](https://github.com/bazzalabs/ui/commit/463dec9ab3a87ecbb46c79df1cc287799b712cca) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix deep search surfacing descendants of a `disabled` submenu or subpage as enabled, selectable rows. A deep-search result now inherits `disabled` from its nearest disabled submenu/subpage ancestor, so it renders disabled, is skipped by keyboard navigation, and does not fire `onSelect` — matching the branch's own behaviour under pointer and keyboard navigation.

## 0.1.0-canary.14

### Minor Changes

- [#489](https://github.com/bazzalabs/ui/pull/489) [`da59657`](https://github.com/bazzalabs/ui/commit/da5965701357c9e07cf8f20adf6fb497db6128e8) Thanks [@kianbazza](https://github.com/kianbazza)! - Add the `LinkItem` part to the dropdown menu, context menu, and command menu. It renders an `<a>` element that navigates on click, Enter, or shortcut, keeps native modifier-click behaviour, and defaults `closeOnClick` to `false`. The data-first API gains a matching `LinkItemDef` (`kind: 'link-item'`) with `LinkItemRenderParams`.

## 0.1.0-canary.13

### Patch Changes

- [#487](https://github.com/bazzalabs/ui/pull/487) [`325af24`](https://github.com/bazzalabs/ui/commit/325af249a6732c8b260c7854586f748477acfb98) Thanks [@kianbazza](https://github.com/kianbazza)! - Bump `@base-ui/react` to `1.8.0` and `@base-ui/utils` to `0.4.0`.

## 0.1.0-canary.12

### Patch Changes

- [#485](https://github.com/bazzalabs/ui/pull/485) [`bf6f6fe`](https://github.com/bazzalabs/ui/commit/bf6f6fee099fa7815bc01a326f4d6c04c35b3089) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix `SubmenuTrigger` still opening its submenu on a raw click when `disabled`. The `disabled` state is now forwarded to the underlying `Popover.Trigger` so Base UI's click guard applies.

## 0.1.0-canary.11

### Minor Changes

- [#480](https://github.com/bazzalabs/ui/pull/480) [`a34d5b3`](https://github.com/bazzalabs/ui/commit/a34d5b3a5d2ae61aad3c5f9c4b89abea978a981d) Thanks [@kianbazza](https://github.com/kianbazza)! - `Select.Trigger` now accepts `openOnHover`, `delay`, and `closeDelay` for parity with `DropdownMenu.Trigger`, forwarding them to the underlying Base UI `Popover.Trigger`.

### Patch Changes

- [#481](https://github.com/bazzalabs/ui/pull/481) [`eb3fd0f`](https://github.com/bazzalabs/ui/commit/eb3fd0feb68881e9f58c608ed73efd2a0a04bd0c) Thanks [@kianbazza](https://github.com/kianbazza)! - `DropdownMenu.Trigger`'s hover `delay` now defaults to 100ms at runtime, as documented. Previously the prop was forwarded as `undefined`, so Base UI's 300ms default applied.

## 0.1.0-canary.10

### Minor Changes

- [#478](https://github.com/bazzalabs/ui/pull/478) [`cf4eb2b`](https://github.com/bazzalabs/ui/commit/cf4eb2b8d729afcf3f02225e03df4ce1b8692b72) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** Data-first async loaders are now keyed by the branch's Resolved ID, so two branches with the same `value` but different `id`s load independently; the root surface's `asyncContent` loader is exposed as `coordinator.root` instead of a `"__root__"` entry in `loaders`. `AsyncState.skippedMenus` entries are now `{ kind: 'root' } | { kind: 'branch', id }`. Deep-search deduplication keys on Resolved ID, so a custom `getResolvedId` that distinguishes same-value rows keeps both.

- [#431](https://github.com/bazzalabs/ui/pull/431) [`43169af`](https://github.com/bazzalabs/ui/commit/43169afb312f3b0b4fee588e0caaf482654c59c4) Thanks [@kianbazza](https://github.com/kianbazza)! - Add the `value` prop to the menu `CheckboxItem` part. Like `Item`, it sets the unique value used for search filtering; when omitted, the value is inferred from textContent as before.

- [#453](https://github.com/bazzalabs/ui/pull/453) [`8625605`](https://github.com/bazzalabs/ui/commit/86256057a28f4a027bcf5b7929c65d3c564952d3) Thanks [@kianbazza](https://github.com/kianbazza)! - Display group, radio-group, and separator nodes now carry their resolved menu node as `node`, with authored facts available at `node.def` and canonical identity at `node.id`. The old `group`, `radioGroup`, `separator`, and `resolvedNode` fields have been removed.

- [#452](https://github.com/bazzalabs/ui/pull/452) [`4bdb5e4`](https://github.com/bazzalabs/ui/commit/4bdb5e460c34940ca28373e25887d812984fbb7a) Thanks [@kianbazza](https://github.com/kianbazza)! - Display rows now expose a resolved `PopupMenuNode` on `node`, including its canonical `id` and authored definition at `node.def`. Rows have a `kind: 'row'` discriminant, and `compositeId` is removed in favor of `node.id`.

- [#454](https://github.com/bazzalabs/ui/pull/454) [`dff28b8`](https://github.com/bazzalabs/ui/commit/dff28b8952298afb741badc8c5ad87be78db1501) Thanks [@kianbazza](https://github.com/kianbazza)! - `DisplaySubpageNode.node` is now the resolved `PopupMenuNode`, with the authored definition available at `node.def`.

- [#445](https://github.com/bazzalabs/ui/pull/445) [`94e6d35`](https://github.com/bazzalabs/ui/commit/94e6d3551489b82ccbcf7e736e1a947ab21dfb01) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `DropdownMenu.Node`/`DropdownMenu.NodeDef` (and ContextMenu/CommandMenu equivalents) as pure aliases of the canonical resolved-node types. `Surface` `content` now accepts resolved nodes (`Node[]`) as well as defs.

- [#410](https://github.com/bazzalabs/ui/pull/410) [`f0665b3`](https://github.com/bazzalabs/ui/commit/f0665b3c7a315fbcbac5b40e0f6f91d5e6aa8e0e) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `data-first` and `data-last` attributes to the menu `GroupLabel` part, marking a label that is the first or last row in the list. `data-first` resolves from `GroupValue` `positional.first` with a fallback to the store's row order, so it stays correct in virtualized lists where DOM order doesn't match list order. `data-last` comes only from `positional.last`, since the store can only report whether the _group_ is the last row and a label is always followed by its own items.

- [#393](https://github.com/bazzalabs/ui/pull/393) [`faae4e4`](https://github.com/bazzalabs/ui/commit/faae4e42ec64e0511bc2ec9111e73fd99fe3361b) Thanks [@kianbazza](https://github.com/kianbazza)! - Add headless `GroupValue` provider (dropdown-menu, context-menu) and allow group/positional context to override store-derived positional data attributes — enables correct `data-first-in-group`-family attributes on rows in virtualized lists.

- [#444](https://github.com/bazzalabs/ui/pull/444) [`4f1e6b9`](https://github.com/bazzalabs/ui/commit/4f1e6b9e6575a158d4ab388f16596c041c13b04b) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** `onHighlightChange` on `DropdownMenu.Root`, `ContextMenu.Root`, and `Submenu` is now `(id, node, index, eventDetails)` — `id` remains first for both JSX and data-first rows, while `node` is second as nullable enrichment. `node` is the resolved menu node carrying the highlighted id, looked up in the menu's data-first tree (`null` when the highlight clears or when no data-first node carries that id — e.g. JSX-defined rows; a JSX row that deliberately shares an id with a data-first node yields that node). `Select`/`Combobox` signatures are unchanged. Migration: `(id, index) => …` → `(id, node, index) => …`.

- [#466](https://github.com/bazzalabs/ui/pull/466) [`e874f33`](https://github.com/bazzalabs/ui/commit/e874f33de2587ba199bb88a046a64393265a302e) Thanks [@kianbazza](https://github.com/kianbazza)! - Rename the `@bazza-ui/react/adapters` subpath to `@bazza-ui/react/loaders`. The optional `QueryDependentLoaderConfig` type is now `QueryLoaderConfig`; update imports accordingly.

- [#449](https://github.com/bazzalabs/ui/pull/449) [`266514f`](https://github.com/bazzalabs/ui/commit/266514f31b9cc362551053ea036c106eb0e4a1c0) Thanks [@kianbazza](https://github.com/kianbazza)! - Breaking change for direct consumers of the `@bazza-ui/react/internal/popup-menu` subpath: the barrel now exports only the surface consumed by the public menu families plus the resolved-node model (`PopupMenuNode`, `MenuTreeResolver`, `GetRowIdFn`, `defaultGetRowId`, `isPopupMenuNode`, …) and the deprecated navigation helpers. Roughly 110 previously re-exported symbols are gone — including most raw context objects and provider internals, un-prefixed data-attribute maps superseded by family-prefixed re-exports, deep-search scoring/traversal internals, aim-guard/mouse-trail/debug plumbing, tree and subpage internals, and several hook parameter/return types. If you imported one of these from the internal subpath, import the equivalent from the public family entries (`@bazza-ui/react/dropdown-menu`, …) instead, or treat it as internal.

- [#450](https://github.com/bazzalabs/ui/pull/450) [`41e911f`](https://github.com/bazzalabs/ui/commit/41e911f5586c7834d6afaa7bfed76fe1313d5d56) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** `PopupMenuNode.segment` is now `PopupMenuNode.pathSegment`, a node's own component of its definition path; it equals the row id only when the def carries an explicit `id`. Custom `getRowId` implementations reading `node.segment` must update.

  The internal directory rename (`resolve/` → `menu-tree/`) is not public surface — the `@bazza-ui/react/internal/popup-menu` barrel exports the same symbol names from the same subpath.

- [#475](https://github.com/bazzalabs/ui/pull/475) [`d4c39bd`](https://github.com/bazzalabs/ui/commit/d4c39bd58ccbb76a19fe715436be8c9fde445921) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** The data-first display pipeline now walks Menu Nodes: `ScoredNode.node` is a `PopupMenuNode` (read authored fields via `node.def`), and `BreadcrumbNode` gains `menuNode` (its `node`, `value`, and `id` are unchanged). Passing a raw def anywhere the engine expects a Menu Node is no longer possible; the internal `resolveDetachedNode` helper is removed.

- [#414](https://github.com/bazzalabs/ui/pull/414) [`4a92bd4`](https://github.com/bazzalabs/ui/commit/4a92bd44572881de14841c85525d053f2963b398) Thanks [@kianbazza](https://github.com/kianbazza)! - Dropdown-menu and context-menu now close the whole menu tree explicitly when Tab or Shift+Tab is pressed inside an open menu, instead of relying on emergent focus-out behavior.

- [#416](https://github.com/bazzalabs/ui/pull/416) [`f13dc55`](https://github.com/bazzalabs/ui/commit/f13dc55ef2ee059651a0e71a7f6969bad1031d70) Thanks [@kianbazza](https://github.com/kianbazza)! - Add the `FocusZone` part to dropdown-menu and context-menu. Wrapping tabbable content (footers, toolbars, forms) in `FocusZone` makes Tab/Shift+Tab cycle focus within the menu surface (input → list → zone content → wrap) instead of closing the menu. Menus without zones keep the explicit Tab-close behavior.

- [#377](https://github.com/bazzalabs/ui/pull/377) [`7065957`](https://github.com/bazzalabs/ui/commit/706595787d948c3644eb8b2483c9b4ef856e0fb2) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `data-first-group` and `data-last-group` attributes to menu `Group`, `RadioGroup`, and `GroupLabel` parts. They mark the first/last visible group in a list and update with filtering.

- [#418](https://github.com/bazzalabs/ui/pull/418) [`d38f2d3`](https://github.com/bazzalabs/ui/commit/d38f2d32a850258a2d65eef031807489453faa25) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `Header` and `Footer` parts to dropdown-menu and context-menu — structural containers whose tabbable children join the menu's Tab cycle.

- [#451](https://github.com/bazzalabs/ui/pull/451) [`8174b97`](https://github.com/bazzalabs/ui/commit/8174b97965e09d18f2c9a0d4cc2bb02c4964b7ec) Thanks [@kianbazza](https://github.com/kianbazza)! - `PopupMenuNode` is now generic over its originating def, and the deprecated navigable-id helpers have been removed.

- [#379](https://github.com/bazzalabs/ui/pull/379) [`daded20`](https://github.com/bazzalabs/ui/commit/daded209f1004fbf947b344a8ee1394d54b0d2b2) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `data-first`/`data-last` (first/last visible list-level row) and `data-first-in-group`/`data-last-in-group` (first/last visible row within a group) attributes to menu items, checkbox/radio items, submenu/subpage triggers, select/combobox items, groups, separators, empty, and loading parts. Attributes are filter-aware and disabled in virtualized mode.

- [#417](https://github.com/bazzalabs/ui/pull/417) [`064e1f6`](https://github.com/bazzalabs/ui/commit/064e1f61a22e13f592d4836d8de76224f68b8fa7) Thanks [@kianbazza](https://github.com/kianbazza)! - Tab pressed in a zone-less submenu now closes the submenu chain and moves focus into the nearest ancestor surface's focus zone, instead of closing the entire menu.

- [#441](https://github.com/bazzalabs/ui/pull/441) [`17ddf49`](https://github.com/bazzalabs/ui/commit/17ddf494c29cacd555d18dc74966e93b859cba79) Thanks [@kianbazza](https://github.com/kianbazza)! - Add the `getRowId` prop to `DropdownMenu.Root`, `ContextMenu.Root`, and `CommandMenu.Root`. It receives the unidentified resolved node (definitional facts only); by default, explicit `id` is used verbatim, otherwise the definition path is used.

  Export the `PopupMenuNode`, `GetRowIdFn`, and `UnidentifiedMenuNode` types, and deprecate `getNavigableIds` in favor of resolver nodes or `getOrderedItemIds`.

  The new prop supersedes `getQualifiedRowId` and `rowIdStrategy`, which are removed by the accompanying identity swap in this same release.

- [#434](https://github.com/bazzalabs/ui/pull/434) [`cd25163`](https://github.com/bazzalabs/ui/commit/cd2516376e6c48428347b350b060dbefe269c7f9) Thanks [@kianbazza](https://github.com/kianbazza)! - **Behavior change:** data-first row ids now default to the `'qualified'` strategy. Rows without an explicit `id` are identified by their full path in the menu definition — ancestor branch segments (submenus and tree items) plus their slugified value — in both browse and deep-search contexts (previously the path was included only during deep search, so the same row had two different ids). Rows with an explicit `id` are unaffected. Set `rowIdStrategy="hybrid"` on `Root` or the data `Surface` to restore the legacy behavior.

- [#460](https://github.com/bazzalabs/ui/pull/460) [`83cd82d`](https://github.com/bazzalabs/ui/commit/83cd82d4401140dd7b2c749b25755383c85670b0) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** Rename popup-menu identity vocabulary and the custom resolution seam:

  - `getRowId` → `getResolvedId` on `DropdownMenu.Root`, `ContextMenu.Root`, and `CommandMenu.Root`.
  - `GetRowIdFn` → `GetResolvedIdFn`.
  - `UnidentifiedMenuNode` → `UnresolvedMenuNode`.
  - `PopupMenuNode.pathSegment` → `definitionKey`.
  - `PopupMenuNode.defPath` → `definitionPath`.
  - `defaultGetRowId` → `defaultGetResolvedId`.
  - `segmentForDef` → `definitionKeyForDef`.
  - `contributesPathSegment` → `contributesDefinitionPath`.

  Update custom callbacks and property reads to use the new names. Resolved IDs retain the current default behavior: explicit `def.id`, otherwise the dot-joined `definitionPath`.

  Direct migration:

  - `UsePopupMenuRootParams.getRowId` → `UsePopupMenuRootParams.getResolvedId`.
  - `MenuTreeResolver.getRowId` → `MenuTreeResolver.getResolvedId`.

- [#476](https://github.com/bazzalabs/ui/pull/476) [`65d1e98`](https://github.com/bazzalabs/ui/commit/65d1e98b52e31a589097a375e741da821f0a1ca5) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** Data-first submenu and subpage render callbacks now receive resolved Menu Nodes: `nodes` is `PopupMenuNode[]` and `renderNode` accepts a `PopupMenuNode` only. Read authored fields via `child.def` (`child.value` → `child.def.value`). Passing a raw node def to `renderNode` is no longer supported; `DataSurface.content` still accepts either defs or Menu Nodes.

- [#394](https://github.com/bazzalabs/ui/pull/394) [`2727a24`](https://github.com/bazzalabs/ui/commit/2727a242c64fc533503c38befab377b20ebc6adb) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `renderLabel` to group and radio-group defs, and render a visible default label in data-API group/radio-group rendering when `label` is set (previously aria-only unless a container `render` was provided).

- [#443](https://github.com/bazzalabs/ui/pull/443) [`7265710`](https://github.com/bazzalabs/ui/commit/72657106c9ccca22ea72ab3f620bfccbfbaf8282) Thanks [@kianbazza](https://github.com/kianbazza)! - Data-first render callbacks now receive the resolved `node` (`PopupMenuNode`) with its canonical `id`, `defPath`, and `parent`/`children` links. `renderNode` accepts resolved nodes or defs. Existing `{ props, context }` destructuring keeps working.

- [#474](https://github.com/bazzalabs/ui/pull/474) [`5fc8a47`](https://github.com/bazzalabs/ui/commit/5fc8a471357afe702f5d5f888d8bd9e0aefecc1e) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change (internal contract).** The popup-menu data-first list resolves static `content` synchronously during render and grafts loader results under their branch Menu Node from effects, via a dedicated resolution phase. Menu Nodes always reference the authored def (`node.def`); loader results appear only as children. Sibling subpage collection walks Menu Nodes. Anyone importing `DataPopupContextValue.resolvedContent` or `mergeAsyncNodesIntoTree` from the internal barrel must switch to `resolvedNodes` / `defsOf`. `ScoredNode` and `BreadcrumbNode` are unchanged in this release.

- [#442](https://github.com/bazzalabs/ui/pull/442) [`ba5639e`](https://github.com/bazzalabs/ui/commit/ba5639ea3cc06d3c5857826236cd62833058ea41) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** Data-first row ids are now the canonical resolved ids (`getRowId`: explicit `id` verbatim, else the definition path). `getQualifiedRowId`, `rowIdStrategy`, and `GetQualifiedRowIdContext` are removed — use the `getRowId` prop on `Root`. The `hybrid` strategy has no successor: ids no longer depend on render context by construction.

  Two id changes for un-customized menus: rows under a **subpage** now include the subpage's segment in their definition path; a **single def object reused under two parents** now resolves to one node (first occurrence). Persisted state keyed by old ids must migrate.

- [#433](https://github.com/bazzalabs/ui/pull/433) [`0e4541f`](https://github.com/bazzalabs/ui/commit/0e4541f02eb569502fddbc91aa9694f5f1b4a8e9) Thanks [@kianbazza](https://github.com/kianbazza)! - Add the `rowIdStrategy` prop (`'qualified' | 'explicit' | 'hybrid'`) to `DropdownMenu.Root`, `ContextMenu.Root`, and data surfaces for choosing how data-first row ids are computed. `'qualified'` produces context-independent ids; `'hybrid'` (the current default) is unchanged legacy behavior. A `getQualifiedRowId` function still takes precedence, and now also applies to rows rendered through submenu `renderNode` recursion (previously those rows fell back to raw `node.id ?? node.value` regardless of configuration).

- [#461](https://github.com/bazzalabs/ui/pull/461) [`76f18e8`](https://github.com/bazzalabs/ui/commit/76f18e83cbf4223bd985b37d894a625327921812) Thanks [@kianbazza](https://github.com/kianbazza)! - Popup-menu data-first roots now default to surface-scoped Resolved IDs, using encoded Definition Paths. Roots accept `idScope="menu"` for Definition Key IDs and menu-wide Definition Key validation; `idScope` does not restore old IDs. Consumers needing the old dot-path default should provide `node => node.def.id ?? node.definitionPath.join('.')` at mount time. This common migration does not recreate former tree-item ancestry; exact compatibility for that case requires walking `node.parent` and reproducing the old slug/key lineage. Separator definitions must provide an ID, and tree-item ancestry is transparent to Definition Paths. The `idScope` and `getResolvedId` policy is read once for each root.

- [#468](https://github.com/bazzalabs/ui/pull/468) [`07e12ec`](https://github.com/bazzalabs/ui/commit/07e12ecf3ee7cc9d530d232b65bfaed102ecd6d3) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `closeOnPointerLeave` prop to `SubmenuTrigger` (DropdownMenu / ContextMenu) to keep a submenu open when the pointer leaves its trigger.

- [#448](https://github.com/bazzalabs/ui/pull/448) [`75766c3`](https://github.com/bazzalabs/ui/commit/75766c3cdd607c54ad807556b8ecef01e3022e6e) Thanks [@kianbazza](https://github.com/kianbazza)! - **Behavior change.** Subpage page ids now follow the canonical segment rule — explicit `id`s pass through verbatim instead of being slugified (`subpage.My.Page` where the id is `"My.Page"`; previously `subpage.mypage`). Ids without explicit `id`, and explicit `pageId` props, are unaffected. Update any hardcoded `targetPageId`/`pageId` strings that relied on slugified explicit ids.

- [#477](https://github.com/bazzalabs/ui/pull/477) [`a7302f3`](https://github.com/bazzalabs/ui/commit/a7302f3e411b3002fa93d048010ea2b35bd00a68) Thanks [@kianbazza](https://github.com/kianbazza)! - **Breaking change.** Data-first subpages are now addressed by the branch's Resolved ID: `SubpageContentRenderParams.pageId` equals `node.id`, and `SubpageDef.pageId` is removed (use `id` to author a stable Resolved ID). The root surface is no longer a page — `activePageId` is `null` at root and the `"__root__"` sentinel is gone, so any string is a valid page ID. Registering the same page ID twice in one popup now warns in development; the first registration wins. Imperative `<Subpage pageId>` is unchanged.

### Patch Changes

- [#428](https://github.com/bazzalabs/ui/pull/428) [`868ed5f`](https://github.com/bazzalabs/ui/commit/868ed5f2e27ea324831c30cc99ad76569949ac90) Thanks [@kianbazza](https://github.com/kianbazza)! - The command menu now handles Tab explicitly: with tabbable header/footer content, Tab cycles Input → zone controls → Input; with none, Tab is a no-op instead of closing the palette. Initial open focus now always lands on the surface input even when a dialog focus manager pre-focuses a header control.

- [#427](https://github.com/bazzalabs/ui/pull/427) [`1d5451a`](https://github.com/bazzalabs/ui/commit/1d5451a05f645ccc34181e4e6049ee527f76bd77) Thanks [@kianbazza](https://github.com/kianbazza)! - `CommandMenu.Header` is now the shared popup-menu header part, and `CommandMenu.Footer` and `CommandMenu.FocusZone` are exported alongside it. The header's attribute changes from `data-command-menu-header` to the slot attribute `bazzaui-command-menu-header`.

- [#471](https://github.com/bazzalabs/ui/pull/471) [`8951644`](https://github.com/bazzalabs/ui/commit/89516447fa599038fdf9bb4ec2b9bf7ca220182b) Thanks [@kianbazza](https://github.com/kianbazza)! - Internal: the data-first popup-menu pipeline moved from `internal/popup-menu/deep-search/` to `internal/popup-menu/data-first/` and its utilities were split into per-section modules. No public API changes.

- [#432](https://github.com/bazzalabs/ui/pull/432) [`3320a68`](https://github.com/bazzalabs/ui/commit/3320a68da17b73a99549cd848749c126d1638d70) Thanks [@kianbazza](https://github.com/kianbazza)! - Thread the display path (the enclosing submenu chain of the surface a row is rendered in) across data-first surfaces, and expose two new optional fields on `GetQualifiedRowIdContext`: `displayPath` (contextual — where the row is displayed this render) and `defPath` (canonical — the row's full path in the definition tree, identical in browse and deep search). No behavior change; groundwork for stable row-id strategies.

- [#435](https://github.com/bazzalabs/ui/pull/435) [`08cc123`](https://github.com/bazzalabs/ui/commit/08cc123f2e9868e68268e39c39a417ee4b86c986) Thanks [@kianbazza](https://github.com/kianbazza)! - Warn in development when two data-first rows compute the same row id, within one surface or across surfaces of the same menu. Duplicate ids silently share highlight and keyboard-navigation identity; the warning names the offending id. No production impact.

- [#413](https://github.com/bazzalabs/ui/pull/413) [`fef3d31`](https://github.com/bazzalabs/ui/commit/fef3d31c465a854baab336269b8a00b5f5f79433) Thanks [@kianbazza](https://github.com/kianbazza)! - Default `clearSearchOnClose` to `'after-exit'` for ContextMenu, DropdownMenu, and Select surfaces so the search query clears after the exit animation instead of flashing the unfiltered list mid-close. Combobox keeps its previous default (`true`).

- [#438](https://github.com/bazzalabs/ui/pull/438) [`95842de`](https://github.com/bazzalabs/ui/commit/95842de41bd089e47bad8852e7fc7ef51e7c1b4e) Thanks [@kianbazza](https://github.com/kianbazza)! - Add an internal root-owned menu-tree resolver for data-first popup menus: node defs are resolved once per menu root into stable node instances, reconciled by id with a reference fast path, and late defs are grafted with correct lineage. Internal groundwork only — no public API or behavior change.

- [#415](https://github.com/bazzalabs/ui/pull/415) [`864d06f`](https://github.com/bazzalabs/ui/commit/864d06f220fe06b4a76ad88fc7952a72061ec227) Thanks [@kianbazza](https://github.com/kianbazza)! - Focus ownership in dropdown-menu and context-menu now follows real DOM focus: focusing an element inside a menu surface makes that surface the focus owner, and auto-focus no longer steals focus that is already inside the surface.

- [#473](https://github.com/bazzalabs/ui/pull/473) [`fb825c9`](https://github.com/bazzalabs/ui/commit/fb825c9712004307c04ed3ad2a0c727d72ee4b6b) Thanks [@kianbazza](https://github.com/kianbazza)! - The popup-menu Menu Tree resolver now returns the existing node array from `setContent`/`graft` when re-supplied defs produce no change, so `rootNodes` and `parent.children` keep their identity across unchanged re-renders.

- [#440](https://github.com/bazzalabs/ui/pull/440) [`76543bd`](https://github.com/bazzalabs/ui/commit/76543bd1d9b279be9d214f9c026aaf51270cd8f4) Thanks [@kianbazza](https://github.com/kianbazza)! - Duplicate row-id detection for data-first menus now runs at resolution time, in one place, covering the entire menu definition — including rows rendered through submenu `renderNode` recursion and branches that are not currently open, which the previous per-surface checks missed. The dev-only warning text changed accordingly. Detection now keys off the canonical resolved ids (explicit `id`, else the definition path); composite ids computed by a custom `getQualifiedRowId` or a non-default `rowIdStrategy` are no longer themselves inspected — collisions that exist only in those computed strings are not flagged, while canonical collisions are flagged regardless of strategy. Those APIs are superseded in the next breaking release.

- [#378](https://github.com/bazzalabs/ui/pull/378) [`cafe573`](https://github.com/bazzalabs/ui/commit/cafe573cc9f800bcb5d8637753d212842139d482) Thanks [@kianbazza](https://github.com/kianbazza)! - Keyboard navigation in `DropdownMenu`, `ContextMenu`, `Select`, and `Combobox` now reveals a group's label when the highlight lands on the group's first item, instead of aligning the scroll viewport to the item and leaving the label clipped above it.

## 0.1.0-canary.9

### Patch Changes

- [#358](https://github.com/bazzalabs/ui/pull/358) [`17040ad`](https://github.com/bazzalabs/ui/commit/17040adffb543fbf0b7f0fe85fa69093d646a051) Thanks [@kianbazza](https://github.com/kianbazza)! - `Select` now closes on trigger press-down (`pointerdown`) instead of waiting for a full click, matching `DropdownMenu`. `Select.Root` also accepts a `closeOnOutsidePress` prop (`'pointerdown'` default, or `'click'`) for parity with the other menu roots.

## 0.1.0-canary.8

### Patch Changes

- [#341](https://github.com/bazzalabs/ui/pull/341) [`e6dc2f0`](https://github.com/bazzalabs/ui/commit/e6dc2f0b9904e36d1994f8bccacc655f5476eff2) Thanks [@kianbazza](https://github.com/kianbazza)! - `Combobox.Clear` now forwards a consumer-provided `onPointerDown` handler instead of silently dropping it, while still preventing the button from stealing focus from the input.

- [#342](https://github.com/bazzalabs/ui/pull/342) [`856f7c6`](https://github.com/bazzalabs/ui/commit/856f7c634f24546478ac785ef086e99ab006e2ac) Thanks [@kianbazza](https://github.com/kianbazza)! - Pressing the popup-menu search input now always focuses it: surfaces no longer cancel pointerdown on inputs, and the input claims focus ownership for its surface on pointerdown.

- [#354](https://github.com/bazzalabs/ui/pull/354) [`9aff1da`](https://github.com/bazzalabs/ui/commit/9aff1daf160637fe0850bf48d8d61efc4a4a4629) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix submenus not reopening when the pointer re-enters the trigger after a hover-off close

- [#339](https://github.com/bazzalabs/ui/pull/339) [`d44a0e3`](https://github.com/bazzalabs/ui/commit/d44a0e3997c0d06081b379156fac19827046d43b) Thanks [@kianbazza](https://github.com/kianbazza)! - Consumer event handlers on `DropdownMenu.Trigger` and `Select.Trigger` now chain with internal handlers instead of replacing them. Opt out of the internal behavior with `event.preventBaseUIHandler()`.

## 0.1.0-canary.7

### Patch Changes

- [#308](https://github.com/bazzalabs/ui/pull/308) [`2cb28b7`](https://github.com/bazzalabs/ui/commit/2cb28b7cdd03a073f6af6092977de39c223ffb96) Thanks [@kianbazza](https://github.com/kianbazza)! - Bump `@base-ui/react` to `1.5.0` and `@base-ui/utils` to `0.2.9`.

- [#317](https://github.com/bazzalabs/ui/pull/317) [`1bc682c`](https://github.com/bazzalabs/ui/commit/1bc682c621202e0568271673191705fc8da44185) Thanks [@kianbazza](https://github.com/kianbazza)! - Assert expected ListboxStore warnings in tests to keep test output clean.

- [#320](https://github.com/bazzalabs/ui/pull/320) [`10cb2e3`](https://github.com/bazzalabs/ui/commit/10cb2e384fd658c8c2a8f03d1d4c9d7b65485655) Thanks [@kianbazza](https://github.com/kianbazza)! - Preserve dropdown menu row highlights until exit animations finish.

- [#329](https://github.com/bazzalabs/ui/pull/329) [`967a2cf`](https://github.com/bazzalabs/ui/commit/967a2cf1984b9ee4b985edf17c89dcea160417b0) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix `Select.Value` treating falsy-but-valid values (`0`, `false`, `''`) as empty and showing the placeholder. Select now uses a shared `isValueEmpty` helper so `Select.Value`, `Select.Trigger`, and `Select.Surface` agree on what counts as an empty selection, matching `Combobox`.

- [#319](https://github.com/bazzalabs/ui/pull/319) [`6f81c20`](https://github.com/bazzalabs/ui/commit/6f81c20bb2fbafef1ae67203204b51faa285a3d6) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix select popup positioning when aligning items with the trigger after the Base UI v1.5 positioning change.

- [#332](https://github.com/bazzalabs/ui/pull/332) [`a7fd8ae`](https://github.com/bazzalabs/ui/commit/a7fd8aeacab87124c398c2dd447a9ec13406d29e) Thanks [@kianbazza](https://github.com/kianbazza)! - Filtering is now diacritics-insensitive by default across all listbox-based components (Select, Combobox, menus). Unaccented queries match accented content and vice versa (e.g. `cafe` matches `café`, `sao` matches `São Paulo`). To opt out, pass a custom `filter`/`normalizeSearch` on `Select.Surface`.

- [#306](https://github.com/bazzalabs/ui/pull/306) [`8bf663d`](https://github.com/bazzalabs/ui/commit/8bf663db9b4d0542e21ab2ebf97bb776678d8eb0) Thanks [@kianbazza](https://github.com/kianbazza)! - Replace `DataList` children-as-function render prop with normal children and a
  `useDataList()` hook. List content now lives in child components that call
  `useDataList()`. This is a breaking change to the `DataList` API.

- [#304](https://github.com/bazzalabs/ui/pull/304) [`ba94100`](https://github.com/bazzalabs/ui/commit/ba94100ba468d7fe263ab9d9be1ed44dba7b7ca6) Thanks [@kianbazza](https://github.com/kianbazza)! - Add popup menu `resetScrollOnSearch` support and allow lists to provide a custom scroll container ref.

- [#303](https://github.com/bazzalabs/ui/pull/303) [`dab197d`](https://github.com/bazzalabs/ui/commit/dab197df8c390eee866d981723cf087578d0979c) Thanks [@kianbazza](https://github.com/kianbazza)! - Reset non-virtualized popup menu list scroll positions when the search query changes.

- [#326](https://github.com/bazzalabs/ui/pull/326) [`b962820`](https://github.com/bazzalabs/ui/commit/b96282045168424cf6fd76d9efd1f5590b4c71fa) Thanks [@kianbazza](https://github.com/kianbazza)! - `Select`: use standard anchored positioning for searchable popups. `alignItemWithTrigger` now applies only while no search input is present — a `Select.Input` (always-visible, or a `hideUntilActive` input once it activates) makes the popup fall back to anchored positioning, matching Base UI (Select aligns, Combobox anchors). Also stop recomputing the aligned placement when the visible item count changes while open.

- [#327](https://github.com/bazzalabs/ui/pull/327) [`5df1835`](https://github.com/bazzalabs/ui/commit/5df1835b63cece491ed4d35e9215fd85275f090e) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix `Select` with `clearSearchOnClose="after-exit"` not clearing the search or deactivating a `hideUntilActive` input after the close animation, which left the search input visible on reopen.

- [#331](https://github.com/bazzalabs/ui/pull/331) [`31a5f0e`](https://github.com/bazzalabs/ui/commit/31a5f0e60c67f6e147e7eb0c4bb4a61368aafef1) Thanks [@kianbazza](https://github.com/kianbazza)! - Support a clearable `null` item in `Select` and `Combobox` (Base UI parity). Rendering `<Select.Item value={null}>` (or describing it via `items` as `{ value: null, label }`) adds an option that clears the selection when chosen; its label is used as the trigger/input placeholder, and it shows as selected while there is no value. `Select.Item`/`Combobox.Item` now accept `value={null}`, and `onValueChange` may receive `null` when the selection is cleared.

- [#325](https://github.com/bazzalabs/ui/pull/325) [`6fe6994`](https://github.com/bazzalabs/ui/commit/6fe6994adcb2a07ab1ce061a1b54b69431fc3359) Thanks [@kianbazza](https://github.com/kianbazza)! - Forward the `data-highlighted` attribute to `Select.ItemIndicator` so it reflects its parent item's highlighted state, matching `Select.Item`.

- [#330](https://github.com/bazzalabs/ui/pull/330) [`7975ad0`](https://github.com/bazzalabs/ui/commit/7975ad0ec1399ac515a0e48004a1dc60a996bc59) Thanks [@kianbazza](https://github.com/kianbazza)! - Extend the `items` prop on `Select.Root` and `Combobox.Root`. The array form now accepts `keywords` (extra filter terms merged into an item's search keywords) and a `null` value, e.g. `{ value: null, label: 'Select…' }`. Item keyword auto-population reads `items[].keywords`, so you no longer need a separate per-`Item` `keywords` prop when you already describe items via `items`.

- [#307](https://github.com/bazzalabs/ui/pull/307) [`1ae5d57`](https://github.com/bazzalabs/ui/commit/1ae5d579b14f7c2b89e4cbfec2f5d5b2528f0dd6) Thanks [@kianbazza](https://github.com/kianbazza)! - Unify the data-first popup menu API: `Surface`/`List`/`Input` now accept the data-first props directly and `Popup` auto-renders data subpages. Removes `DataSurface`, `DataList`, `DataInput`, and `DataSubpages`. This is a breaking change.

## 0.1.0-canary.6

### Patch Changes

- [#301](https://github.com/bazzalabs/ui/pull/301) [`f09158a`](https://github.com/bazzalabs/ui/commit/f09158a894304be01956230b4384f972f8b34b70) Thanks [@kianbazza](https://github.com/kianbazza)! - Fix video player buttons so composed button props no longer override internal button actions.

## 0.1.0-canary.5

### Patch Changes

- [#296](https://github.com/bazzalabs/ui/pull/296) [`be5a86f`](https://github.com/bazzalabs/ui/commit/be5a86f670fd50373f7491bc28a3ff99489b58d8) Thanks [@kianbazza](https://github.com/kianbazza)! - Compose video player component part event handlers so consumers can opt out of internal behavior with preventBaseUIHandler.

- [#294](https://github.com/bazzalabs/ui/pull/294) [`e969522`](https://github.com/bazzalabs/ui/commit/e9695221417b4dcabc1ffb09aa98a231df9d64ed) Thanks [@kianbazza](https://github.com/kianbazza)! - Compose video player root event handlers so consumer handlers run before internal behavior and can opt out with preventBaseUIHandler.

- [#295](https://github.com/bazzalabs/ui/pull/295) [`4a3c314`](https://github.com/bazzalabs/ui/commit/4a3c314ecba1df594baf2b5a6d1a889a3a724be9) Thanks [@kianbazza](https://github.com/kianbazza)! - Reset the video player idle timeout when focus enters the player or Tab navigation occurs inside it.

- [#297](https://github.com/bazzalabs/ui/pull/297) [`0e6afd8`](https://github.com/bazzalabs/ui/commit/0e6afd84ee4032a741fa727fb43d544dcd85ec35) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `autoPlay` support to the video player

## 0.1.0-canary.4

### Patch Changes

- [#291](https://github.com/bazzalabs/ui/pull/291) [`7838848`](https://github.com/bazzalabs/ui/commit/783884895643a1675cdb4cecfe9715d82e556911) Thanks [@kianbazza](https://github.com/kianbazza)! - Improve seek interactions so playback pauses while scrubbing and resumes afterward when appropriate, including pointer and keyboard-driven seeking.

- [#292](https://github.com/bazzalabs/ui/pull/292) [`51b3b02`](https://github.com/bazzalabs/ui/commit/51b3b0285b833387fa0e16791704506544f5e422) Thanks [@kianbazza](https://github.com/kianbazza)! - Fixes an issue where pressing the Space key does not toggle playback if the focused element is a range input, such as the seek slider

## 0.1.0-canary.3

### Minor Changes

- [#289](https://github.com/bazzalabs/ui/pull/289) [`8120e94`](https://github.com/bazzalabs/ui/commit/8120e9414bca93c49d703a1133a5defa86843944) Thanks [@kianbazza](https://github.com/kianbazza)! - Add `VideoPlayer` primitive component.

## 0.1.0-canary.2

### Patch Changes

- [#283](https://github.com/bazzalabs/ui/pull/283) [`d0c975d`](https://github.com/bazzalabs/ui/commit/d0c975de8f6effad9283322992e92460e039d8c2) Thanks [@kianbazza](https://github.com/kianbazza)! - Bumping...

## 0.1.0-canary.1

### Patch Changes

- [#282](https://github.com/bazzalabs/ui/pull/282) [`9c8bfbd`](https://github.com/bazzalabs/ui/commit/9c8bfbd5b2224872b33a115d15de6186cf2dbad3) Thanks [@kianbazza](https://github.com/kianbazza)! - Add a placeholder changeset to trigger the canary release PR.
