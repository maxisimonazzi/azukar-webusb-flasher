import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import {
  runIcepack,
  runNextpnrIce40,
} from '../node_modules/@yowasp/nextpnr-ice40/gen/bundle.js'
import { runYosys } from '../node_modules/@yowasp/yosys/gen/bundle.js'
import {
  AZUKAR_EXAMPLES,
  azukarExampleProject,
} from '../src/programmer/fpga/examples.ts'

const pcf = await readFile('src/programmer/boards/azukar-v2/pins.pcf', 'utf8')
for (const example of AZUKAR_EXAMPLES) {
  const decoder = new TextDecoder()
  let toolLog = ''
  const capture = (bytes) => {
    if (bytes) toolLog += decoder.decode(bytes, { stream: true })
  }
  const output = {
    stdout: capture,
    stderr: capture,
    decodeASCII: false,
  }
  const files = azukarExampleProject(example, pcf)
  const verilogNames = files
    .filter((file) => file.name.endsWith('.v'))
    .map((file) => file.name)
  let tree = Object.fromEntries(files.map((file) => [file.name, file.content]))

  try {
    tree = await runYosys(
      ['-Q', '-p', 'synth_ice40 -top top_module -json out.json', ...verilogNames],
      tree,
      output,
    )
    tree = await runNextpnrIce40(
      [
        '--hx8k',
        '--package',
        'tq144:4k',
        '--json',
        'out.json',
        '--asc',
        'out.asc',
        '--pcf',
        'pins.pcf',
        '--report',
        'out.pnr',
      ],
      tree,
      output,
    )
    tree = await runIcepack(['out.asc', 'out.bin'], tree, output)
  } catch (error) {
    toolLog += decoder.decode()
    console.error(`\n${example.id} failed to compile:\n${toolLog.trimEnd()}`)
    throw error
  }

  const bin = tree['out.bin']
  assert.ok(bin instanceof Uint8Array, `${example.id}: icepack did not produce out.bin`)
  assert.ok(bin.byteLength > 100_000, `${example.id}: unexpected bitstream size ${bin.byteLength}`)
  console.log(`${String(example.order).padStart(2, '0')} ${example.id}: ${bin.byteLength} bytes`)
}

console.log(`All ${AZUKAR_EXAMPLES.length} Azukar examples compile with YoWASP.`)
