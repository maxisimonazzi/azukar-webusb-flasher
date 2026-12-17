import type { FpgaFile } from './files.ts'
import { UART_TX_VERILOG, MOD_COUNTER_VERILOG, CLOCK_X4_VERILOG } from './exampleModules.ts'
import { DFF_CHAIN_FILES } from './dffChain.ts'
import { OCCUPANCY_TEST } from './occupancyTest.ts'
import { BLINKY_TOP } from './starter.ts'

export type FpgaExample = {
  id: string
  order: number
  titleKey: string
  files: FpgaFile[]
  clocks: string[]
  /** Prueba del chip físico: el Simulador y el gemelo digital no la cargan. */
  boardOnly?: boolean
}

type FpgaExampleDefinition = Omit<FpgaExample, 'order'>

function verilogExample(
  id: string,
  content: string,
  options: { extraFiles?: FpgaFile[]; clocks?: string[]; boardOnly?: boolean } = {},
): FpgaExampleDefinition {
  return {
    id,
    titleKey: `examples.items.${id}`,
    files: [
      { name: 'top_module.v', content: content.trimStart(), open: true },
      ...(options.extraFiles ?? []),
    ],
    clocks: [...(options.clocks ?? [])],
    ...(options.boardOnly ? { boardOnly: true } : {}),
  }
}

const FIXED_LEDS = `// Valores lógicos fijos en los LEDs.
// Qué aprendés: la estructura mínima de un módulo y una asignación continua.
// Idea clave: 1'b1 es un bit en uno; 1'b0 es un bit en cero.
// Probá: invertí algunos valores y volvé a grabar la placa.

// top_module es el circuito principal que el programador busca al compilar.
module top_module (
    // Cada output conecta una señal lógica con un pin definido en pins.pcf.
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // assign describe lógica combinacional: el valor se aplica todo el tiempo.
    assign LED0 = 1'b1;
    assign LED1 = 1'b1;
    assign LED2 = 1'b1;
    assign LED3 = 1'b1;
    assign LED4 = 1'b0;
    assign LED5 = 1'b0;
    assign LED6 = 1'b0;
    assign LED7 = 1'b0;
endmodule
`

const BUTTONS_TO_LEDS = `// Cada botón controla un LED.
// Qué aprendés: entradas, salidas, vectores por concatenación e inversión.
// Idea clave: los botones son activos en bajo; presionados entregan cero.
// Probá: quitá el operador ~ y observá cómo se invierte el comportamiento.
module top_module (
    input BTN0_, input BTN1_, input BTN2_, input BTN3_,
    input BTN4_, input BTN5_, input BTN6_, input BTN7_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Las llaves agrupan ocho señales sueltas como si fueran un vector de 8 bits.
    // ~ invierte cada bit: botón presionado (0) se convierte en LED encendido (1).
    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} =
           ~{BTN7_, BTN6_, BTN5_, BTN4_, BTN3_, BTN2_, BTN1_, BTN0_};
endmodule
`

const LOGIC_GATES = `// Cuatro compuertas, ocho entradas y cuatro salidas.
// Qué aprendés: señales internas wire y operadores lógicos bit a bit.
// Idea clave: &: AND, |: OR, ^: XOR y ~: NOT.
// Probá: cambiá una operación o combiná tres botones en una expresión.
module top_module (
    input BTN0_, input BTN1_, input BTN2_, input BTN3_,
    input BTN4_, input BTN5_, input BTN6_, input BTN7_,
    output LED0, output LED1, output LED2, output LED3
);
    // Estos wires crean versiones activas en alto de los botones físicos.
    // wire representa una conexión; no guarda estado entre ciclos.
    wire a0 = ~BTN0_;
    wire a1 = ~BTN1_;
    wire a2 = ~BTN2_;
    wire a3 = ~BTN3_;
    wire a4 = ~BTN4_;
    wire a5 = ~BTN5_;
    wire a6 = ~BTN6_;
    wire a7 = ~BTN7_;

    assign LED0 = a0 & a1;    // AND: ambos botones deben estar presionados.
    assign LED1 = a2 | a3;    // OR: alcanza con presionar uno de los dos.
    assign LED2 = a4 ^ a5;    // XOR: se enciende si las entradas son distintas.
    assign LED3 = ~(a6 & a7); // NAND: negación de una compuerta AND.
endmodule
`

const HALF_ADDER = `// Sumador medio de dos bits.
// Qué aprendés: combinar XOR y AND para sumar dos entradas binarias.
// Idea clave: XOR produce la suma y AND produce el acarreo.
// Probá: recorré las cuatro combinaciones de BTN0 y BTN1.
module top_module (
    input BTN0_, input BTN1_,
    output LED0, output LED1
);
    // Los botones de Azukar son activos en bajo: presionar entrega cero físico.
    wire a = ~BTN0_;
    wire b = ~BTN1_;

    assign LED0 = a ^ b; // SUM: vale 1 cuando las entradas son diferentes.
    assign LED1 = a & b; // CARRY: vale 1 cuando ambas entradas son 1.
endmodule
`

const HALF_ADDER_MODULE = `// Módulo auxiliar reutilizado dos veces por top_module.
module half_adder (
    input  wire a,
    input  wire b,
    output wire sum,
    output wire carry
);
    assign sum   = a ^ b;
    assign carry = a & b;
endmodule
`

