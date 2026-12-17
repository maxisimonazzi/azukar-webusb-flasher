import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { AZUKAR_EXAMPLES, azukarExampleProject, blankProject } from './examples.ts'
import { parsePcfFrequencies } from './pcfCheck.ts'

const PCF = `set_io -nowarn CLK12 49
set_io -nowarn CLK100 129
set_frequency CLK12 12
#set_frequency CLK100 100   # enable when the design uses CLK100
`

const EXPECTED_IDS = [
  'fixed-leds',
  'buttons-to-leds',
  'logic-gates',
  'half-adder',
  'full-adder',
  'multiplexer',
  'decoder',
  'sr-latch',
  'd-flip-flop',
  'jk-latch',
  'binary-counter',
  'blinky-12mhz',
  'blinky-100mhz',
  'dual-clock-blinky',
  'selectable-divider',
  'edge-counter',
  'debounced-counter',
  'dff-chain',
  'walking-led',
  'pwm-brightness',
  'traffic-light-fsm',
  'uart-buttons',
  'complete-lab',
  'bcd-counter',
  'pll-48mhz',
  'occupancy-test',
]

test('Azukar library derives its visible order from the array position', () => {
  assert.deepEqual(
    AZUKAR_EXAMPLES.map((example) => example.id),
    EXPECTED_IDS,
  )
  assert.deepEqual(
    AZUKAR_EXAMPLES.map((example) => example.order),
    Array.from({ length: EXPECTED_IDS.length }, (_, i) => i + 1),
  )
  assert.equal(new Set(AZUKAR_EXAMPLES.map((example) => example.id)).size, EXPECTED_IDS.length)
  assert.equal(
    AZUKAR_EXAMPLES.every((example) => example.titleKey === `examples.items.${example.id}`),
    true,
  )
  assert.equal(AZUKAR_EXAMPLES.every((example) => example.files[0]?.name === 'top_module.v'), true)
  assert.equal(
    AZUKAR_EXAMPLES.every((example) => /module top_module\b/.test(example.files[0]?.content ?? '')),
    true,
  )
})

test('every example teaches its goal, key idea and something to try', () => {
  for (const example of AZUKAR_EXAMPLES) {
    const source = example.files[0]?.content ?? ''
    assert.match(source, /\/\/ Qué aprendés:/, example.id)
    assert.match(source, /\/\/ Idea clave:/, example.id)
    assert.match(source, /\/\/ Probá:/, example.id)
    assert.doesNotMatch(source, /^\/\/ Ejemplo \d+/m, example.id)
  }
})

test('every example project receives its own editable pins.pcf', () => {
  for (const example of AZUKAR_EXAMPLES) {
    const files = azukarExampleProject(example, PCF)
    assert.equal(files.at(-1)?.name, 'pins.pcf')
    assert.equal(files.at(-1)?.open, true)
    assert.equal(files.filter((file) => file.name.endsWith('.pcf')).length, 1)
  }
})

test('each example enables only the timing constraints for the clocks it uses', () => {
  for (const example of AZUKAR_EXAMPLES) {
    const pcf = azukarExampleProject(example, PCF).at(-1)?.content ?? ''
    assert.deepEqual(
      parsePcfFrequencies(pcf).map((frequency) => frequency.net),
      example.clocks,
      example.id,
    )
  }
})

test('every stable example id has a Spanish and English title', () => {
  for (const locale of ['es', 'en']) {
    const messages = JSON.parse(
      readFileSync(new URL(`../i18n/locales/${locale}.json`, import.meta.url), 'utf8'),
    ) as { examples?: { items?: Record<string, string> } }
    for (const example of AZUKAR_EXAMPLES) {
      assert.ok(messages.examples?.items?.[example.id], `${locale}: ${example.titleKey}`)
    }
  }
})

