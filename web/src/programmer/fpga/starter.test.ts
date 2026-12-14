import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ICEPROG_ADBUS, type BoardProfile } from './boardTypes.ts'
import {
  ALHAMBRA_VERILOG,
  BLINKY_TOP,
  EDU_CIAA_VERILOG,
  FPGA_STARTER,
  projectStarter,
  starterForBoard,
} from './starter.ts'

function boardWithPcf(id: string, starterPcf: string): BoardProfile {
  return {
    id,
    title: id,
    kind: 'listed',
    fpga: {
      arch: 'ice40',
      nextpnr_device: 'hx8k',
      nextpnr_package: 'tq144:4k',
      pcf: 'pins.pcf',
    },
    programmer: {
      chip: 'FT2232H',
      vid: 1027,
      pid: 24592,
      channel: 'A',
      adbus: { ...ICEPROG_ADBUS },
    },
    starterPcf,
  }
}

test('Azukar starts with the same empty project exposed by the library', () => {
  assert.equal(BLINKY_TOP, 'top_module')
  assert.deepEqual(FPGA_STARTER, [])
  assert.deepEqual(starterForBoard('azukar-v2'), {
    top: 'top_module',
    files: [],
  })
})

test('EDU-CIAA starter is a 4-bit counter with BTN1 reset and UART', () => {
  const starter = starterForBoard('edu-ciaa-fpga')
  assert.equal(starter.top, 'top_module')
  assert.match(EDU_CIAA_VERILOG, /\binput  CLK\b/)
  assert.match(EDU_CIAA_VERILOG, /\binput  BTN1\b/)
  assert.match(EDU_CIAA_VERILOG, /\boutput LED3\b/)
  assert.doesNotMatch(EDU_CIAA_VERILOG, /BTN0_/)
  assert.match(EDU_CIAA_VERILOG, /if \(!BTN1\)/)
  assert.equal(starter.files[0]?.content, EDU_CIAA_VERILOG)
  assert.equal(starter.files[1]?.name, 'uart_tx.v')
  assert.match(starter.files[1]?.content ?? '', /module uart_tx\b/)
})

test('Alhambra II starter is a 4-bit counter, SW1 reset, SW2 NOT on LED4–7, UART', () => {
  const starter = starterForBoard('alhambra-ii')
  assert.equal(starter.top, 'top_module')
  assert.match(ALHAMBRA_VERILOG, /\binput  CLK\b/)
  assert.match(ALHAMBRA_VERILOG, /\binput  SW1\b/)
  assert.match(ALHAMBRA_VERILOG, /\binput  SW2\b/)
  assert.match(ALHAMBRA_VERILOG, /\boutput LED7\b/)
  assert.match(ALHAMBRA_VERILOG, /if \(!SW1\)/)
  assert.match(ALHAMBRA_VERILOG, /assign LED4 = ~SW2/)
  assert.equal(starter.files[0]?.content, ALHAMBRA_VERILOG)
  assert.equal(starter.files[1]?.name, 'uart_tx.v')
  assert.match(starter.files[1]?.content ?? '', /parameter BAUD\s*=\s*115200/)
})

test('projectStarter ships the board PCF as one more editable file', () => {
  const pcf = 'set_io -nowarn LED0 1'
  const starter = projectStarter(boardWithPcf('edu-ciaa-fpga', pcf))
  assert.deepEqual(
    starter.files.map((f) => f.name),
    ['top_module.v', 'uart_tx.v', 'pins.pcf'],
  )
  assert.equal(starter.files[2]?.content, pcf)
  assert.equal(starter.files.every((f) => f.open), true)
})

test('Azukar stays completely empty even though its board has a PCF template', () => {
  const starter = projectStarter(boardWithPcf('azukar-v2', 'set_io LED0 1'))
  assert.deepEqual(starter, { top: 'top_module', files: [] })
})