const FULL_ADDER = `// Sumador completo de un bit construido con dos módulos half_adder.
// Qué aprendés: dividir un circuito en módulos y conectarlos con señales internas.
// Idea clave: además de A y B, un full adder suma el acarreo de entrada CIN.
// Probá: BTN0 + BTN1 + BTN2; LED0 muestra SUM y LED1 muestra CARRY.
module top_module (
    input BTN0_, input BTN1_, input BTN2_,
    output LED0, output LED1
);
    wire a   = ~BTN0_;
    wire b   = ~BTN1_;
    wire cin = ~BTN2_;

    // Estas señales conectan las dos instancias de half_adder.v.
    wire sum_ab;
    wire carry_ab;
    wire carry_cin;

    half_adder add_ab (
        .a(a),
        .b(b),
        .sum(sum_ab),
        .carry(carry_ab)
    );

    half_adder add_cin (
        .a(sum_ab),
        .b(cin),
        .sum(LED0),
        .carry(carry_cin)
    );

    // Hay acarreo final si cualquiera de los dos sumadores generó uno.
    assign LED1 = carry_ab | carry_cin;
endmodule
`

const MULTIPLEXER = `// Multiplexor 4 a 1.
// Qué aprendés: vectores, bloques combinacionales y la sentencia case.
// Idea clave: BTN0..3 son datos; BTN4..5 eligen cuál llega a LED0.
// Probá: intercambiá data[0] y data[3] para cambiar el orden de selección.
module top_module (
    input BTN0_, input BTN1_, input BTN2_, input BTN3_,
    input BTN4_, input BTN5_,
    output reg LED0
);
    // [3:0] declara un bus de cuatro bits. Las llaves ordenan sus señales.
    wire [3:0] data = ~{BTN3_, BTN2_, BTN1_, BTN0_};
    wire [1:0] select = ~{BTN5_, BTN4_};

    // always @* se reevalúa cuando cambia cualquiera de sus entradas.
    // LED0 es reg porque recibe su valor dentro de un bloque always.
    always @* begin
        case (select)
            2'b00: LED0 = data[0];
            2'b01: LED0 = data[1];
            2'b10: LED0 = data[2];
            default: LED0 = data[3]; // Cubre el selector 2'b11 y evita un latch.
        endcase
    end
endmodule
`

const DECODER = `// Decodificador binario de 3 a 8.
// Qué aprendés: representar números con bits y desplazar un vector.
// Idea clave: BTN0..2 forman un número de 0 a 7 que selecciona un LED.
// Probá: cambiá el patrón inicial para encender dos LEDs por posición.
module top_module (
    input BTN0_, input BTN1_, input BTN2_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // BTN2 es el bit más significativo y BTN0 el menos significativo.
    wire [2:0] select = ~{BTN2_, BTN1_, BTN0_};
    // Desplazar 0000_0001 N lugares produce un único uno en la posición N.
    wire [7:0] decoded = 8'b0000_0001 << select;

    // La concatenación reparte el vector decoded entre los ocho pines LED.
    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} = decoded;
endmodule
`

const SR_LATCH = `// Comportamiento SR adaptado a los recursos de una FPGA iCE40.
// Qué aprendés: Set guarda uno, Reset guarda cero y ninguna entrada conserva q.
// Idea clave: la iCE40 no tiene latches transparentes; muestreamos S/R con CLK12.
// Probá: BTN0 hace Set, BTN1 hace Reset y Reset gana si pulsás ambos.
module top_module (
    input CLK12, input BTN0_, input BTN1_,
    output LED0, output LED1
);
    wire set   = ~BTN0_;
    wire reset = ~BTN1_;
    reg q = 1'b0;

    // A 12 MHz la respuesta parece inmediata para botones accionados a mano.
    // Un latch transparente inferido no puede legalizarse en synth_ice40.
    always @(posedge CLK12) begin
        if (reset)
            q <= 1'b0;
        else if (set)
            q <= 1'b1;
        // Sin otro cambio: al soltar los botones, el flip-flop conserva q.
    end

    assign LED0 = q;
    assign LED1 = ~q;
endmodule
`

const D_FLIP_FLOP = `// Flip-flop D.
// Qué aprendés: guardar estado, detectar flancos y usar un reset asíncrono.
// Idea clave: BTN0 es D, BTN1 es clock y BTN2 reinicia el estado.
// Probá: elegí D con BTN0, soltalo y presioná BTN1 para capturar el valor.
module top_module (
    input BTN0_, input BTN1_, input BTN2_,
    output LED0, output LED1
);
    // reg conserva su valor hasta que un bloque secuencial lo modifica.
    reg q = 1'b0;

    // Al presionar un botón activo en bajo aparece un flanco negedge: 1 -> 0.
    // BTN2 está en la sensibilidad para que el reset actúe sin esperar al clock.
    always @(negedge BTN1_ or negedge BTN2_) begin
        if (!BTN2_)
            q <= 1'b0;
        else
            q <= ~BTN0_; // <= es asignación no bloqueante para lógica secuencial.
    end

    assign LED0 = q;  // Salida normal Q.
    assign LED1 = ~q; // Salida complementaria.
endmodule
`

