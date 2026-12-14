import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  addCustomBoard,
  adbusHasDuplicates,
  customDraftToProfile,
  emptyCustomDraft,
  EXAMPLE_CUSTOM_PCF,
  ICEPROG_ADBUS,
  loadCustomBoards,
  removeCustomBoard,
} from './boardTypes.ts'

function installMemoryStorage() {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, String(value)),
      removeItem: (key: string) => data.delete(key),
    },
  })
}

test('default iceprog ADBUS has unique bits', () => {
  assert.equal(adbusHasDuplicates(ICEPROG_ADBUS), false)
})

test('duplicate ADBUS pins are rejected', () => {
  assert.equal(adbusHasDuplicates({ ...ICEPROG_ADBUS, cs: 0 }), true)
})

test('customDraftToProfile falls back to the example PCF as the starter', () => {
  const profile = customDraftToProfile(emptyCustomDraft(), 'custom-1')
  assert.equal(profile.kind, 'custom')
  assert.equal(profile.starterPcf, EXAMPLE_CUSTOM_PCF)
  assert.match(profile.starterPcf, /set_io -nowarn LED0 30/)
})

test('a legacy custom board keeps its saved PCF as the starter', () => {
  const saved = 'set_io -nowarn LED0 1'
  const profile = customDraftToProfile({ ...emptyCustomDraft(), starterPcf: saved }, 'custom-2')
  assert.equal(profile.starterPcf, saved)
})

test('a saved custom board can be removed without affecting the others', () => {
  installMemoryStorage()
  const first = addCustomBoard({ ...emptyCustomDraft(), title: 'First' })
  const second = addCustomBoard({ ...emptyCustomDraft(), title: 'Second' })

  assert.equal(removeCustomBoard(first.id), true)
  assert.deepEqual(loadCustomBoards().map((board) => board.id), [second.id])
  assert.equal(removeCustomBoard(first.id), false)
})
