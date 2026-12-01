---
'@bazza-ui/react': patch
---

Tidy the menu engine now that every popover menu runs on our own popup layer. Nothing a menu renders or does changes:

- The popup placement no longer carries an unused mode that wrote the popup's position on its element. The positioner renders the position, as it already did.
- A step a menu part always runs after your event handler, whatever that handler does, now runs once per event on an element. Where two of a part's handlers on the same element both wrapped it, it ran twice, to the same effect. On another element the event reaches, it still runs.
