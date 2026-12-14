import assert from 'node:assert/strict'
import { test } from 'node:test'

import { setActiveBoard } from './activeBoard.ts'
import { customDraftToProfile, emptyCustomDraft } from './boardTypes.ts'
import {
  FTDI_PID,
  FTDI_VID,
  MPSSE_ENTRY_DIRECTION,
  PIN_CDONE,
  PIN_CRESET,
  PIN_CS,
  PIN_DATA_IN,
  PIN_MOSI,
  PIN_SCK,
  formatAdbusPins,
  iceprogBitbangDirection,
  iceprogBitbangValue,
  iceprogChipDeselect,
  iceprogChipSelect,
  iceprogReleaseBus,
  iceprogSramReleaseCs,
  iceprogSramSelect,
} from './iceprogPins.ts'

test('VID/PID is FT2232H 0x0403/0x6010 (Azukar / Alhambra)', () => {
  assert.equal(FTDI_VID, 0x0403)
  assert.equal(FTDI_PID, 0x6010)
})

test('chip select drives CS and CRESET low as outputs', () => {
  assert.deepEqual(iceprogChipSelect(), { value: 0, direction: 0x93 })
})

test('chip deselect high-Zs CS, keeps CRESET low', () => {
  assert.deepEqual(iceprogChipDeselect(), { value: 0, direction: 0x83 })
})

test('release bus leaves every ADBUS pin as input (no SPI contention on boot)', () => {
  // La iCE40 arranca como maestra SPI y maneja SCK y MOSI: el FT2232H no
  // puede seguir tirándolos a 0 a través de R5/R6. iceprog dejaba 0x03.
  assert.equal(iceprogReleaseBus().direction, 0x00)
})

test('release bus keeps the CRESET latch high so CRESET never glitches low', () => {
  // Después de la SRAM, CRESET viene manejado en alto. Con valor 0, el FT2232H
  // lo bajaba un instante al pasarlo a entrada y la FPGA se reiniciaba desde
  // la flash al apretar Desconectar (medido 2026-12-05).
  assert.deepEqual(iceprogReleaseBus(), { value: PIN_CRESET, direction: 0x00 })
  assert.equal(iceprogReleaseBus().value & iceprogSramReleaseCs().value, PIN_CRESET)
})

test('release bus never drives SCK or MOSI, whatever the board map', () => {
  const custom = { sck: 3, mosi: 5, cs: 2, cdone: 1, creset: 6 }
  setActiveBoard(customDraftToProfile({ ...emptyCustomDraft(), adbus: custom }))
  try {
    const released = iceprogReleaseBus()
    assert.equal(released.direction & ((1 << custom.sck) | (1 << custom.mosi)), 0)
    assert.equal(released.direction, 0)
    assert.equal(released.value, 1 << custom.creset)
    // En reset, en cambio, el FT2232H sí maneja el bus para hablar con la flash.
    assert.equal(
      iceprogChipSelect().direction,
      (1 << custom.sck) | (1 << custom.mosi) | (1 << custom.cs) | (1 << custom.creset),
    )
  } finally {
    setActiveBoard(customDraftToProfile(emptyCustomDraft()))
  }
})

test('flash path drives SCK+MOSI only while CRESET holds the FPGA in reset', () => {
  const sckMosi = PIN_SCK | PIN_MOSI
  for (const g of [iceprogChipSelect(), iceprogChipDeselect()]) {
    assert.equal(g.direction & PIN_CRESET, PIN_CRESET)
    assert.equal(g.value & PIN_CRESET, 0)
    assert.equal(g.direction & sckMosi, sckMosi)
  }
  assert.equal(iceprogReleaseBus().direction & (sckMosi | PIN_CRESET), 0)
})

test('SRAM select still drives SCK+MOSI (FTDI is the SPI master there)', () => {
  const sckMosi = PIN_SCK | PIN_MOSI
  assert.equal(iceprogSramSelect().direction & sckMosi, sckMosi)
})

test('SRAM select drives CS low and CRESET high (slave edge, not pull-up)', () => {
  assert.deepEqual(iceprogSramSelect(), {
    value: PIN_CRESET,
    direction: 0x93,
  })
})

test('SRAM end state: only CRESET driven high, SCK/MOSI/ADBUS2/CS high-Z', () => {
  // Con la carga terminada, los pines 70 y 67 son del diseño: el FT2232H no
  // puede seguir tirándolos a 0 a través de R5/R6. Antes quedaba 0x83.
  assert.deepEqual(iceprogSramReleaseCs(), {
    value: PIN_CRESET,
    direction: PIN_CRESET,
  })
  assert.equal(iceprogSramReleaseCs().direction, 0x80)
  assert.equal(iceprogSramReleaseCs().direction & PIN_DATA_IN, 0)
})

test('SRAM end state never changes CRESET from the load (no edge, no flash boot)', () => {
  // Todos los estados por los que pasa la SRAM después del flanco de modo
  // tienen CRESET como salida en 1, así que pasar de uno al otro no lo mueve.
  const states = [
    { value: iceprogBitbangValue(true, true), direction: iceprogBitbangDirection() },
    iceprogSramSelect(),
    iceprogSramReleaseCs(),
  ]
  for (const g of states) {
    assert.equal(g.direction & PIN_CRESET, PIN_CRESET)
    assert.equal(g.value & PIN_CRESET, PIN_CRESET)
  }
})

test('SRAM end state releases everything but CRESET, whatever the board map', () => {
  const custom = { sck: 3, mosi: 5, cs: 2, cdone: 1, creset: 6 }
  setActiveBoard(customDraftToProfile({ ...emptyCustomDraft(), adbus: custom }))
  try {
    assert.deepEqual(iceprogSramReleaseCs(), {
      value: 1 << custom.creset,
      direction: 1 << custom.creset,
    })
  } finally {
    setActiveBoard(customDraftToProfile(emptyCustomDraft()))
  }
})

test('entering MPSSE leaves every pin as input (Conectar must not reset the FPGA)', () => {
  // iceprog usa 0xff: ocho salidas con el latch en 0, CRESET abajo. Eso
  // borraba un diseño cargado en SRAM al apretar Conectar (medido 2026-12-05).
  assert.equal(MPSSE_ENTRY_DIRECTION, 0x00)
  assert.equal(MPSSE_ENTRY_DIRECTION & PIN_CRESET, 0)
})

test('formatAdbusPins names CS, CRESET and CDONE', () => {
  assert.equal(formatAdbusPins(0), 'CS=0 CRESET=0 CDONE=0 raw=0x00')
  assert.equal(
    formatAdbusPins(PIN_CS | PIN_CRESET | PIN_CDONE),
    'CS=1 CRESET=1 CDONE=1 raw=0xd0',
  )
  assert.equal(formatAdbusPins(PIN_CRESET), 'CS=0 CRESET=1 CDONE=0 raw=0x80')
})
