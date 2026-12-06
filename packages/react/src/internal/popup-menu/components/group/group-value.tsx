'use client'

import { useStore } from '@base-ui/utils/store'
import * as React from 'react'
import { useStableValue } from '../../../../utils/use-stable-value.js'
import {
  GroupContext,
  type GroupContextValue,
  type GroupPositional,
  useGroupContext,
} from '../../../listbox/index.js'
import {
  addGroupLabel,
  groupDescriptionId,
  setGroupLabelText,
} from '../../../listbox/store/ListboxStore.js'
import { useMenuEnclosingSurface } from '../../contexts/surface-tier-context.js'

export interface PopupMenuGroupValueProps {
  /** Group id items register under. Omit for ungrouped rows that only need positional flags. */
  groupId?: string
  /**
   * The name of the group `groupId` names, used as the description of its
   * options (`aria-describedby` on each one) when no `Group` encloses the
   * row. Takes precedence over the text of a `GroupLabel` in the group's
   * rows while the row is mounted. Pass it on every row of the group to name
   * the group even when its label row never mounts, as in a windowed list
   * opened past it.
   */
  label?: string
  /** Positional flags for this row; each defined flag overrides the store-derived value. */
  positional?: GroupPositional
  children: React.ReactNode
}

/**
 * Headless provider for group membership and positional state.
 * Renders no DOM. Use to wrap individual rows in virtualized lists where
 * the store cannot derive position from mounted order.
 *
 * Inside a `Group`, rows are named by that group. Without one, the rows that
 * share a `groupId` make a group of their own: its name is the `label` of
 * any of its mounted rows, else the text of the `GroupLabel` in one of them,
 * which the surface keeps after the label row unmounts. Its List renders the
 * hidden node the group's options are described by (ADR-0005).
 */
export function PopupMenuGroupValue(props: PopupMenuGroupValueProps) {
  const { groupId, label, positional: positionalProp, children } = props
  const positional = useStableValue(positionalProp)
  const { store } = useMenuEnclosingSurface()
  const parentGroup = useGroupContext()
  // Rows inside a group a search hides stay hidden, and rows inside a
  // labelled group stay described by it.
  const isParentHidden = parentGroup?.hidden
  const parentRegisterLabel = parentGroup?.registerLabel
  // A group that names its options encloses the row: it names this one too.
  const namesOwnGroup = !parentRegisterLabel && groupId !== undefined

  const ownDescriptionId = useStore(
    store,
    groupDescriptionId,
    namesOwnGroup ? groupId : undefined,
  )
  const descriptionId = namesOwnGroup
    ? ownDescriptionId
    : parentGroup?.descriptionId

  const registerOwnLabel = React.useCallback(
    (text: string) => {
      if (groupId !== undefined) setGroupLabelText(store, groupId, text)
    },
    [store, groupId],
  )
  const registerLabel = namesOwnGroup ? registerOwnLabel : parentRegisterLabel

  React.useLayoutEffect(() => {
    if (!namesOwnGroup || label === undefined || groupId === undefined)
      return undefined
    return addGroupLabel(store, groupId, label)
  }, [store, namesOwnGroup, groupId, label])

  const contextValue: GroupContextValue = React.useMemo(
    () => ({
      groupId,
      positional,
      hidden: isParentHidden,
      descriptionId,
      registerLabel,
    }),
    [groupId, positional, isParentHidden, descriptionId, registerLabel],
  )
  return (
    <GroupContext.Provider value={contextValue}>
      {children}
    </GroupContext.Provider>
  )
}

export namespace PopupMenuGroupValue {
  export interface Props extends PopupMenuGroupValueProps {}
}
