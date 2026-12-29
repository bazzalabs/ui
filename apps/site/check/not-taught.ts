import type { NotTaught } from './coverage'

/** What pages leave to the API reference on purpose. A name without its menu stands for every menu's. */
export const notTaught: readonly NotTaught[] = [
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
