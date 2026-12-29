import { Fragment } from 'react'

/** A name from the code. One that's too long for its line breaks between its words. */
export const Name = ({ children }: { children: string }) =>
  children.includes(' ')
    ? children
    : children.split(/(?<=[a-z])(?=[A-Z])/).map((word, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a name doesn't change
        <Fragment key={at}>
          {at > 0 && <wbr />}
          {word}
        </Fragment>
      ))
