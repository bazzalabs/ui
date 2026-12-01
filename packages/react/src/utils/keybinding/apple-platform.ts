// No `'use client'`: a Server Component can call it too (UI-751), where it
// reads `false`.

interface NavigatorWithUserAgentData extends Navigator {
  userAgentData?: {
    platform?: string
  }
}

export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }

  const nav = navigator as NavigatorWithUserAgentData
  const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent

  return /mac|iphone|ipad|ipod/i.test(platform)
}
