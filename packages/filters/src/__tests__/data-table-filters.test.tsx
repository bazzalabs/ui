import { act, renderHook } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createColumnConfigHelper } from '../core/columns/index.js'
import { DEFAULT_OPERATORS, determineNewOperator } from '../core/operators.js'
import type { FiltersState } from '../core/types.js'
import { useDataTableFilters } from '../hooks/use-data-table-filters.js'

// Dummy icon component for column configuration
const DummyIcon = <div />

// Define a dummy data type used for testing.
type TestData = {
  name: string
  status: string
}

// Sample data and column configurations.
const data: TestData[] = [
  { name: 'John', status: 'active' },
  { name: 'Jane', status: 'inactive' },
]

const helper = createColumnConfigHelper<TestData>()

const optionColumn = helper
  .option()
  .accessor((row) => row.status)
  .id('status')
  .displayName('Status')
  .icon(DummyIcon)
  .build()
const textColumn = helper
  .text()
  .accessor((row) => row.name)
  .id('name')
  .displayName('Name')
  .icon(DummyIcon)
  .build()

const columnsConfig = [optionColumn, textColumn] as const

// For option columns, supply static options that the hook uses.
const options = {
  status: [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
  ],
}

describe('useDataTableFilters', () => {
  it('should add an option filter value via addFilterValue', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
        options,
      }),
    )

    // Initially, no filters exist.
    expect(result.current.filters).toHaveLength(0)

    // Add a filter value for the option column.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, ['active'])
    })

    expect(result.current.filters).toHaveLength(1)
    const filter = result.current.filters[0]
    expect(filter?.columnId).toBe('status')
    // For an option column with a single value, the default operator is expected to be "single".
    expect(filter?.values).toEqual(['active'])
    expect(filter?.operator).toBe(DEFAULT_OPERATORS.option.single)
  })

  it('should update an existing option filter when adding new values', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
        options,
      }),
    )

    // Start by adding a single filter value.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, ['active'])
    })
    // Adding the same value again should not result in duplicates.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, ['active'])
    })
    expect(result.current.filters).toHaveLength(1)
    expect(result.current.filters[0]?.values).toEqual(['active'])

    // Add a different value.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, ['inactive'])
    })
    expect(result.current.filters).toHaveLength(1)
    expect(result.current.filters[0]?.values).toEqual(['active', 'inactive'])
    // Multiple selected values should cause the operator to switch to "multiple".
    expect(result.current.filters[0]?.operator).toBe(
      DEFAULT_OPERATORS.option.multiple,
    )
  })

  it('should remove an option filter value using removeFilterValue', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
        options,
      }),
    )

    // Add two filter values.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, [
        'active',
        'inactive',
      ])
    })
    expect(result.current.filters[0]?.values).toEqual(['active', 'inactive'])

    // Remove one value.
    act(() => {
      result.current.actions.removeFilterValue(optionColumn as any, ['active'])
    })
    expect(result.current.filters[0]?.values).toEqual(['inactive'])

    // Remove the last value; the filter should then be removed.
    act(() => {
      result.current.actions.removeFilterValue(optionColumn as any, [
        'inactive',
      ])
    })
    expect(result.current.filters).toHaveLength(0)
  })

  it('should set a text filter value using setFilterValue', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
      }),
    )

    // Set a filter for the text column.
    act(() => {
      result.current.actions.setFilterValue(textColumn as any, ['John'])
    })
    expect(result.current.filters).toHaveLength(1)
    const textFilter = result.current.filters.find((f) => f.columnId === 'name')
    expect(textFilter).toBeDefined()
    expect(textFilter!.values).toEqual(['John'])
    // The default operator for text columns should be "contains" (as defined in DEFAULT_OPERATORS).
    expect(textFilter!.operator).toBe(DEFAULT_OPERATORS.text.single)
  })

  it('should update the filter operator using setFilterOperator', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
      }),
    )

    // First, set a filter for the text column.
    act(() => {
      result.current.actions.setFilterValue(textColumn as any, ['Jane'])
    })
    let filter = result.current.filters.find((f) => f.columnId === 'name')
    expect(filter).toBeDefined()
    expect(filter!.operator).toBe(DEFAULT_OPERATORS.text.single)

    // Update the operator explicitly.
    act(() => {
      result.current.actions.setFilterOperator('name', 'does not contain')
    })
    filter = result.current.filters.find((f) => f.columnId === 'name')
    expect(filter).toBeDefined()
    expect(filter!.operator).toBe('does not contain')
  })

  it('should remove a filter using removeFilter', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
        options,
      }),
    )

    // Add filters for both the option and text columns.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, ['active'])
      result.current.actions.setFilterValue(textColumn as any, ['John'])
    })

    expect(result.current.filters).toHaveLength(2)

    // Remove the text filter.
    act(() => {
      result.current.actions.removeFilter('name')
    })
    expect(result.current.filters).toHaveLength(1)
    expect(result.current.filters[0]?.columnId).toBe('status')
  })

  it('should remove all filters using removeAllFilters', () => {
    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
        options,
      }),
    )

    // Add multiple filters.
    act(() => {
      result.current.actions.addFilterValue(optionColumn as any, ['active'])
      result.current.actions.setFilterValue(textColumn as any, ['Jane'])
    })
    expect(result.current.filters).toHaveLength(2)

    // Remove all filters.
    act(() => {
      result.current.actions.removeAllFilters()
    })
    expect(result.current.filters).toHaveLength(0)
  })

  it('should use the default filters state if provided', () => {
    const defaultFilters = [
      {
        columnId: 'status',
        type: 'option',
        operator: 'is',
        values: ['active'],
      },
      {
        columnId: 'name',
        type: 'text',
        operator: 'contains',
        values: ['John'],
      },
    ]

    const { result } = renderHook(() =>
      useDataTableFilters({
        strategy: 'client',
        data,
        columnsConfig,
        options,
        defaultFilters,
      }),
    )

    expect(result.current.filters).toHaveLength(2)
    expect(result.current.filters[0]).toEqual(defaultFilters[0])
    expect(result.current.filters[1]).toEqual(defaultFilters[1])
  })

  describe('controlled state', () => {
    const defaultFilters = [
      {
        columnId: 'status',
        type: 'option',
        operator: 'is',
        values: ['active'],
      },
    ]

    it('should throw an error if only one of filters or onFiltersChange is provided', () => {
      const { result: externalResult } = renderHook(() =>
        useState<FiltersState>(defaultFilters),
      )

      expect(() =>
        renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: externalResult.current[0],
          }),
        ),
      ).toThrowError()

      expect(() =>
        renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            onFiltersChange: externalResult.current[1],
          }),
        ),
      ).toThrowError()

      expect(() =>
        renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: externalResult.current[0],
            onFiltersChange: externalResult.current[1],
          }),
        ),
      ).not.toThrowError()
    })

    it('should use the default value provided by the external state', () => {
      const { result } = renderHook(() => {
        const [filters, setFilters] = useState<FiltersState>(defaultFilters)
        return {
          filtersState: filters,
          ...useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters,
            onFiltersChange: setFilters,
          }),
        }
      })
      expect(result.current.filters).toHaveLength(1)
      expect(result.current.filters).toEqual(defaultFilters)
    })

    it('should update the external state when filters change', () => {
      const { result } = renderHook(() => {
        const [filters, setFilters] = useState<FiltersState>(defaultFilters)
        return {
          filtersState: filters,
          ...useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters,
            onFiltersChange: setFilters,
          }),
        }
      })

      act(() => {
        result.current.actions.addFilterValue(optionColumn as any, ['inactive'])
      })

      expect(result.current.filters).toHaveLength(1)
      expect(result.current.filters[0]?.values).toEqual(['active', 'inactive'])

      expect(result.current.filtersState).toHaveLength(1)
      expect(result.current.filtersState[0]?.values).toEqual([
        'active',
        'inactive',
      ])
    })
  })

  describe('onFiltersChange handler variants', () => {
    describe('React Dispatch style handler (single parameter)', () => {
      it('should call handler with only nextFilters when using React Dispatch signature', () => {
        const mockSetFilters = vi.fn()

        const { result } = renderHook(() => {
          const [filters, setFilters] = useState<FiltersState>([])
          return {
            filtersState: filters,
            setFilters,
            ...useDataTableFilters({
              strategy: 'client',
              data,
              columnsConfig,
              options,
              filters,
              onFiltersChange: mockSetFilters, // React Dispatch style: 1 parameter
            }),
          }
        })

        // Add a filter to trigger the handler
        act(() => {
          result.current.actions.addFilterValue(optionColumn as any, ['active'])
        })

        // Verify the handler was called with only nextFilters
        expect(mockSetFilters).toHaveBeenCalledTimes(1)
        expect(mockSetFilters).toHaveBeenCalledWith([
          {
            columnId: 'status',
            type: 'option',
            operator: 'is',
            values: ['active'],
          },
        ])

        // Verify it was NOT called with 2 parameters
        expect(mockSetFilters.mock.calls[0]).toHaveLength(1)
      })
    })

    describe('Custom handler style (prev and next parameters)', () => {
      it('should call handler with both prevFilters and nextFilters when using custom signature', () => {
        const mockHandler = vi.fn(
          (_prev: FiltersState, _next: FiltersState, _context?: any) => {},
        )
        const initialFilters: FiltersState = [
          {
            columnId: 'status',
            type: 'option',
            operator: 'is',
            values: ['active'],
          },
        ]

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: initialFilters,
            onFiltersChange: mockHandler, // Custom style: 3 parameters
          }),
        )

        // Add another filter value
        act(() => {
          result.current.actions.addFilterValue(optionColumn as any, [
            'inactive',
          ])
        })

        // Verify the handler was called with both prev and next
        expect(mockHandler).toHaveBeenCalledTimes(1)
        expect(mockHandler).toHaveBeenCalledWith(
          // prevFilters
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
          ],
          // nextFilters
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is any of',
              values: ['active', 'inactive'],
            },
          ],
          // context
          undefined,
        )

        // Verify it was called with exactly 2 parameters
        expect(mockHandler.mock.calls[0]).toHaveLength(3)
      })

      it('should provide correct prev and next values when removing filters', () => {
        const mockHandler = vi.fn(
          (_prev: FiltersState, _next: FiltersState, _context?: any) => {},
        )
        const initialFilters: FiltersState = [
          {
            columnId: 'status',
            type: 'option',
            operator: 'is any of',
            values: ['active', 'inactive'],
          },
        ]

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: initialFilters,
            onFiltersChange: mockHandler,
          }),
        )

        // Remove a filter value
        act(() => {
          result.current.actions.removeFilterValue(optionColumn as any, [
            'inactive',
          ])
        })

        expect(mockHandler).toHaveBeenCalledWith(
          // prevFilters - had both values
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is any of',
              values: ['active', 'inactive'],
            },
          ],
          // nextFilters - only has 'active' and operator switched back to singular
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
          ],
          undefined,
        )
      })

      it('should work with mixed usage patterns in a real scenario', () => {
        const changes: Array<{ prev: FiltersState; next: FiltersState }> = []

        const { result } = renderHook(() => {
          const [filters, setFilters] = useState<FiltersState>([])
          return {
            externalFilters: filters,
            ...useDataTableFilters({
              strategy: 'client',
              data,
              columnsConfig,
              options,
              filters,
              onFiltersChange: (prev, next) => {
                changes.push({ prev, next })
                setFilters(next)
              },
            }),
          }
        })

        // Sequence of operations
        act(() => {
          // Add initial filter
          result.current.actions.addFilterValue(optionColumn as any, ['active'])
        })

        act(() => {
          // Add text filter
          result.current.actions.setFilterValue(textColumn as any, ['John'])
        })

        act(() => {
          // Remove all filters
          result.current.actions.removeAllFilters()
        })

        // Verify all changes were tracked correctly
        expect(changes).toHaveLength(3)

        // First change: empty to single filter
        expect(changes[0]).toEqual({
          prev: [],
          next: [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
          ],
        })

        // Second change: one filter to two filters
        expect(changes[1]?.prev).toHaveLength(1)
        expect(changes[1]?.next).toHaveLength(2)

        // Third change: two filters to empty
        expect(changes[2]?.prev).toHaveLength(2)
        expect(changes[2]?.next).toEqual([])
      })
    })
  })

  describe('Batch actions', () => {
    it('should execute multiple filter operations atomically', () => {
      const { result } = renderHook(() =>
        useDataTableFilters({
          strategy: 'client',
          data,
          columnsConfig,
          options,
        }),
      )

      // Initially, no filters exist
      expect(result.current.filters).toHaveLength(0)

      // Use batch to add multiple filters at once
      act(() => {
        result.current.actions.batch((batch) => {
          batch.addFilterValue(optionColumn as any, ['active'])
          batch.setFilterValue(textColumn as any, ['John'])
        })
      })

      // Both filters should be added in a single state update
      expect(result.current.filters).toHaveLength(2)
      expect(result.current.filters[0]?.columnId).toBe('status')
      expect(result.current.filters[0]?.values).toEqual(['active'])
      expect(result.current.filters[1]?.columnId).toBe('name')
      expect(result.current.filters[1]?.values).toEqual(['John'])
    })

    it('should work with controlled state and onFiltersChange', () => {
      const mockHandler = vi.fn()
      const { result } = renderHook(() => {
        const [filters, setFilters] = useState<FiltersState>([])
        return {
          externalFilters: filters,
          ...useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters,
            onFiltersChange: (prev, next) => {
              mockHandler(prev, next)
              setFilters(next)
            },
          }),
        }
      })

      act(() => {
        result.current.actions.batch((batch) => {
          batch.addFilterValue(optionColumn as any, ['active'])
          batch.setFilterValue(textColumn as any, ['Jane'])
          batch.setFilterOperator('status', 'is not')
        })
      })

      // Should trigger onFiltersChange only once with the final result
      expect(mockHandler).toHaveBeenCalledTimes(1)
      expect(mockHandler).toHaveBeenCalledWith(
        [], // prev (empty)
        [
          {
            columnId: 'status',
            type: 'option',
            operator: 'is not', // Updated by setFilterOperator
            values: ['active'],
          },
          {
            columnId: 'name',
            type: 'text',
            operator: 'contains',
            values: ['Jane'],
          },
        ], // next (final state)
      )
    })

    it('should handle removal operations in batch', () => {
      const initialFilters: FiltersState = [
        {
          columnId: 'status',
          type: 'option',
          operator: 'is any of',
          values: ['active', 'inactive'],
        },
        {
          columnId: 'name',
          type: 'text',
          operator: 'contains',
          values: ['John'],
        },
      ]

      const { result } = renderHook(() =>
        useDataTableFilters({
          strategy: 'client',
          data,
          columnsConfig,
          options,
          defaultFilters: initialFilters,
        }),
      )

      act(() => {
        result.current.actions.batch((batch) => {
          // Remove one value from multi-select (should transition operator)
          batch.removeFilterValue(optionColumn as any, ['inactive'])
          // Remove entire text filter
          batch.removeFilter('name')
        })
      })

      expect(result.current.filters).toHaveLength(1)

      const remainingFilter = result.current.filters[0]
      expect(remainingFilter?.columnId).toBe('status')
      expect(remainingFilter?.operator).toBe('is') // Should transition back to single
      expect(remainingFilter?.values).toEqual(['active'])
    })

    it('should handle removeAllFilters in batch with subsequent operations', () => {
      const initialFilters: FiltersState = [
        {
          columnId: 'status',
          type: 'option',
          operator: 'is',
          values: ['active'],
        },
        {
          columnId: 'name',
          type: 'text',
          operator: 'contains',
          values: ['John'],
        },
      ]

      const { result } = renderHook(() =>
        useDataTableFilters({
          strategy: 'client',
          data,
          columnsConfig,
          options,
          defaultFilters: initialFilters,
        }),
      )

      act(() => {
        result.current.actions.batch((batch) => {
          // Clear all existing filters
          batch.removeAllFilters()
          // Add new filters
          batch.addFilterValue(optionColumn as any, ['inactive'])
          batch.setFilterValue(textColumn as any, ['Jane'])
        })
      })

      expect(result.current.filters).toHaveLength(2)

      const statusFilter = result.current.filters.find(
        (f) => f.columnId === 'status',
      )
      expect(statusFilter?.values).toEqual(['inactive'])

      const nameFilter = result.current.filters.find(
        (f) => f.columnId === 'name',
      )
      expect(nameFilter?.values).toEqual(['Jane'])
    })

    it('should preserve all filter properties during batch operations', () => {
      const { result } = renderHook(() =>
        useDataTableFilters({
          strategy: 'client',
          data,
          columnsConfig,
          options,
        }),
      )

      act(() => {
        result.current.actions.batch((batch) => {
          batch.setFilterValue(optionColumn as any, ['active', 'inactive'])
          batch.setFilterValue(textColumn as any, ['properties-test'])
        })
      })

      const statusFilter = result.current.filters.find(
        (f) => f.columnId === 'status',
      )
      const nameFilter = result.current.filters.find(
        (f) => f.columnId === 'name',
      )

      // Verify all properties are correctly set
      expect(statusFilter).toEqual({
        columnId: 'status',
        type: 'option',
        operator: 'is any of',
        values: ['active', 'inactive'],
      })

      expect(nameFilter).toEqual({
        columnId: 'name',
        type: 'text',
        operator: 'contains',
        values: ['properties-test'],
      })
    })
  })

  describe('Actions context', () => {
    // Test data setup
    type TestContext = {
      userId: string
      action: string
      timestamp: Date
      metadata?: Record<string, any>
    }

    const createTestContext = (
      action: string,
      metadata?: Record<string, any>,
    ): TestContext => ({
      userId: 'test-user-123',
      action,
      timestamp: new Date(),
      metadata,
    })

    describe('Individual Action Context Passing', () => {
      it('should pass context through addFilterValue with custom handler', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('add_filter_value', {
          column: 'status',
        })

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: [],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.addFilterValue(
            optionColumn as any,
            ['active'],
            testContext,
          )
        })

        expect(mockHandler).toHaveBeenCalledWith(
          [], // prev
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
          ], // next
          testContext, // context
        )
      })

      it('should pass context through removeFilterValue', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('remove_filter_value')

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: [
              {
                columnId: 'status',
                type: 'option',
                operator: 'is any of',
                values: ['active', 'inactive'],
              },
            ],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.removeFilterValue(
            optionColumn as any,
            ['inactive'],
            testContext,
          )
        })

        expect(mockHandler).toHaveBeenCalledWith(
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is any of',
              values: ['active', 'inactive'],
            },
          ], // prev
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
          ], // next
          testContext, // context
        )
      })

      it('should pass context through setFilterValue', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('set_filter_value', {
          filterType: 'text',
        })

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            filters: [],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.setFilterValue(
            textColumn as any,
            ['John'],
            testContext,
          )
        })

        expect(mockHandler).toHaveBeenCalledWith(
          [], // prev
          [
            {
              columnId: 'name',
              type: 'text',
              operator: 'contains',
              values: ['John'],
            },
          ], // next
          testContext, // context
        )
      })

      it('should pass context through setFilterOperator', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('set_filter_operator')

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            filters: [
              {
                columnId: 'name',
                type: 'text',
                operator: 'contains',
                values: ['John'],
              },
            ],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.setFilterOperator(
            'name',
            'does not contain',
            testContext,
          )
        })

        expect(mockHandler).toHaveBeenCalledWith(
          [
            {
              columnId: 'name',
              type: 'text',
              operator: 'contains',
              values: ['John'],
            },
          ], // prev
          [
            {
              columnId: 'name',
              type: 'text',
              operator: 'does not contain',
              values: ['John'],
            },
          ], // next
          testContext, // context
        )
      })

      it('should pass context through removeFilter', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('remove_filter', {
          columnId: 'status',
        })

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: [
              {
                columnId: 'status',
                type: 'option',
                operator: 'is',
                values: ['active'],
              },
              {
                columnId: 'name',
                type: 'text',
                operator: 'contains',
                values: ['John'],
              },
            ],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.removeFilter('status', testContext)
        })

        expect(mockHandler).toHaveBeenCalledWith(
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
            {
              columnId: 'name',
              type: 'text',
              operator: 'contains',
              values: ['John'],
            },
          ], // prev
          [
            {
              columnId: 'name',
              type: 'text',
              operator: 'contains',
              values: ['John'],
            },
          ], // next
          testContext, // context
        )
      })

      it('should pass context through removeAllFilters', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('remove_all_filters')

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: [
              {
                columnId: 'status',
                type: 'option',
                operator: 'is',
                values: ['active'],
              },
            ],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.removeAllFilters(testContext)
        })

        expect(mockHandler).toHaveBeenCalledWith(
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is',
              values: ['active'],
            },
          ], // prev
          [], // next
          testContext, // context
        )
      })
    })

    describe('Batch Action Context Passing', () => {
      it('should pass context through batch operations', () => {
        const mockHandler = vi.fn(
          (
            _prev: FiltersState,
            _next: FiltersState,
            _context?: TestContext,
          ) => {},
        )
        const testContext = createTestContext('batch_operation', {
          operations: ['add_filter', 'set_filter', 'set_operator'],
          batchSize: 3,
        })

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: [],
            onFiltersChange: mockHandler,
          }),
        )

        act(() => {
          result.current.actions.batch((batch) => {
            batch.addFilterValue(optionColumn as any, ['active'])
            batch.setFilterValue(textColumn as any, ['John'])
            batch.setFilterOperator('status', 'is not')
          }, testContext)
        })

        // Batch operations should trigger handler only once with the final context
        expect(mockHandler).toHaveBeenCalledTimes(1)
        expect(mockHandler).toHaveBeenCalledWith(
          [], // prev
          [
            {
              columnId: 'status',
              type: 'option',
              operator: 'is not', // Changed by setFilterOperator
              values: ['active'],
            },
            {
              columnId: 'name',
              type: 'text',
              operator: 'contains',
              values: ['John'],
            },
          ], // next
          testContext, // context
        )
      })
    })

    describe('Context with Different Handler Types', () => {
      it('should not pass context to React Dispatch style handlers', () => {
        const mockSetFilters = vi.fn()
        const testContext = createTestContext('dispatch_style')

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data,
            columnsConfig,
            options,
            filters: [],
            onFiltersChange: mockSetFilters, // React Dispatch style (1 parameter)
          }),
        )

        act(() => {
          result.current.actions.addFilterValue(
            optionColumn as any,
            ['active'],
            testContext,
          )
        })

        // React Dispatch style should only receive the new filters state
        expect(mockSetFilters).toHaveBeenCalledTimes(1)
        expect(mockSetFilters).toHaveBeenCalledWith([
          {
            columnId: 'status',
            type: 'option',
            operator: 'is',
            values: ['active'],
          },
        ])

        // Verify it was called with exactly 1 parameter (no context)
        expect(mockSetFilters.mock.calls[0]).toHaveLength(1)
      })
    })
  })
  describe('Faceted options', () => {
    // Test data for faceted options testing
    type FacetedTestData = {
      id: number
      status: string
      category: string[]
      age: number
      score: bigint
    }

    const facetedData: FacetedTestData[] = [
      {
        id: 1,
        status: 'active',
        category: ['electronics'],
        age: 25,
        score: 100n,
      },
      { id: 2, status: 'inactive', category: ['books'], age: 30, score: 200n },
      {
        id: 3,
        status: 'pending',
        category: ['electronics', 'books'],
        age: 35,
        score: 150n,
      },
    ]

    const facetedHelper = createColumnConfigHelper<FacetedTestData>()

    // Column configurations for faceted testing
    const statusColumn = facetedHelper
      .option()
      .accessor((row) => row.status)
      .id('status')
      .displayName('Status')
      .build()

    const categoryColumn = facetedHelper
      .multiOption()
      .accessor((row) => row.category)
      .id('category')
      .displayName('Category')
      .build()

    const ageColumn = facetedHelper
      .number()
      .accessor((row) => row.age)
      .id('age')
      .displayName('Age')
      .build()

    const scoreColumn = facetedHelper
      .bigint()
      .accessor((row) => row.score)
      .id('score')
      .displayName('Score')
      .build()

    describe('option', () => {
      it('should inject valid faceted options into option column config', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
            { value: 'pending', label: 'Pending' },
          ],
        }

        const faceted = {
          status: new Map([
            ['active', 5],
            ['inactive', 3],
            ['pending', 2],
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted,
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')
        expect(statusCol).toBeDefined()

        // Verify faceted options are accessible via getFacetedUniqueValues
        const facetedUniqueValues = statusCol?.getFacetedUniqueValues()
        expect(facetedUniqueValues).toBeInstanceOf(Map)
        expect(facetedUniqueValues?.get('active')).toBe(5)
        expect(facetedUniqueValues?.get('inactive')).toBe(3)
        expect(facetedUniqueValues?.get('pending')).toBe(2)
      })

      it('should populate counts in options from faceted data', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
            { value: 'pending', label: 'Pending' },
          ],
        }

        const faceted = {
          status: new Map([
            ['active', 10],
            ['inactive', 7],
            ['pending', 4],
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted,
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')
        const optionsWithCounts = statusCol?.getOptions()

        expect(optionsWithCounts).toBeDefined()
        expect(
          optionsWithCounts?.find((o) => o.value === 'active')?.count,
        ).toBe(10)
        expect(
          optionsWithCounts?.find((o) => o.value === 'inactive')?.count,
        ).toBe(7)
        expect(
          optionsWithCounts?.find((o) => o.value === 'pending')?.count,
        ).toBe(4)
      })

      it('should default to count 0 for options not in faceted data', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
            { value: 'archived', label: 'Archived' }, // Not in faceted data
          ],
        }

        const faceted = {
          status: new Map([
            ['active', 5],
            ['inactive', 3],
            // 'archived' is missing
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted,
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')
        const optionsWithCounts = statusCol?.getOptions()

        expect(
          optionsWithCounts?.find((o) => o.value === 'archived')?.count,
        ).toBe(0)
      })

      it('should ignore invalid faceted options (not a Map)', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ],
        }

        // Invalid: array instead of Map
        const invalidFaceted = {
          status: ['active', 'inactive'],
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted: invalidFaceted as any,
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')

        // Check the column config directly - facetedOptions should not be set
        expect(statusCol?.facetedOptions).toBeUndefined()
      })

      it('should ignore faceted options with non-string keys', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ],
        }

        // Invalid: Map with number keys
        const invalidFaceted = {
          status: new Map([
            [1, 5],
            [2, 3],
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted: invalidFaceted as any,
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')

        // Check the column config directly - facetedOptions should not be set
        expect(statusCol?.facetedOptions).toBeUndefined()
      })

      it('should ignore faceted options with non-number values', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ],
        }

        // Invalid: Map with string values instead of numbers
        const invalidFaceted = {
          status: new Map([
            ['active', '5'],
            ['inactive', '3'],
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted: invalidFaceted as any,
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')

        // Check the column config directly - facetedOptions should not be set
        expect(statusCol?.facetedOptions).toBeUndefined()
      })
    })

    describe('multi-option', () => {
      it('should inject valid faceted options into multiOption column config', () => {
        const staticOptions = {
          category: [
            { value: 'electronics', label: 'Electronics' },
            { value: 'books', label: 'Books' },
            { value: 'clothing', label: 'Clothing' },
          ],
        }

        const faceted = {
          category: new Map([
            ['electronics', 8],
            ['books', 12],
            ['clothing', 5],
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [categoryColumn],
            options: staticOptions,
            faceted,
          }),
        )

        const categoryCol = result.current.columns.find(
          (c) => c.id === 'category',
        )
        expect(categoryCol).toBeDefined()

        const facetedUniqueValues = categoryCol?.getFacetedUniqueValues()
        expect(facetedUniqueValues).toBeInstanceOf(Map)
        expect(facetedUniqueValues?.get('electronics')).toBe(8)
        expect(facetedUniqueValues?.get('books')).toBe(12)
        expect(facetedUniqueValues?.get('clothing')).toBe(5)
      })
    })

    describe('number', () => {
      it('should inject valid min/max tuple into number column config', () => {
        const faceted = {
          age: [18, 65] as [number, number],
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [ageColumn],
            faceted,
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        expect(ageCol).toBeDefined()

        const minMax = ageCol?.getFacetedMinMaxValues()
        expect(minMax).toEqual([18, 65])
      })

      it('should ignore invalid min/max tuple (not an array)', () => {
        const invalidFaceted = {
          age: 50, // Invalid: number instead of tuple
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [ageColumn],
            faceted: invalidFaceted as any,
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        const minMax = ageCol?.getFacetedMinMaxValues()

        // Should return undefined when not properly injected
        expect(minMax).toBeUndefined()
      })

      it('should ignore invalid min/max tuple (wrong length)', () => {
        const invalidFaceted = {
          age: [18, 65, 100], // Invalid: 3 elements instead of 2
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [ageColumn],
            faceted: invalidFaceted as any,
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        const minMax = ageCol?.getFacetedMinMaxValues()

        expect(minMax).toBeUndefined()
      })

      it('should ignore invalid min/max tuple (wrong type - strings)', () => {
        const invalidFaceted = {
          age: ['18', '65'], // Invalid: strings instead of numbers
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [ageColumn],
            faceted: invalidFaceted as any,
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        const minMax = ageCol?.getFacetedMinMaxValues()

        expect(minMax).toBeUndefined()
      })

      it('should ignore invalid min/max tuple (bigint instead of number)', () => {
        const invalidFaceted = {
          age: [18n, 65n], // Invalid: bigint instead of number
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [ageColumn],
            faceted: invalidFaceted as any,
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        const minMax = ageCol?.getFacetedMinMaxValues()

        expect(minMax).toBeUndefined()
      })
    })

    describe('bigint', () => {
      it('should inject valid min/max tuple into bigint column config', () => {
        const faceted = {
          score: [0n, 1000n] as [bigint, bigint],
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [scoreColumn],
            faceted,
          }),
        )

        const scoreCol = result.current.columns.find((c) => c.id === 'score')
        expect(scoreCol).toBeDefined()

        const minMax = scoreCol?.getFacetedMinMaxValues()
        expect(minMax).toEqual([0n, 1000n])
      })

      it('should ignore invalid min/max tuple for bigint (wrong type - numbers)', () => {
        const invalidFaceted = {
          score: [0, 1000], // Invalid: numbers instead of bigints
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [scoreColumn],
            faceted: invalidFaceted as any,
          }),
        )

        const scoreCol = result.current.columns.find((c) => c.id === 'score')
        const minMax = scoreCol?.getFacetedMinMaxValues()

        expect(minMax).toBeUndefined()
      })

      it('should ignore invalid min/max tuple for bigint (mixed types)', () => {
        const invalidFaceted = {
          score: [0n, 1000], // Invalid: mixed bigint and number
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [scoreColumn],
            faceted: invalidFaceted as any,
          }),
        )

        const scoreCol = result.current.columns.find((c) => c.id === 'score')
        const minMax = scoreCol?.getFacetedMinMaxValues()

        expect(minMax).toBeUndefined()
      })
    })

    describe('Client vs. server strategy behavior', () => {
      it('should compute from data in client strategy even when faceted is provided', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
            { value: 'pending', label: 'Pending' },
          ],
        }

        // Provide faceted data with different counts
        const faceted = {
          status: new Map([
            ['active', 100],
            ['inactive', 50],
            ['pending', 25],
          ]),
        }

        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client', // Client strategy
            data: facetedData, // Has 1 active, 1 inactive, 1 pending
            columnsConfig: [statusColumn],
            options: staticOptions,
            faceted, // This should be ignored in client mode
          }),
        )

        const statusCol = result.current.columns.find((c) => c.id === 'status')
        const facetedValues = statusCol?.getFacetedUniqueValues()

        // Client strategy should compute from actual data, not use faceted
        expect(facetedValues?.get('active')).toBe(1)
        expect(facetedValues?.get('inactive')).toBe(1)
        expect(facetedValues?.get('pending')).toBe(1)
      })

      it('should return undefined for number min/max in server strategy without faceted data', () => {
        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'server',
            data: facetedData,
            columnsConfig: [ageColumn],
            // No faceted parameter provided
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        const minMax = ageCol?.getFacetedMinMaxValues()

        // Server strategy without faceted data should return undefined
        expect(minMax).toBeUndefined()
      })

      it('should compute min/max from data in client strategy', () => {
        const { result } = renderHook(() =>
          useDataTableFilters({
            strategy: 'client',
            data: facetedData, // Ages: 25, 30, 35
            columnsConfig: [ageColumn],
          }),
        )

        const ageCol = result.current.columns.find((c) => c.id === 'age')
        const minMax = ageCol?.getFacetedMinMaxValues()

        // Client strategy should compute from data
        expect(minMax).toEqual([25, 35])
      })
    })

    describe('Edge cases & integration', () => {
      it('should work correctly when faceted options change dynamically', () => {
        const staticOptions = {
          status: [
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ],
        }

        const { result, rerender } = renderHook(
          ({ faceted }) =>
            useDataTableFilters({
              strategy: 'server',
              data: facetedData,
              columnsConfig: [statusColumn],
              options: staticOptions,
              faceted,
            }),
          {
            initialProps: {
              faceted: {
                status: new Map([
                  ['active', 10],
                  ['inactive', 5],
                ]),
              },
            },
          },
        )

        let statusCol = result.current.columns.find((c) => c.id === 'status')
        expect(statusCol?.getFacetedUniqueValues()?.get('active')).toBe(10)

        // Update faceted data
        rerender({
          faceted: {
            status: new Map([
              ['active', 20],
              ['inactive', 15],
            ]),
          },
        })

        statusCol = result.current.columns.find((c) => c.id === 'status')
        expect(statusCol?.getFacetedUniqueValues()?.get('active')).toBe(20)
        expect(statusCol?.getFacetedUniqueValues()?.get('inactive')).toBe(15)
      })
    })
  })
})

describe('determineNewOperator function', () => {
  it('should return the same operator when the number of values does not change', () => {
    const newOp = determineNewOperator('text', ['foo'], ['bar'], 'contains')
    expect(newOp).toBe('contains')
  })

  it('should switch to the single value operator when transitioning from multiple values to a single value', () => {
    // For a number column using a range operator, transitioning from two values to a single value
    // should update from "is between" to "is".
    const newOp = determineNewOperator('number', [5, 10], [5], 'is between')
    expect(newOp).toBe('is')
  })
})
