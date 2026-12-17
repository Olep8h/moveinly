import { useState } from 'react'
import { trySize } from './trySize'
import type { Layout } from '#/domain'

/** The first step on the page; it opens with an ordinary flat, so there is something to see at once. */
export function useTrySize() {
  const [area, setArea] = useState('54')
  const [layout, setLayout] = useState<Layout>('2+kk')
  return { area, setArea, layout, setLayout, ...trySize({ area, layout }) }
}
