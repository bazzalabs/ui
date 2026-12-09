# @bazza-ui/menu-core

## 0.0.1-canary.0

### Patch Changes

- [#740](https://github.com/bazzalabs/ui/pull/740) [`e5e5d68`](https://github.com/bazzalabs/ui/commit/e5e5d68683c15b8e8b4d1d0e8a3bcd44fa58b856) Thanks [@kianbazza](https://github.com/kianbazza)! - Submenu and subpage defs take `getNodes`, which builds a branch's child nodes when they're first needed: when the branch opens, when a deep search walks into it, or when something reads its node's children. Opening a menu whose submenus hold thousands of values each now builds none of them until one opens or a search reaches it. It's called at most once per def object in a menu, so it can build new defs on each call, and every node type works in what it returns, at any depth.

  - It isn't called as the menu opens, except with a custom `getResolvedId` or `idScope="menu"`, which resolve the whole tree then.
  - Subpages and loaders under it register once it's called; an `eager` or `parent-open` loader under it starts then.
  - The branch's own `asyncNodes` still load as their mode says, and their rows join its nodes once it's read.
  - New content keeps what's under a branch that was read registered, calling the new def's `getNodes` once if something under it needs it.
  - With both `nodes` and `getNodes`, `getNodes` wins and development warns.

  `SubmenuDef`'s `getNodes` has the details. `nodes` is unchanged, a getter on it included.

  `isPopupMenuNode` no longer reads a node's `children` to tell a node from a def, so it doesn't resolve a branch it's given.