const JK_LATCH = `// Biestable JK con captura manual por flanco.
// Qué aprendés: los cuatro comportamientos JK: memoria, reset, set y toggle.
// Idea clave: BTN2 actúa como clock; la FPGA captura J y K al presionarlo.
// Probá: BTN0=J, BTN1=K, BTN2=captura y BTN3=reset asíncrono.
module top_module (
    input BTN0_, input BTN1_, input BTN2_, input BTN3_,
    output LED0, output LED1
);
    wire j = ~BTN0_;
    wire k = ~BTN1_;
    reg q = 1'b0;

    // Se usa captura por flanco, la implementación estable de un JK en una FPGA.
    // Un latch JK transparente con J=K=1 puede sufrir race-around y oscilar.
    always @(negedge BTN2_ or negedge BTN3_) begin
        if (!BTN3_)
            q <= 1'b0;
        else begin
            case ({j, k})
                2'b00: q <= q;    // Memoria.
                2'b01: q <= 1'b0; // Reset.
                2'b10: q <= 1'b1; // Set.
                2'b11: q <= ~q;   // Toggle.
            endcase
        end
    end

    assign LED0 = q;
    assign LED1 = ~q;
endmodule
`

const BINARY_COUNTER = `// Contador binario de 8 bits a cuatro pasos por segundo.
// Qué aprendés: contadores, división de frecuencia y asignaciones no bloqueantes.
// Idea clave: CLK12 entrega 12 millones de pulsos por segundo; contamos 3 millones.
// Probá: reducí 2_999_999 para acelerar el conteo o aumentalo para frenarlo.
module top_module (
    input CLK12, input BTN0_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter TICK_CYCLES = 3_000_000;
    // 22 bits alcanzan para representar valores mayores a 2.999.999.
    reg [21:0] divider = 22'd0;
    // Este registro es el número binario que veremos en los ocho LEDs.
    reg [7:0] count = 8'd0;

    // posedge CLK12 ejecuta el bloque una vez por cada flanco ascendente del reloj.
    always @(posedge CLK12) begin
        if (!BTN0_) begin
            // BTN0 es activo en bajo: al presionarlo reiniciamos ambos registros.
            divider <= 22'd0;
            count <= 8'd0;
        end else if (divider == TICK_CYCLES - 1) begin
            // Cada 3.000.000 ciclos pasan 0,25 s: cuatro incrementos por segundo.
            divider <= 22'd0;
            count <= count + 1'b1;
        end else begin
            divider <= divider + 1'b1;
        end
    end

    // LED0 muestra el bit menos significativo; cambia en cada incremento.
    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} = count;
endmodule
`

const BLINKY_12 = `// Blinky de aproximadamente 1 Hz con CLK12.
// Qué aprendés: obtener una señal lenta a partir del reloj de la placa.
// Idea clave: alternar el LED cada medio segundo produce un período de un segundo.
// Probá: usá 2_999_999 para duplicar la frecuencia de parpadeo.
module top_module (input CLK12, output reg LED0);
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter TICK_CYCLES = 6_000_000;
    // El divisor cuenta los ciclos del reloj de 12 MHz.
    reg [22:0] divider = 23'd0;

    // initial define el estado conocido con el que arranca el registro en la FPGA.
    initial LED0 = 1'b0;

    always @(posedge CLK12) begin
        if (divider == TICK_CYCLES - 1) begin
            divider <= 23'd0;
            LED0 <= ~LED0; // Invierte el LED después de 6 millones de ciclos.
        end else begin
            divider <= divider + 1'b1;
        end
    end
endmodule
`

const BLINKY_100 = `// Blinky de 1 Hz con el oscilador CLK100.
// Qué aprendés: ajustar el divisor y su ancho al reloj físico de 100 MHz.
// Idea clave: 50 millones de ciclos son medio segundo; dos cambios forman 1 Hz.
// Probá: usá TICK_CYCLES = 25_000_000 para obtener un parpadeo de 2 Hz.
module top_module (input CLK100, output reg LED0);
    // El testbench reduce este parámetro; la placa conserva el período de 1 s.
    parameter TICK_CYCLES = 50_000_000;
    localparam LAST_TICK = TICK_CYCLES - 1;
    // 26 bits alcanzan para contar de 0 a 49.999.999.
    reg [25:0] divider = 26'd0;
    initial LED0 = 1'b0;

    always @(posedge CLK100) begin
        if (divider == LAST_TICK[25:0]) begin
            divider <= 26'd0;
            LED0 <= ~LED0;
        end else begin
            divider <= divider + 1'b1;
        end
    end
endmodule
`

const DUAL_CLOCK_BLINKY = `// Dos dominios de reloj independientes.
// Qué aprendés: un diseño puede tener bloques gobernados por relojes distintos.
// Idea clave: LED0 usa CLK12 a 12 MHz y LED1 usa CLK100 a 100 MHz.
// Probá: cambiá un límite sin tocar el otro y compará ambos parpadeos.
module top_module (
    input CLK12, input CLK100,
    output reg LED0, output reg LED1
);
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter TICK12_CYCLES = 6_000_000;
    parameter TICK100_CYCLES = 10_000_000;
    // Cada dominio necesita su propio estado; no compartimos registros entre relojes.
    reg [22:0] div12 = 23'd0;
    reg [23:0] div100 = 24'd0;

    initial begin
        LED0 = 1'b0;
        LED1 = 1'b0;
    end

    // Primer dominio: alterna LED0 cada 6.000.000 ciclos, dando 1 Hz.
    always @(posedge CLK12) begin
        if (div12 == TICK12_CYCLES - 1) begin
            div12 <= 23'd0;
            LED0 <= ~LED0;
        end else begin
            div12 <= div12 + 1'b1;
        end
    end

    // Segundo dominio: alterna LED1 cada 10.000.000 ciclos, dando 5 Hz.
    always @(posedge CLK100) begin
        if (div100 == TICK100_CYCLES - 1) begin
            div100 <= 24'd0;
            LED1 <= ~LED1;
        end else begin
            div100 <= div100 + 1'b1;
        end
    end
endmodule
`

