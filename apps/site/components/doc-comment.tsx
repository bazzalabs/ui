import { createMarkdownRenderer } from 'fumadocs-core/content/md'
import { remarkGfm } from 'fumadocs-core/mdx-plugins'
import { prose } from './prose'

const { MarkdownServer } = createMarkdownRenderer({
  remarkPlugins: [remarkGfm],
})

/** What a doc comment in the source says, which is markdown. */
export const DocComment = ({ children }: { children: string }) => (
  <MarkdownServer components={prose}>{children}</MarkdownServer>
)
