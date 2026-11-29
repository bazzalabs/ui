import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { render, screen, waitFor } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { Combobox } from '../combobox/index.js'
import { Select } from '../select/index.js'

// Select and Combobox inside a Base UI `Field` (UI-761), and the input that
// validates them inside a form or outside one. In a browser: the label and
// description are read from the accessibility tree, focus moves, and a form
// validates natively.

const ITEMS = { apple: 'Apple', banana: 'Banana' }

interface ControlProps {
  name?: string
  required?: boolean
  disabled?: boolean
  multiple?: boolean
  defaultValue?: string
  defaultValues?: string[]
  /** The trigger's or the input's own `id`. */
  controlId?: string
  /** The consumer's own ARIA on the trigger or the input. */
  aria?: React.AriaAttributes
  /** A `Combobox.Clear` beside the input (Combobox only). */
  clearable?: boolean
}

function SelectControl({
  multiple,
  defaultValue,
  controlId,
  aria,
  clearable: _,
  ...props
}: ControlProps) {
  return (
    <Select.Root
      {...props}
      multiple={multiple}
      defaultValue={defaultValue}
      items={ITEMS}
    >
      <Select.Trigger {...aria} id={controlId} data-testid="control">
        <Select.Value placeholder="Pick a fruit" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            <Select.Surface>
              <Select.List>
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="banana">Banana</Select.Item>
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

function ComboboxControl({
  multiple,
  defaultValue,
  controlId,
  aria,
  clearable,
  ...props
}: ControlProps) {
  return (
    <Combobox.Root
      {...props}
      multiple={multiple}
      defaultValue={defaultValue}
      items={ITEMS}
    >
      <Combobox.Input
        {...aria}
        id={controlId}
        data-testid="control"
        placeholder="Pick a fruit"
      />
      {clearable && <Combobox.Clear>Clear</Combobox.Clear>}
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                <Combobox.Item value="apple">Apple</Combobox.Item>
                <Combobox.Item value="banana">Banana</Combobox.Item>
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

const controls: Array<[string, (props: ControlProps) => React.ReactElement]> = [
  ['Select', SelectControl],
  ['Combobox', ComboboxControl],
]

function control(): HTMLElement {
  return screen.getByTestId('control')
}

async function pick(label: string): Promise<void> {
  await userEvent.click(control())
  await userEvent.click(await screen.findByRole('option', { name: label }))
  await waitFor(() =>
    expect(screen.queryByRole('option', { name: label })).toBeNull(),
  )
}

/** Submits the form through its button, as a person does. */
async function submit(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }))
}

function submittedEntries(form: HTMLFormElement): Array<[string, string]> {
  return [...new FormData(form).entries()].map(([key, value]) => [
    key,
    String(value),
  ])
}

describe.each(controls)('%s inside a Base UI Field', (_, Control) => {
  it("keeps the consumer's aria-invalid and aria-required while the Field is valid", () => {
    render(
      <Field.Root invalid={false}>
        <Control aria={{ 'aria-invalid': true, 'aria-required': true }} />
      </Field.Root>,
    )

    expect(control()).toHaveAttribute('aria-invalid', 'true')
    expect(control()).toHaveAttribute('aria-required', 'true')
  })

  it("marks it aria-invalid over the consumer's while the Field is invalid", () => {
    render(
      <Field.Root invalid>
        <Control aria={{ 'aria-invalid': false }} />
      </Field.Root>,
    )

    expect(control()).toHaveAttribute('aria-invalid', 'true')
  })

  it("isn't submitted while the Field disables it", async () => {
    const onFormSubmit = vi.fn()
    const { container } = render(
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="fruit" disabled>
          <Control defaultValue="banana" />
        </Field.Root>
        <Field.Root name="other">
          <Control defaultValue="apple" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    expect(submittedEntries(form)).toEqual([['other', 'apple']])
    await submit()
    await waitFor(() => expect(onFormSubmit).toHaveBeenCalledTimes(1))
    expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ other: 'apple' })
  })

  it("isn't submitted while it's disabled itself, single or multiple", async () => {
    const onFormSubmit = vi.fn()
    const { container } = render(
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="fruit">
          <Control defaultValue="banana" disabled />
        </Field.Root>
        <Field.Root name="fruits">
          <Control multiple defaultValues={['apple', 'banana']} disabled />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    expect(submittedEntries(form)).toEqual([])
    await submit()
    await waitFor(() => expect(onFormSubmit).toHaveBeenCalledTimes(1))
    expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({})
  })

  it('shows Field.Validity its value before and after a pick', async () => {
    render(
      <Field.Root validationMode="onChange">
        <Control defaultValue="banana" />
        <Field.Validity>
          {(state) => (
            <output data-testid="validity">
              {JSON.stringify([state.initialValue, state.value])}
            </output>
          )}
        </Field.Validity>
      </Field.Root>,
    )
    const validity = () => screen.getByTestId('validity').textContent

    await waitFor(() => expect(validity()).toBe('["banana",null]'))
    await pick('Apple')
    await waitFor(() => expect(validity()).toBe('["banana","apple"]'))
  })

  it('shows Field.Validity its values with multiple', async () => {
    render(
      <Field.Root validationMode="onChange">
        <Control multiple />
        <Field.Validity>
          {(state) => (
            <output data-testid="validity">
              {JSON.stringify(state.value)}
            </output>
          )}
        </Field.Validity>
      </Field.Root>,
    )

    await userEvent.click(control())
    await userEvent.click(await screen.findByRole('option', { name: 'Apple' }))
    await waitFor(() =>
      expect(screen.getByTestId('validity')).toHaveTextContent('["apple"]'),
    )
  })

  it('is named by Field.Label and described by Field.Description and Field.Error', async () => {
    render(
      <Field.Root invalid>
        <Field.Label>Fruit</Field.Label>
        <Control />
        <Field.Description>Your favourite</Field.Description>
        <Field.Error match>Pick one</Field.Error>
      </Field.Root>,
    )

    await waitFor(() => expect(control()).toHaveAccessibleName('Fruit'))
    expect(control()).toHaveAccessibleDescription('Your favourite Pick one')
    await waitFor(() => expect(control().id).not.toBe(''))
    expect(screen.getByText('Fruit')).toHaveAttribute('for', control().id)
    // Also by id, as Base UI's own controls are, so a `render` element that
    // isn't labelable is named too
    expect(control()).toHaveAttribute(
      'aria-labelledby',
      screen.getByText('Fruit').id,
    )
  })

  it('is labelled by Field.Label through its own id when it has one', async () => {
    render(
      <Field.Root>
        <Field.Label>Fruit</Field.Label>
        <Control controlId="my-fruit" />
      </Field.Root>,
    )

    await waitFor(() =>
      expect(screen.getByText('Fruit')).toHaveAttribute('for', 'my-fruit'),
    )
    expect(control()).toHaveAttribute('id', 'my-fruit')
    expect(control()).toHaveAccessibleName('Fruit')
  })

  it("is disabled by the Field's disabled", () => {
    render(
      <Field.Root disabled>
        <Field.Label>Fruit</Field.Label>
        <Control />
      </Field.Root>,
    )

    expect(control()).toBeDisabled()
    expect(control()).toHaveAttribute('data-disabled')
  })

  it('is invalid while the Field is', () => {
    const { rerender } = render(
      <Field.Root invalid={false}>
        <Control />
      </Field.Root>,
    )
    expect(control()).not.toHaveAttribute('aria-invalid')
    expect(control()).not.toHaveAttribute('data-invalid')

    rerender(
      <Field.Root invalid>
        <Control />
      </Field.Root>,
    )
    expect(control()).toHaveAttribute('aria-invalid', 'true')
    expect(control()).toHaveAttribute('data-invalid')
  })

  it('validates required on submit, focuses the control, and submits its value once picked', async () => {
    const onFormSubmit = vi.fn()
    render(
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="fruit">
          <Field.Label>Fruit</Field.Label>
          <Control required />
          <Field.Error data-testid="error" match="valueMissing">
            Pick one
          </Field.Error>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>,
    )

    await submit()

    expect(onFormSubmit).not.toHaveBeenCalled()
    await waitFor(() => expect(control()).toHaveAttribute('data-invalid'))
    expect(control()).toHaveAttribute('aria-invalid', 'true')
    expect(control()).toHaveFocus()
    expect(screen.getByTestId('error')).toHaveTextContent('Pick one')

    await pick('Apple')
    await submit()

    await waitFor(() => expect(onFormSubmit).toHaveBeenCalledTimes(1))
    expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ fruit: 'apple' })
    expect(control()).toHaveAttribute('data-valid')
    expect(control()).not.toHaveAttribute('aria-invalid')
  })

  it('is not touched while its popup has focus', async () => {
    render(
      <Field.Root>
        <Field.Label>Fruit</Field.Label>
        <Control />
      </Field.Root>,
    )

    await userEvent.click(control())
    await screen.findByRole('option', { name: 'Apple' })
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(control()).not.toHaveAttribute('data-touched')
  })

  it('submits its value with a form under the Field name', async () => {
    const { container } = render(
      <form>
        <Field.Root name="fruit">
          <Control defaultValue="banana" />
        </Field.Root>
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    expect(submittedEntries(form)).toEqual([['fruit', 'banana']])
  })

  it('is touched once it loses focus, and dirty and filled once a value is picked', async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <Field.Root>
          <Field.Label>Fruit</Field.Label>
          <Control />
        </Field.Root>
      </>,
    )
    expect(control()).not.toHaveAttribute('data-touched')
    expect(control()).not.toHaveAttribute('data-dirty')
    expect(control()).not.toHaveAttribute('data-filled')

    control().focus()
    await waitFor(() => expect(control()).toHaveAttribute('data-focused'))
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    await waitFor(() => expect(control()).toHaveAttribute('data-touched'))
    expect(control()).not.toHaveAttribute('data-focused')

    await pick('Apple')
    await waitFor(() => expect(control()).toHaveAttribute('data-dirty'))
    expect(control()).toHaveAttribute('data-filled')
  })

  it('validates on blur in onBlur mode, after a dismissal moves focus away', async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <Field.Root
          validationMode="onBlur"
          validate={(value) => (value == null ? 'Pick one' : null)}
        >
          <Field.Label>Fruit</Field.Label>
          <Control />
        </Field.Root>
      </>,
    )

    await userEvent.click(control())
    await screen.findByRole('option', { name: 'Apple' })
    // A modal Select's backdrop takes the press: an outside press all the same
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }), {
      force: true,
    })
    await waitFor(() =>
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull(),
    )

    await waitFor(() => expect(control()).toHaveAttribute('data-invalid'))
    expect(control()).toHaveAttribute('data-touched')
  })
})

