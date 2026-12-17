import { tapeTargets } from '#/domain'
import { EMPTY_TAPE } from './constants'
import type { GetState, SetState, TapeSlice } from './types'

export function createTapeSlice(set: SetState, get: GetState): TapeSlice {
  return {
    tape: null,

    toggleTape: () => {
      const { tape, selection, plan, setTool, select } = get()
      if (tape) {
        setTool('select')
        // Back to the piece it was measured from.
        if (tape.from) select({ kind: 'item', id: tape.from.itemId })
        return
      }
      setTool('tape')
      if (
        selection?.kind === 'item' &&
        tapeTargets(plan, selection.id).length > 0
      )
        set({
          tape: { ...EMPTY_TAPE, from: { itemId: selection.id, index: 0 } },
        })
    },

    addTapePoint: (point) =>
      set(({ tape }) =>
        tape === null
          ? {}
          : {
              tape:
                tape.a === null || tape.b !== null
                  ? { ...EMPTY_TAPE, a: point }
                  : { ...tape, b: point, cursor: null },
            },
      ),

    setTapeCursor: (cursor) =>
      set(({ tape }) =>
        tape === null || tape.a === null || tape.b !== null
          ? {}
          : { tape: { ...tape, cursor } },
      ),

    nextTapeTarget: (direction) => {
      const { tape, plan } = get()
      if (!tape?.from) return false
      const { itemId, index } = tape.from
      const count = tapeTargets(plan, itemId).length
      if (count === 0) return false
      set({
        tape: {
          ...tape,
          from: { itemId, index: (index + direction + count) % count },
        },
      })
      return true
    },
  }
}
