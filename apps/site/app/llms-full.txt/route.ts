import { llmsFull, markdownResponse } from '@/lib/markdown'

export const dynamic = 'force-static'

export const GET = async () => markdownResponse(await llmsFull())