describe.each(controls)('%s outside a Field', (_, Control) => {
  it('shows no Field state, and its id stays as it was', async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <Control />
      </>,
    )
    const id = control().getAttribute('id')

    control().focus()
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    await pick('Apple')

    expect(control().getAttribute('id')).toBe(id)
    for (const attribute of [
      'aria-invalid',
      'aria-describedby',
      'data-valid',
      'data-invalid',
      'data-touched',
      'data-dirty',
      'data-filled',
      'data-focused',
    ]) {
      expect(control()).not.toHaveAttribute(attribute)
    }
  })

  it('keeps the form from submitting while required has no value', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Control required />
        <button type="submit">Submit</button>
      </form>,
    )

    await submit()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(control()).toHaveFocus()

    await pick('Apple')
    await submit()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('keeps the form from submitting while required has no values (multiple)', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Control name="fruits" multiple required />
        <button type="submit">Submit</button>
      </form>,
    )

    await submit()
    expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.click(control())
    await userEvent.click(await screen.findByRole('option', { name: 'Apple' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull(),
    )
    await submit()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it("keeps the consumer's aria-invalid and aria-required", () => {
    render(<Control aria={{ 'aria-invalid': true, 'aria-required': true }} />)

    expect(control()).toHaveAttribute('aria-invalid', 'true')
    expect(control()).toHaveAttribute('aria-required', 'true')
  })

  it('still submits its value while disabled', () => {
    const { container } = render(
      <form>
        <Control name="fruit" defaultValue="banana" disabled />
        <Control name="fruits" multiple defaultValues={['apple']} disabled />
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    expect(submittedEntries(form)).toEqual([
      ['fruit', 'banana'],
      ['fruits', 'apple'],
    ])
  })

  it('submits a single value under its name', async () => {
    const { container } = render(
      <form>
        <Control name="fruit" defaultValue="banana" />
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    // Hidden inputs only, as ever: nothing validates what isn't required
    const fields = form.querySelectorAll('input:not([type="hidden"]), textarea')
    expect([...fields].filter((field) => field !== control())).toEqual([])
    expect(submittedEntries(form)).toEqual([['fruit', 'banana']])
    await pick('Apple')
    expect(submittedEntries(form)).toEqual([['fruit', 'apple']])
  })

  it('submits an empty single value as an empty string', () => {
    const { container } = render(
      <form>
        <Control name="fruit" />
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    expect(submittedEntries(form)).toEqual([['fruit', '']])
  })

  it('submits each of several values under its name, and an empty string for none', async () => {
    const { container } = render(
      <form>
        <Control name="fruits" multiple />
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement

    expect(submittedEntries(form)).toEqual([['fruits', '']])
    await userEvent.click(control())
    await userEvent.click(await screen.findByRole('option', { name: 'Apple' }))
    await userEvent.click(screen.getByRole('option', { name: 'Banana' }))
    expect(submittedEntries(form)).toEqual([
      ['fruits', 'apple'],
      ['fruits', 'banana'],
    ])
  })
})

describe('Combobox inside a Base UI Field', () => {
  it('shows Field.Validity an empty value after a clear', async () => {
    render(
      <Field.Root validationMode="onChange">
        <ComboboxControl defaultValue="banana" clearable />
        <Field.Validity>
          {(state) => (
            <output data-testid="validity">
              {JSON.stringify(state.value)}
            </output>
          )}
        </Field.Validity>
      </Field.Root>,
    )
    const validity = () => screen.getByTestId('validity').textContent

    await pick('Apple')
    await waitFor(() => expect(validity()).toBe('"apple"'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Clear selection' }),
    )
    await waitFor(() => expect(validity()).toBe('null'))
  })
})

describe('an empty value on blur, in onBlur mode', () => {
  // The Field sees an empty single value as `null` on every path, blur and
  // dismissal included, as Base UI's own controls report it
  function OnBlurField({ children }: { children: React.ReactNode }) {
    return (
      <>
        <button type="button">Elsewhere</button>
        <Field.Root
          validationMode="onBlur"
          validate={(value) => (value == null ? 'Pick one' : null)}
        >
          {children}
          <Field.Validity>
            {(state) => (
              <output data-testid="validity">
                {JSON.stringify(state.value)}
              </output>
            )}
          </Field.Validity>
        </Field.Root>
      </>
    )
  }
  const validity = () => screen.getByTestId('validity').textContent
  const elsewhere = () => screen.getByRole('button', { name: 'Elsewhere' })

  it('Combobox: is invalid when blurred after a clear', async () => {
    render(
      <OnBlurField>
        <ComboboxControl defaultValue="banana" clearable />
      </OnBlurField>,
    )

    control().focus()
    await userEvent.click(
      screen.getByRole('button', { name: 'Clear selection' }),
    )
    await waitFor(() => expect(control()).toHaveFocus())
    await userEvent.click(elsewhere())

    await waitFor(() => expect(control()).toHaveAttribute('data-invalid'))
    expect(validity()).toBe('null')
  })

  it('Select: is invalid when blurred with an empty-string value', async () => {
    render(
      <OnBlurField>
        <SelectControl defaultValue="" />
      </OnBlurField>,
    )

    control().focus()
    await userEvent.click(elsewhere())

    await waitFor(() => expect(control()).toHaveAttribute('data-invalid'))
    expect(validity()).toBe('null')
  })

  it('Select: is invalid when dismissed from outside with an empty-string value', async () => {
    render(
      <OnBlurField>
        <SelectControl defaultValue="" />
      </OnBlurField>,
    )

    await userEvent.click(control())
    await screen.findByRole('option', { name: 'Apple' })
    // The modal Select's backdrop takes the press: an outside press, after
    // which focus goes back to the trigger, so only the dismissal validates
    await userEvent.click(elsewhere(), { force: true })
    await waitFor(() =>
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull(),
    )

    await waitFor(() => expect(control()).toHaveAttribute('data-invalid'))
    expect(validity()).toBe('null')
  })
})

describe('implicit submission', () => {
  // A browser submits a form on Enter in a text field only while no other
  // field of the form blocks implicit submission (a text input does)
  it("submits on Enter in the form's only text field, beside named Selects", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <input type="search" name="q" aria-label="Search" />
        <SelectControl name="fruit" />
        <SelectControl name="fruits" multiple />
        <SelectControl name="required-fruit" required defaultValue="apple" />
        <SelectControl
          name="required-fruits"
          multiple
          required
          defaultValues={['apple']}
        />
        <Field.Root name="field-fruit">
          <SelectControl required defaultValue="apple" />
        </Field.Root>
      </form>,
    )

    await userEvent.click(screen.getByRole('searchbox', { name: 'Search' }))
    await userEvent.keyboard('{Enter}')

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it.each(
    controls,
  )('adds no text input to the form beside its own, and nothing assistive technology reads (%s)', (_, Control) => {
    const { container } = render(
      <form>
        <Control name="fruit" />
        <Control name="required-fruit" required defaultValue="apple" />
        <Control
          name="required-fruits"
          multiple
          required
          defaultValues={['apple']}
        />
        <Field.Root name="field-fruit">
          <Control />
        </Field.Root>
      </form>,
    )

    const inputs = [...container.querySelectorAll('input')].filter(
      (input) => input.type !== 'hidden',
    )
    const ownInputs = screen
      .queryAllByTestId('control')
      .filter((element) => element instanceof HTMLInputElement)
    expect(inputs).toEqual(ownInputs)
    // What validates it is hidden from assistive technology, and from Tab
    expect(screen.queryAllByRole('textbox')).toEqual([])
    for (const textarea of container.querySelectorAll('textarea')) {
      expect(textarea).toHaveAttribute('aria-hidden', 'true')
      expect(textarea).toHaveAttribute('tabindex', '-1')
    }
  })
})