const SELECTABLE_DIVIDER = `// Divisor de frecuencia seleccionable.
// Qué aprendés: cada bit de un contador divide por dos la frecuencia anterior.
// Idea clave: BTN0 y BTN1 seleccionan qué bit del contador llega a LED0.
// Probá: agregá LED1 conectado a divider[23] como frecuencia de referencia.
module top_module (
    input CLK12, input BTN0_, input BTN1_,
    output reg LED0
);
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter LOW_BIT = 19;
    // Un contador binario libre funciona como una cadena de divisores por dos.
    reg [31:0] divider = 32'd0;
    // Los botones activos en bajo se invierten para obtener un selector natural.
    wire [1:0] select = ~{BTN1_, BTN0_};

    // Sin reset: el contador avanza continuamente mientras la FPGA está encendida.
    always @(posedge CLK12)
        divider <= divider + 1'b1;

    // Este bloque es un multiplexor combinacional entre cuatro bits del contador.
    always @* begin
        case (select)
            2'b00: LED0 = divider[LOW_BIT+3];
            2'b01: LED0 = divider[LOW_BIT+2];
            2'b10: LED0 = divider[LOW_BIT+1];
            default: LED0 = divider[LOW_BIT];
        endcase
    end
endmodule
`

const EDGE_COUNTER = `// Sincronizador, detector de flanco y contador de pulsaciones.
// Qué aprendés: sincronizar una entrada externa y detectar el instante de pulsación.
// Idea clave: BTN0 suma y BTN7 reinicia; el ejemplo de antirrebote mejora esta entrada.
// Probá: pulsá BTN0 lentamente y observá si el contacto mecánico suma más de una vez.
module top_module (
    input CLK12, input BTN0_, input BTN7_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Dos registros en serie reducen el riesgo de metastabilidad al entrar a CLK12.
    reg button_meta = 1'b1;
    reg button_sync = 1'b1;
    // Guardamos la muestra anterior para comparar viejo contra nuevo.
    reg button_prev = 1'b1;
    reg [7:0] count = 8'd0;

    always @(posedge CLK12) begin
        // Por las asignaciones <=, cada etapa recibe el valor del ciclo anterior.
        button_meta <= BTN0_;
        button_sync <= button_meta;
        button_prev <= button_sync;

        if (!BTN7_)
            count <= 8'd0;
        // Un valor anterior 1 y uno actual 0 forman el flanco de pulsación.
        else if (button_prev && !button_sync)
            count <= count + 1'b1;
    end

    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} = count;
endmodule
`

const DEBOUNCED_COUNTER = `// Antirrebote de 20 ms y contador de pulsaciones.
// Qué aprendés: aceptar una entrada solamente después de permanecer estable.
// Idea clave: BTN0 suma una vez por pulsación y BTN7 reinicia el contador.
// Probá: comparalo con "Detector de flanco y contador" usando pulsaciones rápidas o suaves.
module top_module (
    input CLK12, input BTN0_, input BTN7_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // 12 MHz por 0,020 segundos = 240.000 ciclos de estabilidad requerida.
    parameter DEBOUNCE_CYCLES = 240_000;

    // Las dos primeras etapas sincronizan la señal con el reloj de la FPGA.
    reg button_meta = 1'b1;
    reg button_sync = 1'b1;
    // button_stable es el valor ya validado por el filtro antirrebote.
    reg button_stable = 1'b1;
    reg button_prev = 1'b1;
    reg [17:0] debounce_count = 18'd0;
    reg [7:0] presses = 8'd0;

    always @(posedge CLK12) begin
        button_meta <= BTN0_;
        button_sync <= button_meta;
        button_prev <= button_stable;

        // Si la entrada vuelve al valor aceptado, el posible rebote se descarta.
        if (button_sync == button_stable) begin
            debounce_count <= 18'd0;
        end else if (debounce_count == DEBOUNCE_CYCLES - 1) begin
            // El nuevo nivel duró 20 ms: recién ahora pasa a ser válido.
            debounce_count <= 18'd0;
            button_stable <= button_sync;
        end else begin
            debounce_count <= debounce_count + 1'b1;
        end

        if (!BTN7_)
            presses <= 8'd0;
        // Contamos solamente la transición estable de suelto a presionado.
        else if (button_prev && !button_stable)
            presses <= presses + 1'b1;
    end

    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} = presses;
endmodule
`

