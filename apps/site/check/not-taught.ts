import type { NotTaught } from './coverage'

/** What pages leave to the API reference on purpose. A name without its menu stands for every menu's. */
export const notTaught: readonly NotTaught[] = [
  {
    reason:
      "The engine's own store and hooks, for making a new kind of row or list. Pages show what to do with the parts.",
    names: [
      'useDataSurfaceContext',
      'useItem',
      'useSubmenuContext',
      'useSurfaceContext',
    ],
  },
  {
    reason:
      'Where the popup ended up, for a part of your own. `Popup` says the same with `data-side` and `data-align`.',
    names: [
      'Combobox.useComboboxPositionerContext',
      'Select.useSelectPositionerContext',
    ],
  },
  {
    reason:
      "Command Menu has the engine's names for this, but no radio rows and no virtualized list to use it in.",
    names: [
      'CommandMenu.CheckboxGroupValue',
      'CommandMenu.CheckboxGroupValue.disabled',
      'CommandMenu.CheckboxGroupValue.groupId',
      'CommandMenu.CheckboxGroupValue.onValueChange',
      'CommandMenu.CheckboxGroupValue.value',
      'CommandMenu.defineRadioGroup',
      'CommandMenuRadioGroupValue',
      'CommandMenuRadioGroupValue.disabled',
      'CommandMenuRadioGroupValue.onValueChange',
      'CommandMenuRadioGroupValue.value',
    ],
  },
  {
    reason:
      'Select takes the prop from the shared `Input`, but has no subpages.',
    names: ['Select.Input.backspaceGoesBack'],
  },
  {
    reason:
      'Combobox searches with the text of its field. `inputValue` on `Root` reads and sets it.',
    names: [
      'Combobox.Surface.defaultSearch',
      'Combobox.Surface.onSearchChange',
      'Combobox.Surface.search',
    ],
  },
  {
    reason:
      'The type has it from the shared Surface, but Select and Combobox have nothing that draws rows from data.',
    names: ['Select', 'Combobox'].flatMap((menu) =>
      [
        'asyncContent',
        'asyncContentMode',
        'asyncContentReveal',
        'content',
        'deepSearch',
        'includeInDeepSearch',
      ].map((prop) => `${menu}.Surface.${prop}`),
    ),
  },
  {
    reason:
      'Moves the popup and not the field, which ends up behind it. Set `layout` on `Root`.',
    names: ['Combobox.Positioner.layout'],
  },
  {
    reason: 'Only counts for a Command Menu inside another one.',
    names: ['CommandMenu.Backdrop.forceRender'],
  },
  {
    reason:
      'Does nothing in Suggestion Menu, which searches with the text of your field and never clears it.',
    names: ['SuggestionMenu.Surface.clearSearchOnClose'],
  },
  {
    reason: "The element's own `id`. No other prop takes it.",
    names: ['CommandMenu.Trigger.id'],
  },
  {
    reason:
      'Draws how a submenu reads the pointer, for work on the library itself.',
    names: ['Root.debug'],
  },
  {
    reason:
      'The hook without `Maybe` is the one to teach. This one gives nothing, instead of an error, outside its part.',
    names: [
      'useMaybeAsyncMenuCoordinator',
      'useMaybeComboboxContext',
      'useMaybeComboboxItemContext',
      'useMaybeDataList',
      'useMaybeDataSurfaceContext',
      'useMaybeItemContext',
      'useMaybeRootContext',
      'useMaybeSelectContext',
      'useMaybeSelectItemContext',
      'useMaybeSubmenuContext',
      'useMaybeSubpageContext',
      'useMaybeSubpageStack',
      'useMaybeSurfaceContext',
    ],
  },
  {
    reason: 'The React context behind a hook. Use the hook.',
    names: ['DataListContext', 'DataSurfaceContext', 'Filter.Context'],
  },
  {
    reason: 'Tells one kind of node from another, for code that walks nodes.',
    names: [
      'isDisplayCheckboxGroupNode',
      'isDisplayGroupNode',
      'isDisplayRadioGroupNode',
      'isDisplayRowNode',
      'isDisplaySeparatorNode',
      'isPopupMenuNode',
      'isTreeItemDef',
    ],
  },
  {
    reason: 'Tells one kind of column, filter or value from another.',
    names: [
      'isBigIntColumn',
      'isBigIntFilter',
      'isBooleanColumn',
      'isBooleanFilter',
      'isBuiltInOrderFnName',
      'isBuiltInOrderFnTuple',
      'isColumnOption',
      'isColumnOptionArray',
      'isColumnOptionMap',
      'isColumnType',
      'isCustomOrderFn',
      'isDateColumn',
      'isDateFilter',
      'isFilterType',
      'isMinMaxTuple',
      'isMultiOptionColumn',
      'isMultiOptionFilter',
      'isNumberColumn',
      'isNumberFilter',
      'isNumericColumn',
      'isNumericFilter',
      'isOptionBasedColumn',
      'isOptionBasedFilter',
      'isOptionColumn',
      'isOptionFilter',
      'isOrderDirection',
      'isOrderFnArg',
      'isStringArray',
      'isTextColumn',
      'isTextFilter',
      'isValidNumber',
    ],
  },
  {
    reason:
      'A helper for lists and numbers that the package needs itself, and has nothing to do with filters.',
    names: [
      'addUniq',
      'flatten',
      'getValidBigInt',
      'getValidNumber',
      'intersection',
      'isAnyOf',
      'max',
      'min',
      'minMax',
      'removeUniq',
      'take',
      'uniq',
    ],
  },
  {
    reason:
      'Puts one or two values in the right order. The actions, such as `setFilterValue`, do it for you.',
    names: [
      'createBigIntFilterValue',
      'createBigIntRange',
      'createDateFilterValue',
      'createDateRange',
      'createNumberFilterValue',
      'createNumberRange',
    ],
  },
  {
    reason:
      "Sorts options by a column's `orderFn`, which the column does itself.",
    names: ['applyOrderFns'],
  },
  {
    reason:
      'What the lists of the Dropdown Menu version of Filters are made of. The reader has those files, and changes a list there.',
    names: [
      'Filter.createMultiOptionMenu',
      'Filter.createOptionItemRenderer',
      'Filter.createOptionMenu',
      'Filter.createSelectableMenu',
      'Filter.createTextFilterItems',
      'Filter.createTextItemRenderer',
      'Filter.renderOptionItem',
      'Filter.renderTextItem',
    ],
  },
]
