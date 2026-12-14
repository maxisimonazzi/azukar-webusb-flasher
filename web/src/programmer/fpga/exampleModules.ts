/** Verilog modules shared by examples and the non-Azukar board starters. */

export const UART_TX_VERILOG = `// Módulo reutilizable uart_tx: transmisor serie 8N1, bit menos significativo primero.
// Para enviar un byte, colocarlo en din y levantar wr durante un ciclo con busy=0.
// La línea tx permanece en 1 mientras está inactiva.

// Los parámetros permiten reutilizar el módulo con otros relojes o velocidades.
module uart_tx #(
    parameter CLK_HZ = 12_000_000,
    parameter BAUD   = 115200
) (
    input  wire       clk,
    input  wire       wr,
    input  wire [7:0] din,
    output reg        busy,
    output reg        tx
);
    // Cantidad de ciclos de clk que debe durar cada bit transmitido.
    localparam DIV = CLK_HZ / BAUD;
    localparam LAST_BIT_CYCLE = DIV - 1;

    // divcnt mide un bit, bitpos cuenta los 10 bits y shifter guarda la trama.
    reg [15:0] divcnt  = 16'd0;
    reg [3:0]  bitpos  = 4'd0;
    reg [9:0]  shifter = 10'h3FF;

    initial begin
        busy = 1'b0;
        tx   = 1'b1;
    end

    // Toda la transmisión avanza sincronizada con el flanco positivo de clk.
    always @(posedge clk) begin
        if (busy) begin
            if (divcnt == LAST_BIT_CYCLE[15:0]) begin
                divcnt  <= 16'd0;
                // Se transmite primero el bit ubicado en el extremo derecho.
                tx      <= shifter[0];
                // Entra un 1 por la izquierda para conservar el nivel de reposo.
                shifter <= {1'b1, shifter[9:1]};
                if (bitpos == 4'd9) begin
                    busy   <= 1'b0;
                    bitpos <= 4'd0;
                    tx     <= 1'b1;
                end else begin
                    bitpos <= bitpos + 1'b1;
                end
            end else begin
                divcnt <= divcnt + 1'b1;
            end
        end else if (wr) begin
            // La trama tiene: stop=1, ocho bits de datos y start=0.
            busy    <= 1'b1;
            divcnt  <= 16'd0;
            bitpos  <= 4'd0;
            shifter <= {1'b1, din, 1'b0};
        end
    end
endmodule
`

export const MOD_COUNTER_VERILOG = `// Contador módulo N: recorre 0, 1, ..., N-1 y vuelve a 0.
// Avanza un paso en cada flanco de clk en el que en vale 1.
// wrap vale 1 en el paso que lo devuelve a 0. Conectado al en de otro
// contador, lo hace avanzar una vez por cada vuelta completa de este.
// Todos usan el mismo reloj: wrap es una habilitación, nunca un reloj.
module mod_counter #(
    parameter integer N     = 10,
    parameter integer WIDTH = (N > 1) ? $clog2(N) : 1
) (
    input  wire             clk,
    input  wire             clear,  // 1: vuelve a 0 en el próximo flanco
    input  wire             en,     // 1: avanza un paso en el próximo flanco
    output reg  [WIDTH-1:0] count,
    output wire             wrap
);
    localparam [WIDTH-1:0] LAST = N - 1;

    initial count = {WIDTH{1'b0}};

    assign wrap = en && (count == LAST);

    always @(posedge clk) begin
        if (clear || wrap)
            count <= {WIDTH{1'b0}};
        else if (en)
            count <= count + 1'b1;
    end
endmodule
`

export const CLOCK_X4_VERILOG = `// clock_x4: saca 48 MHz de los 12 MHz de CLK12 con el PLL de la iCE40.
//
// Salida = 12 MHz * (DIVF + 1) / ((DIVR + 1) * 2^DIVQ)
//        = 12 MHz * 64 / (1 * 16) = 48 MHz
//
// Por dentro, el PLL compara a 12 MHz / (DIVR + 1) = 12 MHz y su oscilador
// (VCO) corre a 12 MHz * 64 = 768 MHz; los dos están dentro de lo que admite
// la iCE40. FILTER_RANGE depende de la frecuencia de comparación.
// Para otras frecuencias, el Asistente de PLL corre icepll y calcula los valores.
module clock_x4 (
    input  wire clk12,
    output wire clk48,
    output wire pll_lock   // 1 cuando la salida ya es estable
);
    SB_PLL40_CORE #(
        .FEEDBACK_PATH("SIMPLE"),
        .DIVR(4'd0),
        .DIVF(7'd63),
        .DIVQ(3'd4),
        .FILTER_RANGE(3'd1)
    ) u_pll (
        .REFERENCECLK(clk12),
        .PLLOUTGLOBAL(clk48),   // la salida entra directo a la red global de reloj
        .LOCK(pll_lock),
        .RESETB(1'b1),          // PLL siempre encendido
        .BYPASS(1'b0)           // usar la salida multiplicada, no la entrada
    );
endmodule
`