const WALKING_LED = `// Registro de desplazamiento circular o LED caminante.
// Qué aprendés: desplazar un patrón y reinsertar el bit que sale por un extremo.
// Idea clave: BTN0 reinicia el punto luminoso en LED0.
// Probá: arrancá con 8'b0000_0011 para hacer caminar dos LEDs juntos.
module top_module (
    input CLK12, input BTN0_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter TICK_CYCLES = 1_200_000;
    // divider genera el ritmo visible; leds guarda el patrón que se desplaza.
    reg [20:0] divider = 21'd0;
    reg [7:0] leds = 8'b0000_0001;

    always @(posedge CLK12) begin
        if (!BTN0_) begin
            divider <= 21'd0;
            leds <= 8'b0000_0001;
        end else if (divider == TICK_CYCLES - 1) begin
            divider <= 21'd0;
            // El antiguo bit 7 vuelve a entrar por el bit 0: rotación circular.
            leds <= {leds[6:0], leds[7]};
        end else begin
            divider <= divider + 1'b1;
        end
    end

    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} = leds;
endmodule
`

const PWM_BRIGHTNESS = `// Ocho niveles de brillo por PWM.
// Qué aprendés: controlar potencia variando el porcentaje de tiempo encendido.
// Idea clave: el ojo promedia los pulsos rápidos y percibe distintos brillos.
// Probá: cambiá los umbrales y diseñá una escala de brillo uniforme para tu vista.
module top_module (
    input CLK12,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Este contador recorre 0..255 y vuelve automáticamente a cero.
    reg [7:0] pwm = 8'd0;

    always @(posedge CLK12)
        pwm <= pwm + 1'b1;

    // Cada comparación define el ciclo de trabajo: 16/256, 32/256, etc.
    assign LED0 = pwm < 8'd16;
    assign LED1 = pwm < 8'd32;
    assign LED2 = pwm < 8'd64;
    assign LED3 = pwm < 8'd96;
    assign LED4 = pwm < 8'd128;
    assign LED5 = pwm < 8'd160;
    assign LED6 = pwm < 8'd208;
    assign LED7 = pwm < 8'd255; // Encendido durante 255 de cada 256 ciclos.
endmodule
`

const TRAFFIC_LIGHT_FSM = `// Máquina de estados de un semáforo.
// Qué aprendés: separar el estado, sus transiciones y la lógica de salida.
// Idea clave: LED0 es rojo, LED1 amarillo, LED2 verde y BTN0 reinicia.
// Probá: modificá la duración de cada estado o eliminá RED_YELLOW de la secuencia.
module top_module (
    input CLK12, input BTN0_,
    output LED0, output LED1, output LED2
);
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter SECOND_CYCLES = 12_000_000;
    // localparam da nombres legibles a los cuatro valores posibles del estado.
    localparam RED = 2'd0;
    localparam RED_YELLOW = 2'd1;
    localparam GREEN = 2'd2;
    localparam YELLOW = 2'd3;

    reg [1:0] state = RED;       // Estado actual de la máquina.
    reg [23:0] divider = 24'd0;
    reg [2:0] seconds = 3'd0;    // Segundos transcurridos dentro del estado.

    // Bloque secuencial: mide segundos y decide cuándo cambiar de estado.
    always @(posedge CLK12) begin
        if (!BTN0_) begin
            state <= RED;
            divider <= 24'd0;
            seconds <= 3'd0;
        end else if (divider == SECOND_CYCLES - 1) begin
            // Doce millones de ciclos de CLK12 equivalen a un segundo.
            divider <= 24'd0;
            if ((state == RED && seconds == 3'd4) ||
                (state == RED_YELLOW && seconds == 3'd0) ||
                (state == GREEN && seconds == 3'd4) ||
                (state == YELLOW && seconds == 3'd1)) begin
                seconds <= 3'd0;
                // La transición describe el recorrido circular del semáforo.
                case (state)
                    RED: state <= RED_YELLOW;
                    RED_YELLOW: state <= GREEN;
                    GREEN: state <= YELLOW;
                    default: state <= RED;
                endcase
            end else begin
                seconds <= seconds + 1'b1;
            end
        end else begin
            divider <= divider + 1'b1;
        end
    end

    // Decodificación combinacional: también refleja el estado inicial RED.
    // assign evalúa desde el inicio, sin esperar una transición de state.
    assign LED0 = (state == RED) || (state == RED_YELLOW);
    assign LED1 = (state == RED_YELLOW) || (state == YELLOW);
    assign LED2 = (state == GREEN);
endmodule
`