test('multi-file examples include their reusable modules', () => {
  const fullAdder = AZUKAR_EXAMPLES.find((item) => item.id === 'full-adder')
  assert.ok(fullAdder)
  assert.deepEqual(fullAdder.files.map((file) => file.name), ['top_module.v', 'half_adder.v'])
  assert.match(fullAdder.files[0]?.content ?? '', /half_adder add_ab/)
  assert.match(fullAdder.files[1]?.content ?? '', /module half_adder\b/)

  for (const id of ['uart-buttons', 'complete-lab']) {
    const example = AZUKAR_EXAMPLES.find((item) => item.id === id)
    assert.ok(example)
    assert.deepEqual(example.files.map((file) => file.name), ['top_module.v', 'uart_tx.v'])
    assert.match(example.files[1]?.content ?? '', /module uart_tx\b/)
  }

  const chain = AZUKAR_EXAMPLES.find((item) => item.id === 'dff-chain')
  assert.ok(chain)
  assert.deepEqual(chain.files.map((file) => file.name), ['top_module.v', 'ffd.v'])
  assert.equal((chain.files[0]?.content.match(/flip_flop_d u\d/g) ?? []).length, 4)
  assert.doesNotMatch(chain.files[0]?.content ?? '', /shift_register/)
})

test('the BCD counter chains one parameterized counter and the PLL example multiplies 12 MHz by 4', () => {
  const bcd = AZUKAR_EXAMPLES.find((item) => item.id === 'bcd-counter')
  assert.ok(bcd)
  assert.deepEqual(bcd.files.map((file) => file.name), ['top_module.v', 'mod_counter.v'])
  assert.equal((bcd.files[0]?.content.match(/\bmod_counter #\(/g) ?? []).length, 4)
  assert.match(bcd.files[1]?.content ?? '', /module mod_counter\b/)

  const pll = AZUKAR_EXAMPLES.find((item) => item.id === 'pll-48mhz')
  assert.ok(pll)
  assert.deepEqual(pll.files.map((file) => file.name), ['top_module.v', 'clock_x4.v'])
  assert.match(pll.files[0]?.content ?? '', /clock_x4 u_clock/)
  const pllModule = pll.files[1]?.content ?? ''
  assert.match(pllModule, /SB_PLL40_CORE/)
  // 12 MHz * (DIVF + 1) / ((DIVR + 1) * 2^DIVQ) = 12 * 64 / 16 = 48 MHz
  assert.match(pllModule, /\.DIVR\(4'd0\),\s*\.DIVF\(7'd63\),\s*\.DIVQ\(3'd4\)/)
})

test('the occupancy test is board-only and sized by two parameters', () => {
  const example = AZUKAR_EXAMPLES.find((item) => item.id === 'occupancy-test')
  assert.ok(example)
  assert.equal(example.boardOnly, true)
  assert.deepEqual(example.files.map((file) => file.name), ['top_module.v'])
  const source = example.files[0]?.content ?? ''
  // Los valores de fábrica entran en lo que Lattice garantiza para la HX4K.
  assert.match(source, /parameter integer BLOQUES_LOGICA = 50\b/)
  assert.match(source, /parameter integer BLOQUES_RAM {4}= 20\b/)
  // Con 0 bloques el vector de fallas sigue existiendo (bit 0 fijo en cero).
  assert.match(source, /wire \[BLOQUES_LOGICA:0\] falla_logica;/)
  assert.match(source, /wire \[BLOQUES_RAM:0\] falla_ram;/)
  // BTN1 vuelve a poner en cero los contadores, no solo el error.
  assert.match(source, /if \(borrar\) begin\s+sube <= 16'd0;\s+baja <= 16'd0;/)
  for (const section of ['QUÉ PODÉS CAMBIAR', 'CÓMO SE USA', 'CÓMO FUNCIONA']) {
    assert.match(source, new RegExp(`// ${section}`), section)
  }
  assert.equal(AZUKAR_EXAMPLES.filter((item) => item.boardOnly).map((item) => item.id).join(), 'occupancy-test')
})

test('the former Azukar starter is now the complete-lab library example', () => {
  const example = AZUKAR_EXAMPLES.find((item) => item.id === 'complete-lab')
  assert.ok(example)
  assert.match(example.files[0]?.content ?? '', /module top_module\b/)
  assert.match(example.files[0]?.content ?? '', /\boutput TX\b/)
  assert.match(example.files[0]?.content ?? '', /uart_tx u_tx/)
})

test('blank project intentionally starts without files', () => {
  assert.deepEqual(blankProject(), { top: 'top_module', files: [] })
})
