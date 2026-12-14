import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import {
  runIcepack,
  runNextpnrIce40,
} from '../node_modules/@yowasp/nextpnr-ice40/gen/bundle.js'
import { runYosys } from '../node_modules/@yowasp/yosys/gen/bundle.js'

const verilog = `
module top_module(input CLK12, output LED0);
  reg [23:0] counter = 0;
  always @(posedge CLK12) counter <= counter + 1'b1;
  assign LED0 = counter[23];
endmodule
`

const pcf = await readFile('src/programmer/boards/azukar-v2/pins.pcf', 'utf8')
const quiet = {
  stdout: () => {},
  stderr: () => {},
  decodeASCII: false,
}

let tree = { 'top_module.v': verilog, 'pins.pcf': pcf }
tree = await runYosys(
  ['-Q', '-p', 'synth_ice40 -top top_module -json out.json', 'top_module.v'],
  tree,
  quiet,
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
  quiet,
)
tree = await runIcepack(['out.asc', 'out.bin'], tree, quiet)

const bin = tree['out.bin']
assert.ok(bin instanceof Uint8Array, 'icepack did not produce out.bin')
assert.ok(bin.byteLength > 100_000, `unexpectedly small bitstream: ${bin.byteLength}`)
console.log(`YoWASP smoke OK: ${bin.byteLength} bytes`)
