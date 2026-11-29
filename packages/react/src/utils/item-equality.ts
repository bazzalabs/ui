/**
 * Type for custom item equality comparison functions.
 * Used to compare object values in Select and Combobox components.
 */
export type ItemEqualityComparer<Value = unknown> = (
  itemValue: Value,
  value: Value,
) => boolean

/**
 * Default equality comparer using Object.is.
 * Handles primitives and object reference equality.
 */
export const defaultItemEquality: ItemEqualityComparer = (item, value) =>
  Object.is(item, value)

/**
 * Compare two items for equality using a custom comparer.
 * Handles null/undefined values separately using Object.is.
 */
export function compareItemEquality<Value>(
  item: Value | null | undefined,
  value: Value | null | undefined,
  comparer: ItemEqualityComparer<Value>,
): boolean {
  // Handle null/undefined with Object.is for consistent behavior
  if (item == null || value == null) {
    return Object.is(item, value)
  }
  return comparer(item, value)
}

/**
 * Check if a collection of selected values includes an item's value using
 * custom equality, called as `comparer(itemValue, selectedValue)`.
 */
export function itemIncludes<Value>(
  collection: readonly Value[] | undefined | null,
  value: Value | null | undefined,
  comparer: ItemEqualityComparer<Value>,
): boolean {
  if (!collection || collection.length === 0) {
    return false
  }
  return collection.some((item) => {
    if (item === undefined) {
      return false
    }
    return compareItemEquality(value, item, comparer)
  })
}

/**
 * Remove an item's value from a collection of selected values using custom
 * equality, called as `comparer(itemValue, selectedValue)`.
 * Returns a new array without the matching item.
 */
export function removeItem<Value>(
  collection: readonly Value[],
  value: Value,
  comparer: ItemEqualityComparer<Value>,
): Value[] {
  return collection.filter(
    (item) => !compareItemEquality(value, item, comparer),
  )
}
