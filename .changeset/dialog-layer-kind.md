---
'@bazza-ui/react': patch
---

The menu engine gains a dialog on its own popup layer, ready for `CommandMenu` to move off Base UI's `Dialog`. No menu uses it yet, and nothing a menu renders or does changes. The popover menus' trigger and popup are now built from code the dialog shares, which keeps a dialog free of the popovers' positioning and hover code.
