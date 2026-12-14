/** Lab starters keyed by board id. CLK / buttons / LEDs follow each PCF. */

import { isCustomBoardId, type BoardProfile } from './boardTypes.ts'
import { UART_TX_VERILOG } from './exampleModules.ts'
import { PROJECT_PCF, type FpgaFile } from './files.ts'

export const BLINKY_TOP = 'top_module'

export const EDU_CIAA_VERILOG = `// EDU-CIAA-FPGA — contador 4 bit + UART TX.
// CLK pin 94 (12 MHz). LED0–3 pins 1–4. BTN1 pin 31 activo en BAJO = reset.
// TX pin 56 → FT2232H canal B. 115200 8N1.

module top_module (
    input  CLK,
    input  BTN1,
    output LED0,
    output LED1,
    output LED2,
    output LED3,
    output TX
);
    reg [31:0] div = 32'd0;

    always @(posedge CLK) begin
        if (!BTN1)
            div <= 32'd0;
        else
            div <= div + 1'b1;
    end

    assign LED0 = div[22];
    assign LED1 = div[23];
    assign LED2 = div[24];
    assign LED3 = div[25];

    wire       uart_busy;
    reg        uart_wr   = 1'b0;
    reg [7:0]  uart_data = 8'h00;
    reg [3:0]  msg_idx   = 4'd0;
    reg [21:0] gap       = 22'd0;

    uart_tx u_tx (
        .clk (CLK),
        .wr  (uart_wr),
        .din (uart_data),
        .busy(uart_busy),
        .tx  (TX)
    );

    always @(posedge CLK) begin
        uart_wr <= 1'b0;
        if (!BTN1) begin
            msg_idx <= 4'd0;
            gap     <= 22'd0;
        end else if (gap != 22'd0) begin
            gap <= gap - 1'b1;
        end else if (!uart_busy && !uart_wr) begin
            case (msg_idx)
                4'd0:  uart_data <= "H";
                4'd1:  uart_data <= "o";
                4'd2:  uart_data <= "l";
                4'd3:  uart_data <= "a";
                4'd4:  uart_data <= " ";
                4'd5:  uart_data <= "U";
                4'd6:  uart_data <= "A";
                4'd7:  uart_data <= "R";
                4'd8:  uart_data <= "T";
                4'd9:  uart_data <= 8'h0D;
                default: uart_data <= 8'h0A;
            endcase
            uart_wr <= 1'b1;
            if (msg_idx == 4'd10) begin
                msg_idx <= 4'd0;
                gap     <= 22'd3_000_000;
            end else begin
                msg_idx <= msg_idx + 1'b1;
            end
        end
    end
endmodule
`

export const ALHAMBRA_VERILOG = `// Alhambra II — contador 4 bit + NOT en SW2 + UART TX.
// CLK pin 49 (12 MHz). LED0–7 pines 45–37 (PCF FPGAwars). SW1/SW2 34/33, activos en BAJO.
// TX pin 61 → FT2232H canal B. 115200 8N1.

module top_module (
    input  CLK,
    input  SW1,
    input  SW2,
    output LED0,
    output LED1,
    output LED2,
    output LED3,
    output LED4,
    output LED5,
    output LED6,
    output LED7,
    output TX
);
    reg [31:0] div = 32'd0;

    always @(posedge CLK) begin
        if (!SW1)
            div <= 32'd0;
        else
            div <= div + 1'b1;
    end

    assign LED0 = div[22];
    assign LED1 = div[23];
    assign LED2 = div[24];
    assign LED3 = div[25];
    assign LED4 = ~SW2;
    assign LED5 = ~SW2;
    assign LED6 = ~SW2;
    assign LED7 = ~SW2;

    wire       uart_busy;
    reg        uart_wr   = 1'b0;
    reg [7:0]  uart_data = 8'h00;
    reg [3:0]  msg_idx   = 4'd0;
    reg [21:0] gap       = 22'd0;

    uart_tx u_tx (
        .clk (CLK),
        .wr  (uart_wr),
        .din (uart_data),
        .busy(uart_busy),
        .tx  (TX)
    );

    always @(posedge CLK) begin
        uart_wr <= 1'b0;
        if (!SW1) begin
            msg_idx <= 4'd0;
            gap     <= 22'd0;
        end else if (gap != 22'd0) begin
            gap <= gap - 1'b1;
        end else if (!uart_busy && !uart_wr) begin
            case (msg_idx)
                4'd0:  uart_data <= "H";
                4'd1:  uart_data <= "o";
                4'd2:  uart_data <= "l";
                4'd3:  uart_data <= "a";
                4'd4:  uart_data <= " ";
                4'd5:  uart_data <= "U";
                4'd6:  uart_data <= "A";
                4'd7:  uart_data <= "R";
                4'd8:  uart_data <= "T";
                4'd9:  uart_data <= 8'h0D;
                default: uart_data <= 8'h0A;
            endcase
            uart_wr <= 1'b1;
            if (msg_idx == 4'd10) begin
                msg_idx <= 4'd0;
                gap     <= 22'd3_000_000;
            end else begin
                msg_idx <= msg_idx + 1'b1;
            end
        end
    end
endmodule
`

