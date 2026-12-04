---
"@bazza-ui/react": patch
---

A press outside a menu that a listener stops before it reaches its target no longer closes the menu, as on Base UI's dismissal before canary.19. This covers `ContextMenu`, `DropdownMenu`, `Select`, `Combobox`, `SuggestionMenu` and `CommandMenu`, modal or not.

- A click whose propagation an element's capture handler stops (an `onClickCapture` that calls `event.stopPropagation()`) leaves the menu open. In canary.19 it closed the menu about a frame later. This includes the click that a touch's lift fires after a press-and-hold opened a `ContextMenu`.
- The same goes for each event of a press outside the menu: a stopped `mousedown`, `touchstart`, `touchmove` or `touchend` doesn't close the menu itself. The press can still close it through its other events, as on Base UI: a tap whose touch events are stopped closes it on its `mousedown`.
- A mouse or pen press whose `pointerdown` is stopped before its target now closes the menu on its `mousedown`, as Base UI's menu does. The `outside-press` close's event is then the `mousedown`, and it comes before focus moves, as for a press nobody stopped: a controlled menu its consumer keeps open hears `outside-press`, then `focus-out`. In canary.19 it heard `outside-press` once. If the `mousedown` is stopped too, or never fires, the press doesn't close the menu, unless focus leaves it. Before, the stopped `pointerdown` closed it on its own.
- A press stopped after it reached its target (in a bubbling `onClick`) still closes the menu, as before.
