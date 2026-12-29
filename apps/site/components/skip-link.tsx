/** The first thing a keyboard reaches: jumps past the navigation to the element with this id. */
export const SkipLink = ({ to }: { to: string }) => (
  <a className="skip" href={`#${to}`}>
    Skip to content
  </a>
)
