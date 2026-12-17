/** Prueba de ocupación de la Azukar v2: lógica y memoria a elección, con detector de fallas en los LEDs. */
export const OCCUPANCY_TEST = `// Prueba de ocupación: cuánto diseño entra en la FPGA y si el chip lo ejecuta entero.
// Qué aprendés: medir las celdas lógicas (LC) y los bloques de memoria (RAM) que usa un diseño, y comprobar en la placa que todos funcionan.
// Idea clave: generate repite un bloque tantas veces como diga un parámetro; cambiás un número y el circuito crece o se achica sin tocar nada más.
// Probá: subí BLOQUES_LOGICA de a 20 hasta que la compilación falle; después grabá el último valor que compiló y seguí los pasos de abajo.
//
// QUÉ PODÉS CAMBIAR
//   Solo los dos números de "parameter", en las primeras líneas del módulo:
//   - BLOQUES_LOGICA: de 0 a 135 sin memoria, o a 126 con los 32 bloques de RAM.
//     Cada bloque ocupa unas 52 LC.
//   - BLOQUES_RAM: de 0 a 32. Cada bloque ocupa un bloque de memoria RAM4K.
//   Con 0 en uno de los dos, probás solo el otro. La prueba de memoria también
//   gasta LC (unas 1100 con 32 bloques), así que con RAM entran menos bloques de lógica.
//
//   Referencia en la Azukar v2 (iCE40HX4K, que el Toolbox compila como HX8K):
//     LOGICA   RAM   LC usadas
//        50     20     3408   los valores de fábrica: entran en lo que garantiza Lattice
//        56      0     2957   Lattice garantiza 3520 LC para la HX4K
//       115      0     6039
//       135      0     7059   el máximo sin memoria
//       136      0       -    nextpnr no logra ubicar todas las celdas
//         0     32     1107
//       126     32     7607   el máximo con toda la memoria
//       127     32       -    no entra: pide 7753 LC y el chip tiene 7680
//   De memoria, Lattice garantiza 20 bloques para la HX4K y el compilador deja usar 32.
//   Las cifras cambian un poco con la versión de Yosys.
//
// CÓMO SE USA
//   1. Poné los valores y compilá. En la pestaña Recursos, ICESTORM_LC son las
//      celdas lógicas e ICESTORM_RAM los bloques de memoria. Si nextpnr da error,
//      te pasaste: bajá el número. Cerca del límite la compilación tarda varios minutos.
//   2. Grabá la placa (en flash o en SRAM, da igual) y mirá los LEDs:
//      LED0  parpadea (0,7 s encendido y 0,7 s apagado): la FPGA arrancó y el reloj anda.
//      LED1  encendido: ningún bloque falló.
//      LED2  parpadea al mismo ritmo mientras corre la prueba de memoria (apagado sin RAM).
//      LED5  encendido: falló algún bloque de lógica.
//      LED6  encendido: falló algún bloque de memoria.
//      LED7  encendido: falló algo. Queda encendido aunque la falla desaparezca.
//   3. Dejala andar un minuto: LED7 tiene que seguir apagado.
//   4. Mantené apretado BTN0: LED7 se enciende y LED1 se apaga. Es un error
//      provocado, para comprobar que el detector funciona.
//   5. Apretá BTN1: borra el error y vuelve a poner en cero los contadores.
//      LED7 se apaga y LED1 se enciende.
//   Si LED7 se enciende solo, sin tocar BTN0, el chip no ejecuta bien el diseño.
//   Si LED0 no parpadea, la FPGA no arrancó. Si BTN0 no enciende LED7, la prueba no vale.
//
// CÓMO FUNCIONA
//   Lógica: cada bloque tiene dos contadores de 16 bits que avanzan con el mismo
//   paso (k + 1), uno para arriba y otro para abajo. Su suma tiene que dar 0 en
//   cada ciclo; si no da 0, ese bloque falló. Mientras apretás BTN0, el bloque 0
//   cuenta mal a propósito y queda desfasado hasta que BTN1 lo pone en cero.
//   Memoria: el diseño escribe un patrón en las 256 posiciones de 16 bits de cada
//   bloque, lo lee y lo compara. En la vuelta siguiente usa el patrón invertido,
//   así cada bit se prueba en 0 y en 1. Mientras apretás BTN0, el bloque 0 compara mal.
//   Límite: si los dos contadores de un bloque quedaran trabados en 0, la suma
//   daría 0 y esa falla no se vería.
module top_module #(
    parameter integer BLOQUES_LOGICA = 50,   // de 0 a 135 (a 126 con 32 bloques de RAM)
    parameter integer BLOQUES_RAM    = 20    // de 0 a 32
) (
    input  CLK12,
    input  BTN0_, input BTN1_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Latido: LED0 cambia cada 2^23 ciclos de 12 MHz.
    reg [23:0] latido = 24'd0;
    always @(posedge CLK12) latido <= latido + 24'd1;

    // Botones activos en bajo, pasados por dos flip-flops.
    reg [1:0] b0 = 2'b11, b1 = 2'b11;
    always @(posedge CLK12) begin
        b0 <= {b0[0], BTN0_};
        b1 <= {b1[0], BTN1_};
    end
    wire inyectar = ~b0[1];   // BTN0: error provocado
    wire borrar   = ~b1[1];   // BTN1: borrar el error y reiniciar

    // ---------- Lógica: BLOQUES_LOGICA pares de contadores ----------
    // El bit 0 queda en cero para que el vector exista aunque no haya bloques.
    wire [BLOQUES_LOGICA:0] falla_logica;
    assign falla_logica[0] = 1'b0;

    genvar i;
    generate
        for (i = 0; i < BLOQUES_LOGICA; i = i + 1) begin : logica
            reg [15:0] sube = 16'd0;
            reg [15:0] baja = 16'd0;
            wire extra = (i == 0) ? inyectar : 1'b0;
            always @(posedge CLK12) begin
                if (borrar) begin
                    sube <= 16'd0;
                    baja <= 16'd0;
                end else begin
                    sube <= sube + (i + 1);
                    baja <= baja - (i + 1) - extra;
                end
            end
            assign falla_logica[i + 1] = (sube + baja) != 16'd0;
        end
    endgenerate

    // ---------- Memoria: BLOQUES_RAM bloques de 256 x 16 bits ----------
    // Secuenciador común: en la fase 0 escribe; en la fase 1 lee y compara.
    reg        fase = 1'b0;
    reg        patron = 1'b0;
    reg [7:0]  dir = 8'd0;
    reg [7:0]  dir_d = 8'd0;
    reg        leer_d = 1'b0;
    reg        patron_d = 1'b0;
    reg [15:0] vueltas = 16'd0;
    always @(posedge CLK12) begin
        dir <= dir + 8'd1;
        if (dir == 8'hFF) begin
            if (fase) begin
                patron  <= ~patron;
                vueltas <= vueltas + 16'd1;
            end
            fase <= ~fase;
        end
        dir_d    <= dir;
        leer_d   <= fase;
        patron_d <= patron;
    end

    wire [BLOQUES_RAM:0] falla_ram;
    assign falla_ram[0] = 1'b0;

    genvar j;
    generate
        for (j = 0; j < BLOQUES_RAM; j = j + 1) begin : memoria
            localparam [15:0] C = (j * 16'h0907) ^ 16'h5AC3;   // patrón distinto en cada bloque
            reg [15:0] mem [0:255];
            reg [15:0] dato = 16'd0;
            wire [15:0] escribir = {dir, dir} ^ C ^ {16{patron}};
            always @(posedge CLK12) begin
                if (!fase) mem[dir] <= escribir;
                dato <= mem[dir];
            end
            wire [15:0] esperado = {dir_d, dir_d} ^ C ^ {16{patron_d}}
                                   ^ ((j == 0 && inyectar) ? 16'h0001 : 16'h0000);
            assign falla_ram[j + 1] = leer_d && (dato != esperado);
        end
    endgenerate

    // ---------- Errores memorizados ----------
    reg error_logica = 1'b0;
    reg error_ram    = 1'b0;
    always @(posedge CLK12) begin
        if (borrar) begin
            error_logica <= 1'b0;
            error_ram    <= 1'b0;
        end else begin
            if (|falla_logica) error_logica <= 1'b1;
            if (|falla_ram)    error_ram    <= 1'b1;
        end
    end
    wire error = error_logica | error_ram;

    assign LED0 = latido[23];
    assign LED1 = ~error;
    assign LED2 = (BLOQUES_RAM > 0) ? vueltas[14] : 1'b0;
    assign LED3 = 1'b0;
    assign LED4 = 1'b0;
    assign LED5 = error_logica;
    assign LED6 = error_ram;
    assign LED7 = error;
endmodule
`
