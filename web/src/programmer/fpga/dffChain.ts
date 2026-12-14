import type { PlaygroundFile } from '../../playground/starter.ts'

/** Same DUT + DFF as challenge `shift_reg_dff`; tb adapted (no `ref_module`). */
export const DFF_CHAIN_FILES: PlaygroundFile[] = [
  {
    name: 'top_module.v',
    open: true,
    content: `// Cadena de cuatro flip-flops D.\n// Qué aprendés: conectar instancias y seguir un bit a través de cuatro etapas.\n// Idea clave: todos capturan a la vez; cada etapa recibe el valor anterior de su vecina.\n// Probá: cambiá d en tb.v y seguí q1, q2, q3 y q4 en la forma de onda.\nmodule top_module (
    input        clk,
    input        d,
    output [3:0] q
);
    flip_flop_d u0 (
        .clk(clk),
        .d(d),
        .q(q[0])
    );
    flip_flop_d u1 (
        .clk(clk),
        .d(q[0]),
        .q(q[1])
    );
    flip_flop_d u2 (
        .clk(clk),
        .d(q[1]),
        .q(q[2])
    );
    flip_flop_d u3 (
        .clk(clk),
        .d(q[2]),
        .q(q[3])
    );
endmodule
`,
  },
  {
    name: 'ffd.v',
    open: true,
    content: `// Un flip-flop D captura d en cada flanco ascendente de clk.\n// Sin reset ni inicialización: en simulación q es X hasta el primer flanco.\nmodule flip_flop_d (
    input  clk,
    input  d,
    output reg q
);
    always @(posedge clk) begin
        q <= d;
    end

endmodule
`,
  },
  {
    name: 'tb.v',
    open: true,
    content: `\`timescale 1ns/1ps

module wave_view (
    input clk,
    input entrada,
    input q1,
    input q2,
    input q3,
    input q4
);
endmodule

module tb;
    reg clk;
    reg d;
    wire [3:0] q;

    top_module dut (
        .clk(clk),
        .d(d),
        .q(q)
    );

    wave_view view (
        .clk(clk),
        .entrada(d),
        .q1(q[0]),
        .q2(q[1]),
        .q3(q[2]),
        .q4(q[3])
    );

    // Modelo esperado: los X iniciales desaparecen después de cuatro capturas.\n    reg [3:0] expected = 4\'bxxxx;\n    task tick;
        begin
            expected = {expected[2:0], d};\n            clk = 1;
            #5;
            if (q !== expected) $fatal(1, "DFF chain mismatch");\n            clk = 0;
            #5;
        end
    endtask

    initial begin
        clk = 0;
        d = 0;
        $dumpfile("wave.vcd");
        $dumpvars(1, view);
        #5;
        $display("Hello from tb. Starting sim. q=%b at t=%0t", q, $time);
        d = 1; tick;
        d = 0; tick;
        d = 1; tick;
        d = 1; tick;
        d = 0; tick;
        d = 0; tick;
        d = 1; tick;
        d = 0; tick;
        $display("Hello from tb. Ending sim. q=%b at t=%0t", q, $time);
        $finish;
    end
endmodule
`,
  },
]