const UART_BUTTONS = `// Informa por UART qué botón se presionó.
// Qué aprendés: antirrebote, eventos pendientes e interfaz con otro módulo.
// Idea clave: cada pulsación envía BTN0, BTN1, ... por UART a 115200 8N1.
// Probá: cambiá las letras del case para transmitir otro formato de mensaje.
module top_module (
    input CLK12,
    input BTN0_, input BTN1_, input BTN2_, input BTN3_,
    input BTN4_, input BTN5_, input BTN6_, input BTN7_,
    output TX,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Veinte milisegundos de estabilidad eliminan el rebote de los pulsadores.
    parameter DEBOUNCE_CYCLES = 240_000;

    // Agrupamos los ocho botones para procesarlos en paralelo como un vector.
    wire [7:0] raw_buttons = {BTN7_, BTN6_, BTN5_, BTN4_, BTN3_, BTN2_, BTN1_, BTN0_};
    // Las dos primeras etapas sincronizan; stable contiene el valor filtrado.
    reg [7:0] buttons_meta = 8'hFF;
    reg [7:0] buttons_sync = 8'hFF;
    reg [7:0] buttons_stable = 8'hFF;
    reg [7:0] buttons_prev = 8'hFF;
    reg [17:0] debounce_count = 18'd0;
    // pending recuerda pulsaciones mientras el transmisor todavía está ocupado.
    reg [7:0] pending = 8'h00;

    // Interfaz con uart_tx: data es el byte y wr es un pulso de un ciclo.
    reg uart_wr = 1'b0;
    reg [7:0] uart_data = 8'h00;
    wire uart_busy;
    reg sending = 1'b0;
    reg [2:0] button_number = 3'd0;
    reg [2:0] character = 3'd0;
    // Detectamos flancos 1 -> 0 y los combinamos con los eventos en espera.
    wire [7:0] button_events = pending | (buttons_prev & ~buttons_stable);
    reg [2:0] next_button;

    // Codificador de prioridad: selecciona el botón pendiente de menor número.
    always @* begin
        if (button_events[0]) next_button = 3'd0;
        else if (button_events[1]) next_button = 3'd1;
        else if (button_events[2]) next_button = 3'd2;
        else if (button_events[3]) next_button = 3'd3;
        else if (button_events[4]) next_button = 3'd4;
        else if (button_events[5]) next_button = 3'd5;
        else if (button_events[6]) next_button = 3'd6;
        else next_button = 3'd7;
    end

    // Instanciamos el módulo del archivo uart_tx.v y ajustamos sus parámetros.
    uart_tx #(.CLK_HZ(12_000_000), .BAUD(115200)) serial (
        .clk(CLK12), .wr(uart_wr), .din(uart_data), .busy(uart_busy), .tx(TX)
    );

    always @(posedge CLK12) begin
        buttons_meta <= raw_buttons;
        buttons_sync <= buttons_meta;
        buttons_prev <= buttons_stable;
        uart_wr <= 1'b0;

        // Primera parte: filtro antirrebote compartido por el vector de botones.
        if (buttons_sync == buttons_stable) begin
            debounce_count <= 18'd0;
        end else if (debounce_count == DEBOUNCE_CYCLES - 1) begin
            debounce_count <= 18'd0;
            buttons_stable <= buttons_sync;
        end else begin
            debounce_count <= debounce_count + 1'b1;
        end

        // Segunda parte: toma un evento cuando la UART queda disponible.
        if (!sending && !uart_busy && button_events != 8'h00) begin
            sending <= 1'b1;
            character <= 3'd0;
            button_number <= next_button;
            pending <= button_events & ~(8'b0000_0001 << next_button);
        end else if (sending && !uart_busy && !uart_wr) begin
            pending <= button_events;
            // character recorre los seis bytes: B T N dígito CR LF.
            case (character)
                3'd0: uart_data <= "B";
                3'd1: uart_data <= "T";
                3'd2: uart_data <= "N";
                3'd3: uart_data <= "0" + {5'b0, button_number};
                3'd4: uart_data <= 8'h0D;
                default: uart_data <= 8'h0A;
            endcase
            uart_wr <= 1'b1;
            if (character == 3'd5)
                sending <= 1'b0;
            else
                character <= character + 1'b1;
        end else begin
            pending <= button_events;
        end
    end

    assign {LED7, LED6, LED5, LED4, LED3, LED2, LED1, LED0} = ~buttons_stable;
endmodule
`

const COMPLETE_LAB = `// Laboratorio completo de Azukar v2.
// Qué aprendés: combinar lógica combinacional, contadores y un módulo UART.
// Idea clave: un único diseño puede contener varios circuitos independientes.
// Probá: modificá una compuerta, la velocidad de los LEDs o el mensaje serie.
// Hardware: CLK12 a 12 MHz, botones activos en bajo y UART a 115200 8N1.

module top_module (
    input  CLK12,
    input  BTN0_,
    input  BTN1_,
    input  BTN2_,
    input  BTN3_,
    input  BTN4_,
    input  BTN5_,
    input  BTN6_,
    input  BTN7_,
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
    // Valores de placa; tb.v puede reducirlos para observar cambios sin simular millones de ciclos.
    parameter LED_LOW_BIT = 22;
    parameter GAP_CYCLES = 3_000_000;
    // Bloque combinacional: los cuatro primeros LEDs responden inmediatamente.
    assign LED0 = (~BTN0_) & (~BTN1_);
    assign LED1 = (~BTN2_) | (~BTN3_);
    assign LED2 = (~BTN4_) ^ (~BTN5_);
    assign LED3 = ~BTN6_;

    // Bloque secuencial: cada bit alto del contador divide la frecuencia por dos.
    reg [31:0] div = 32'd0;

    always @(posedge CLK12) begin
        // BTN7 reinicia; <= actualiza el registro al finalizar el ciclo actual.
        if (!BTN7_)
            div <= 32'd0;
        else
            div <= div + 1'b1;
    end

    // Elegir bits consecutivos produce cuatro velocidades de parpadeo.
    assign LED4 = div[LED_LOW_BIT];
    assign LED5 = div[LED_LOW_BIT+1];
    assign LED6 = div[LED_LOW_BIT+2];
    assign LED7 = div[LED_LOW_BIT+3];

    // Señales de control para el transmisor definido en uart_tx.v.
    wire       uart_busy;
    reg        uart_wr   = 1'b0;
    reg [7:0]  uart_data = 8'h00;
    reg [3:0]  msg_idx   = 4'd0;
    reg [21:0] gap       = 22'd0;

    // Instanciar un módulo es conectar sus puertos con señales de top_module.
    uart_tx u_tx (
        .clk (CLK12),
        .wr  (uart_wr),
        .din (uart_data),
        .busy(uart_busy),
        .tx  (TX)
    );

    // Este bloque envía "Hola UART" carácter por carácter y luego espera.
    always @(posedge CLK12) begin
        // wr vale uno durante un solo ciclo cada vez que entregamos un byte.
        uart_wr <= 1'b0;
        if (!BTN7_) begin
            msg_idx <= 4'd0;
            gap     <= 22'd0;
        end else if (gap != 22'd0) begin
            gap <= gap - 1'b1;
        end else if (!uart_busy && !uart_wr) begin
            // case convierte el índice del mensaje en el próximo byte ASCII.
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
                // Al terminar CR+LF, esperamos antes de repetir el mensaje.
                msg_idx <= 4'd0;
                gap     <= GAP_CYCLES;
            end else begin
                msg_idx <= msg_idx + 1'b1;
            end
        end
    end
endmodule
`