export const CUSTOM_VERILOG = `// Custom board — skeleton. Match CLK / BTN1 / LED0 / TX to your PCF.
// If you use UART, the PCF must define TX (and RX if you read). Clock too.

module top_module (
    input  CLK,
    input  BTN1,
    output LED0,
    output LED1,
    output LED2,
    output LED3,
    output TX
);
    reg [31:0] div = 32'd0;

    always @(posedge CLK) begin
        if (!BTN1)
            div <= 32'd0;
        else
            div <= div + 1'b1;
    end

    assign LED0 = div[22];
    assign LED1 = div[23];
    assign LED2 = div[24];
    assign LED3 = div[25];

    wire       uart_busy;
    reg        uart_wr   = 1'b0;
    reg [7:0]  uart_data = 8'h00;
    reg [3:0]  msg_idx   = 4'd0;
    reg [21:0] gap       = 22'd0;

    uart_tx u_tx (
        .clk (CLK),
        .wr  (uart_wr),
        .din (uart_data),
        .busy(uart_busy),
        .tx  (TX)
    );

    always @(posedge CLK) begin
        uart_wr <= 1'b0;
        if (!BTN1) begin
            msg_idx <= 4'd0;
            gap     <= 22'd0;
        end else if (gap != 22'd0) begin
            gap <= gap - 1'b1;
        end else if (!uart_busy && !uart_wr) begin
            case (msg_idx)
                4'd0:  uart_data <= "H";
                4'd1:  uart_data <= "o";
                4'd2:  uart_data <= "l";
                4'd3:  uart_data <= "a";
                4'd4:  uart_data <= " ";
                4'd5:  uart_data <= "U";
                4'd6:  uart_data <= "A";
                4'd7:  uart_data <= "R";
                4'd8:  uart_data <= "T";
                4'd9:  uart_data <= 8'h0D;
                default: uart_data <= 8'h0A;
            endcase
            uart_wr <= 1'b1;
            if (msg_idx == 4'd10) begin
                msg_idx <= 4'd0;
                gap     <= 22'd3_000_000;
            end else begin
                msg_idx <= msg_idx + 1'b1;
            end
        end
    end
endmodule
`

export type BoardStarter = { top: string; files: FpgaFile[] }

function pack(verilog: string): BoardStarter {
  return {
    top: BLINKY_TOP,
    files: [
      { name: 'top_module.v', open: true, content: verilog },
      { name: 'uart_tx.v', open: true, content: UART_TX_VERILOG },
    ],
  }
}

/** Azukar starts empty; its former complete lab lives in the example library. */
export const AZUKAR_STARTER: BoardStarter = { top: BLINKY_TOP, files: [] }
export const EDU_CIAA_STARTER: BoardStarter = pack(EDU_CIAA_VERILOG)
export const ALHAMBRA_STARTER: BoardStarter = pack(ALHAMBRA_VERILOG)
export const CUSTOM_STARTER: BoardStarter = pack(CUSTOM_VERILOG)

/** Legacy file-list export kept for the empty Azukar starter. */
export const FPGA_STARTER: FpgaFile[] = AZUKAR_STARTER.files

export function starterForBoard(id: string): BoardStarter {
  if (isCustomBoardId(id)) return CUSTOM_STARTER
  switch (id) {
    case 'edu-ciaa-fpga':
      return EDU_CIAA_STARTER
    case 'alhambra-ii':
      return ALHAMBRA_STARTER
    case 'azukar-v2':
      return AZUKAR_STARTER
    default:
      return AZUKAR_STARTER
  }
}

/**
 * Proyecto inicial de una placa. Azukar empieza deliberadamente sin archivos;
 * las otras placas conservan su ejemplo inicial y reciben el PCF editable.
 */
export function projectStarter(board: BoardProfile): BoardStarter {
  const base = starterForBoard(board.id)
  if (base.files.length === 0 || !board.starterPcf.trim()) return base
  return {
    top: base.top,
    files: [...base.files, { name: PROJECT_PCF, open: true, content: board.starterPcf }],
  }
}

export function cloneStarterFiles(starter: BoardStarter): FpgaFile[] {
  return starter.files.map((f) => ({ ...f }))
}

export function filesMatchStarter(files: FpgaFile[], starter: BoardStarter): boolean {
  if (files.length !== starter.files.length) return false
  const have = new Map(files.map((f) => [f.name, f.content]))
  return starter.files.every((f) => have.get(f.name) === f.content)
}
