# Writing the docs

How the pages in `content/docs` read. Follow it for every page you write or change, then run `bun run docs:check`. The check enforces what a script can judge; those rules are marked ✓.

## Who you're writing for

A developer who knows React and TypeScript and has used a component library before. They came to build a menu, a filter bar or a video player. They'll look at the example, copy the code, and slow down only when something surprises them.

A coding agent reads the same page as plain markdown, so every page has to make sense without its examples and switches.

## The voice

Short, plain and hands-on. Say what to do, show the code, then say what to know about it.

Good:

> Set `closeOnClick` to `false` to keep the menu open after a click:
>
> ```tsx title="src/view-menu.tsx"
> <DropdownMenu.Item closeOnClick={false} onSelect={zoomIn}>
>   Zoom in
> </DropdownMenu.Item>
> ```
>
> Checkbox and radio items stay open without it.

Bad:

> The `Item` component provides a powerful `closeOnClick` prop that gives developers fine-grained control over the closing behavior of the menu, ensuring a seamless user experience in scenarios where multiple interactions are required.

The bad version has no code, no fact you could check, and five words of praise.

## Sentences

- Aim for about 11 words. ✓ Split anything over 30, and keep a page's average under 15.
- ✓ Three sentences make a full paragraph. Four is the most.
- Speak to the reader as "you", in the present tense, with contractions.
- Put the condition first: "With `modal={false}`, the page behind the menu still scrolls."
- ✓ No em dashes. Use a full stop, a comma or a colon.
- Say things once. Don't open a section by announcing it, or close it by summing it up.

## Words

- ✓ "bazza/ui", in lower case, also at the start of a sentence.
- ✓ One word for one thing, from [CONTEXT.md](../../packages/react/CONTEXT.md). What's in a menu is an item, never a row: a row is in a table. The item the arrow keys move to is highlighted, never active or focused. If a term isn't there and you need it, add it there first.
- Name a menu as a product name when you mean the component ("Dropdown Menu has no value"), and in lower case when you mean what's on screen ("the menu closes").
- Name a part as its code: `Item`, `Positioner`. Add the menu only when it matters: `Select.Trigger`.
- Bold a term where you define it, and define it in one sentence: "A **subpage** replaces the menu's items with another set, in the same popup."
- Use a term only after you've defined it or linked it. A reader never needs the engine's inner words, such as tier, resolved ID or settled.
- ✓ No sales words: powerful, seamless, robust, blazing fast, simply, easily.
- Follow an abstract sentence with a real case: "a sort menu", "an assignee picker".

## Say why when it's surprising

One sentence, right where the reader would stop:

> The first item is highlighted as the menu opens, so Enter picks it.

If nothing is surprising, don't explain. If one sentence isn't enough, link to the page that explains it.

## Code