const DFF_CHAIN_BOARD = `// Cadena de cuatro flip-flops D.
// Qué aprendés: conectar instancias y seguir un bit a través de cuatro etapas.
// Idea clave: BTN0 es el dato, cada pulsación de BTN1 lo desplaza hacia LED0..3.
// Probá: ingresá 1, 0, 1, 1 y observá cómo avanza el patrón en cada captura.
// El pulsador físico puede rebotar: agregá antirrebote para capturas confiables.
module top_module (
    input BTN0_, input BTN1_,
    output LED0, output LED1, output LED2, output LED3
);
    wire [3:0] q;

    // Todos reciben el mismo clock. Por las asignaciones <=, cada etapa toma
    // el valor anterior de la etapa que tiene a su izquierda.
    flip_flop_d u0 (.clk(~BTN1_), .d(~BTN0_), .q(q[0]));
    flip_flop_d u1 (.clk(~BTN1_), .d(q[0]), .q(q[1]));
    flip_flop_d u2 (.clk(~BTN1_), .d(q[1]), .q(q[2]));
    flip_flop_d u3 (.clk(~BTN1_), .d(q[2]), .q(q[3]));

    assign {LED3, LED2, LED1, LED0} = q;
endmodule
`

const BCD_COUNTER = `// Contador decimal de 00 a 99 en los ocho LEDs.
// Qué aprendés: reutilizar un módulo con parámetros y encadenar contadores con habilitaciones.
// Idea clave: cada dígito es un mod_counter con N = 10; su wrap hace avanzar al dígito siguiente.
// Probá: mantené BTN1 para contar diez veces más rápido y ver el paso de 99 a 00; BTN0 vuelve a 00.
module top_module #(
    parameter integer CLK_HZ = 12_000_000
) (
    input  CLK12,
    input  BTN0_, input BTN1_,
    output LED0, output LED1, output LED2, output LED3,
    output LED4, output LED5, output LED6, output LED7
);
    // Los botones cambian en cualquier momento, sin relación con CLK12:
    // pasan por dos flip-flops antes de usarse. Son activos en bajo, de ahí el ~.
    reg [1:0] btn_raw = 2'b00;
    reg [1:0] btn     = 2'b00;
    always @(posedge CLK12) begin
        btn_raw <= {~BTN1_, ~BTN0_};
        btn     <= btn_raw;
    end
    wire clear = btn[0];   // BTN0: volver a 00
    wire fast  = btn[1];   // BTN1: avanzar cada décima de segundo

    // Base de tiempo: un pulso de un ciclo cada décima de segundo.
    wire tenth;
    mod_counter #(.N(CLK_HZ / 10)) u_base (
        .clk(CLK12), .clear(clear), .en(1'b1), .count(), .wrap(tenth)
    );

    // Diez décimas forman un segundo.
    wire second;
    mod_counter #(.N(10)) u_tenths (
        .clk(CLK12), .clear(clear), .en(tenth), .count(), .wrap(second)
    );

    // Lo que se ve avanza cada segundo, o cada décima con BTN1 presionado.
    wire step = fast ? tenth : second;

    wire [3:0] units, tens;
    wire units_wrap;
    mod_counter #(.N(10)) u_units (
        .clk(CLK12), .clear(clear), .en(step), .count(units), .wrap(units_wrap)
    );
    mod_counter #(.N(10)) u_tens (
        .clk(CLK12), .clear(clear), .en(units_wrap), .count(tens), .wrap()
    );

    // BCD: cada dígito decimal ocupa cuatro bits, de 0000 (0) a 1001 (9).
    assign {LED3, LED2, LED1, LED0} = units;
    assign {LED7, LED6, LED5, LED4} = tens;
endmodule
`

