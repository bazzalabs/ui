---
'@bazza-ui/react': patch
---

Opening a menu with many subpages costs far less: a `Subpage` that hasn't opened yet sets up nothing of its own (its store and the contexts around its content come with its first open, and stay after), and a page that registers, changes or goes while it isn't open no longer copies the popup's page registry or wakes every part that reads the menu's state: only its popup's subpage stack hears of it. Consumer components render, mount, unmount and run their effects at the same times as before, and read the same values in the same commits: a closed `Subpage`'s children still don't render, a page's search is still kept between visits, and a data-first page's `renderContent` still renders with the menu and again, in the same flush, once its pages have registered.