- ✓ Introduce every block with a sentence. End it with a colon when it says what the code does.
- Show the lines that matter. A sample about `Item` shows an `Item`, not the whole menu around it.
- ✓ Name the file on every TypeScript block: ` ```tsx title="src/sort-menu.tsx" `.
- ✓ Show code that compiles, styled and unstyled. The check compiles every `ts` and `tsx` sample both ways.
- Import a menu from its styled copy, `@/components/ui/dropdown-menu-preview`. The site turns that line into the unstyled import when the reader picks Unstyled, so write a sample once and leave class names out of it.
- A sample with an `import` is a file. One without is part of a file, and may use what `check/scope.tsx` declares.
- Code that can't compile alone takes the mark `fragment` after the title. Nothing checks it, so prefer a whole sample.
- After the block, explain by name: "`onSelect` runs before the menu closes."
- Every sample is from the same small issue tracker: issues with a title, a status, a priority, an assignee, labels and a due date. A menu that isn't about issues (sort, view, account) belongs to that app too. Don't build another app. Video Player pages use one short video.

## Examples

An example is a live one the reader can use, with its code under it.

- Every page about something you can see opens with one.
- After that, add one only where trying it teaches more than reading it: a submenu, drag selection, loading items. A prop that changes one line gets a sample, not an example.
- Show one thing in each. If you'd need a sentence to say where to look, it shows too much.
- Say what to try: "Hold Shift and click two items to check everything between them."
- ✓ Give each a `summary`. It stands in for the example in markdown.
- No text may depend on an example being there.

## Styled and unstyled

- One page serves both. The parts, their props and how they nest are the same, so say things once.
- ✓ Every example is there in both looks, under the same name. `bun run docs:examples` makes a menu's unstyled one. For Filters and Video Player, write it by hand.
- When only one of them needs a sentence, wrap it in `<Styled>` or `<Unstyled>`. If a page needs more than two or three, the text is about styling and belongs in the styling guide. Get started is the exception.

## Guides that follow the component

Readers choose the menu a guide in `content/docs/menus` is about, and get its examples, code and words. You write the guide once, about Dropdown Menu. What another menu says instead goes in `content/menus`, in a file of the same name: `search.edits` for `search.mdx`. The top of `lib/retell.ts` explains each kind of line.

- `DropdownMenu` in code, and the folder of an example, change by themselves. Write the rest: what opens the menu, what to try, and an example's `summary`.
- ✓ Each example is there for every menu that shows the guide.
- A section some menus can't have gets a `?` line. They get a link to a menu that can, in a last section called "Not in Select".
- A menu with nothing of the guide gets a `!` line, and a note above the guide for another menu. Say in it what to do instead.
- When you change a guide, read it for each menu. An edit whose text is gone stops the page, so you can't miss it.

## Where a thing goes

- A menu's own page: what it's for, how to install it, its parts, and what only it does.
- A guide: what several menus share. Say where one differs in its [edits](#guides-that-follow-the-component), not on the page.
- The API reference: every prop, with its type and default. It's generated, so a page explains what a prop is for and never lists types. Every part and prop has an address there to link to: `/docs/reference/select#item.value`.
- State a rule in one place. Everywhere else, link to it.

## Limits and warnings

State a limit flatly, then say what to do: "Command Menu has no submenus. Use subpages."

A warning is one bold sentence that names the consequence, then the fix:

> **A new `columnsConfig` on every render rebuilds every column.** Define it outside the component.

Don't use warnings for tips.

## The shape of a page

✓ Every page starts with a title, a one-line summary, its kind and what it covers:

```mdx
---
title: Submenus
summary: Open a second menu beside an item.
kind: guide
menus: [dropdown-menu, context-menu]
covers: [Submenu, SubmenuTrigger.delay]
---
```

The summary says what the reader can do after reading. It's also the page's line in `llms.txt`, where an agent decides whether to open it.

✓ `covers` names each part, prop and function the page explains, and the page must use the name in its text or code. The check fails when no page covers something a package exports.

Open the body with what the thing is or does. Then:

- **Tutorial**: the goal in a line, one heading per step, the complete file, ✓ then `## Next` with links and a reason for each.
- **Component**: an example, installation, anatomy, then one heading per thing only this menu does, then links to the guides for the rest.
- **Guide**: one task per heading. Start with the shortest version that works.
- **Concept**: the idea in a sentence, an example, then how it behaves, then the edges.

Write headings as the reader's task ("Keep the menu open") or the thing's plain name. ✓ Use `##` and `###` only.

A page is about one thing. If its title needs an "and" between two things people look up apart, such as submenus and subpages, make it two pages. A guide is 400 to 1,800 words.

The sidebar lists the `##` headings of the page you're on, so they're its outline:

- Give a page 3 to 14 of them.
- Each has to make sense on its own in that list: "Search in a submenu", not "Search".
- Use `###` only for small parts of a section that nobody looks for by name. The sidebar leaves them out.
- Set `headings: false` on the page in `content/nav.ts` to keep its headings out of the sidebar. Every Overview has that: people read it once, and the pages under it shouldn't move when they open it.

## Links

✓ Link to a page by its address, `/docs/menus/submenus#add-a-submenu`, with the name of the page or its section as the text. Say what's there when the name doesn't: "[Keyboard and focus](/docs/menus/keyboard) covers what Tab does."

## What never goes on a page

- ✓ Private apps, people, machines or issue ids.
- How a component used to work, or why it changed. The upgrade page and the changelog are for that.
- Plans and dates.
- Anything you haven't checked in the code. If the code and an older page disagree, the code is right.

## Before you're done

1. Run `bun run docs:check`.
2. Open the page's `.md` address and read it top to bottom. Every sentence should make sense without the page around it.
3. Use every example with the mouse and the keyboard, styled and unstyled, in light and dark.
4. For each claim, find the line of code or the test that makes it true.