const PLL_48MHZ = `// El PLL convierte los 12 MHz de CLK12 en 48 MHz.
// Qué aprendés: usar el PLL de la iCE40 y arrancar la lógica recién cuando su salida es estable.
// Idea clave: el mismo contador a 12 MHz y a 48 MHz; LED1 parpadea cuatro veces más rápido que LED0.
// Probá: cambiá BIT por 22 o 24; los dos LEDs cambian de ritmo y la relación sigue siendo 4 a 1.
module top_module #(
    parameter integer BIT = 23   // bit de los contadores que se ve en los LEDs
) (
    input  CLK12,
    output LED0, output LED1, output LED7
);
    wire clk48, pll_lock;
    clock_x4 u_clock (.clk12(CLK12), .clk48(clk48), .pll_lock(pll_lock));

    // Contador a 12 MHz: arranca con la placa.
    reg [BIT:0] count12 = 0;
    always @(posedge CLK12)
        count12 <= count12 + 1'b1;

    // pll_lock cambia sin relación con clk48: pasa por dos flip-flops.
    reg [1:0] lock_sync = 2'b00;
    always @(posedge clk48)
        lock_sync <= {lock_sync[0], pll_lock};
    wire running = lock_sync[1];

    // Contador a 48 MHz: queda en cero hasta que el PLL enganchó.
    reg [BIT:0] count48 = 0;
    always @(posedge clk48)
        if (!running) count48 <= 0;
        else          count48 <= count48 + 1'b1;

    assign LED0 = count12[BIT];
    assign LED1 = count48[BIT];
    assign LED7 = running;   // encendido: el PLL está enganchado
endmodule
`

const EXAMPLE_DEFINITIONS: FpgaExampleDefinition[] = [
  verilogExample('fixed-leds', FIXED_LEDS),
  verilogExample('buttons-to-leds', BUTTONS_TO_LEDS),
  verilogExample('logic-gates', LOGIC_GATES),
  verilogExample('half-adder', HALF_ADDER),
  verilogExample('full-adder', FULL_ADDER, {
    extraFiles: [{ name: 'half_adder.v', content: HALF_ADDER_MODULE, open: true }],
  }),
  verilogExample('multiplexer', MULTIPLEXER),
  verilogExample('decoder', DECODER),
  verilogExample('sr-latch', SR_LATCH, { clocks: ['CLK12'] }),
  verilogExample('d-flip-flop', D_FLIP_FLOP),
  verilogExample('jk-latch', JK_LATCH),
  verilogExample('binary-counter', BINARY_COUNTER, { clocks: ['CLK12'] }),
  verilogExample('blinky-12mhz', BLINKY_12, { clocks: ['CLK12'] }),
  verilogExample('blinky-100mhz', BLINKY_100, { clocks: ['CLK100'] }),
  verilogExample('dual-clock-blinky', DUAL_CLOCK_BLINKY, { clocks: ['CLK12', 'CLK100'] }),
  verilogExample('selectable-divider', SELECTABLE_DIVIDER, { clocks: ['CLK12'] }),
  verilogExample('edge-counter', EDGE_COUNTER, { clocks: ['CLK12'] }),
  verilogExample('debounced-counter', DEBOUNCED_COUNTER, { clocks: ['CLK12'] }),
  verilogExample('dff-chain', DFF_CHAIN_BOARD, {
    extraFiles: [{ ...DFF_CHAIN_FILES[1]! }],
  }),
  verilogExample('walking-led', WALKING_LED, { clocks: ['CLK12'] }),
  verilogExample('pwm-brightness', PWM_BRIGHTNESS, { clocks: ['CLK12'] }),
  verilogExample('traffic-light-fsm', TRAFFIC_LIGHT_FSM, { clocks: ['CLK12'] }),
  verilogExample('uart-buttons', UART_BUTTONS, {
    extraFiles: [{ name: 'uart_tx.v', content: UART_TX_VERILOG, open: true }],
    clocks: ['CLK12'],
  }),
  verilogExample('complete-lab', COMPLETE_LAB, {
    extraFiles: [{ name: 'uart_tx.v', content: UART_TX_VERILOG, open: true }],
    clocks: ['CLK12'],
  }),
  verilogExample('bcd-counter', BCD_COUNTER, {
    extraFiles: [{ name: 'mod_counter.v', content: MOD_COUNTER_VERILOG, open: true }],
    clocks: ['CLK12'],
  }),
  verilogExample('pll-48mhz', PLL_48MHZ, {
    extraFiles: [{ name: 'clock_x4.v', content: CLOCK_X4_VERILOG, open: true }],
    clocks: ['CLK12'],
  }),
  verilogExample('occupancy-test', OCCUPANCY_TEST, { clocks: ['CLK12'], boardOnly: true }),
]

/** The displayed number is always the current one-based array position. */
export const AZUKAR_EXAMPLES: FpgaExample[] = EXAMPLE_DEFINITIONS.map((example, index) => ({
  ...example,
  order: index + 1,
}))

function pcfForExampleClocks(pcf: string, clocks: string[]): string {
  const active = new Set(clocks)
  return pcf
    .split(/\r?\n/)
    .map((line) => {
      const match = /^([ \t]*)#?[ \t]*(set_frequency[ \t]+([^ \t#]+)[ \t]+[^ \t#]+)([ \t]*(?:#.*)?)$/.exec(line)
      if (!match) return line
      const [, indent = '', directive = '', net = '', suffix = ''] = match
      return `${indent}${active.has(net) ? '' : '#'}${directive}${suffix}`
    })
    .join('\n')
}

export function azukarExampleProject(example: FpgaExample, pcf: string): FpgaFile[] {
  return [
    ...example.files.map((file) => ({ ...file })),
    { name: 'pins.pcf', content: pcfForExampleClocks(pcf, example.clocks), open: true },
  ]
}

export function blankProject(): { top: string; files: FpgaFile[] } {
  return { top: BLINKY_TOP, files: [] }
}
