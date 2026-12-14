/**
 * GPIO low-byte encoding from IceStorm iceprog.c `set_cs_creset`.
 * Copyright (C) 2015 Claire Xenia Wolf, 2018 Piotr Esden-Tempski (ISC).
 * https://github.com/YosysHQ/icestorm — notice in web/public/THIRD_PARTY_NOTICES.md
 *
 * Bits come from the active board profile (programmer.adbus).
 * Default is the Iceprog / Alhambra / Azukar / EDU-CIAA map:
 *   SCK, MOSI, CS#, CDONE, CRESET_B
 *
 * For flash, gpio value is 0: CS and CRESET are outputs only while driven
 * low. High means high-Z + board pull-up (SPI master boot). On the flash path
 * SCK and MOSI are outputs only while CRESET holds the FPGA in reset (see
 * iceprogReleaseBus); the SRAM slave path drives SCK (and the data bit) with
 * CRESET high only while the FTDI is the SPI master, and releases them when
 * the load ends (see iceprogSramReleaseCs).
 * SRAM slave drives CRESET high so the mode-sample edge does not wait on
 * the 10 kΩ. Flash /CS and FPGA SPI_SS_B share ADBUS4; ADBUS3 is unused.
 */
import { getActiveAdbus, getActivePid, getActiveVid } from './activeBoard.ts'
import { ICEPROG_ADBUS, type AdbusBits } from './boardTypes.ts'

function adbusMask(bit: number): number {
  return 1 << bit
}

function bits(adbus: AdbusBits = getActiveAdbus()): AdbusBits {
  return adbus
}

export const PIN_SCK = adbusMask(ICEPROG_ADBUS.sck)
export const PIN_MOSI = adbusMask(ICEPROG_ADBUS.mosi)
export const PIN_CS = adbusMask(ICEPROG_ADBUS.cs)
export const PIN_CDONE = adbusMask(ICEPROG_ADBUS.cdone)
export const PIN_CRESET = adbusMask(ICEPROG_ADBUS.creset)

export const FTDI_VID = 0x0403
export const FTDI_PID = 0x6010

export function ftdiVid(): number {
  return getActiveVid()
}

export function ftdiPid(): number {
  return getActivePid()
}

export function cdoneMask(adbus: AdbusBits = getActiveAdbus()): number {
  return adbusMask(adbus.cdone)
}

export type FtdiGpio = { value: number; direction: number }

export function iceprogCsCreset(
  csLow: boolean,
  cresetLow: boolean,
  adbus: AdbusBits = getActiveAdbus(),
): FtdiGpio {
  const map = bits(adbus)
  let direction = adbusMask(map.sck) | adbusMask(map.mosi)
  if (csLow) direction |= adbusMask(map.cs)
  if (cresetLow) direction |= adbusMask(map.creset)
  return { value: 0, direction }
}

/** FPGA in reset, flash selected. */
export function iceprogChipSelect(adbus?: AdbusBits): FtdiGpio {
  return iceprogCsCreset(true, true, adbus ?? getActiveAdbus())
}

/** FPGA in reset, flash idle (CS high-Z). */
export function iceprogChipDeselect(adbus?: AdbusBits): FtdiGpio {
  return iceprogCsCreset(false, true, adbus ?? getActiveAdbus())
}

/**
 * Todo ADBUS en alta impedancia: CS, CRESET, y también SCK y MOSI. La FPGA
 * arranca desde la flash.
 *
 * Acá nos apartamos a propósito de iceprog. Su `flash_release_reset()` deja
 * SCK y MOSI como salidas en 0 (direction 0x03). Al subir CRESET_B, la iCE40
 * arranca como maestra SPI y maneja esas dos líneas para leer la flash. El
 * FT2232H las seguiría tirando a masa a través de R5 y R6 (220 Ω), unos
 * 10–15 mA por línea mientras dura la configuración. iceprog lo sufre 250 ms
 * y después `mpsse_close()` suelta los pines. Esta sesión WebUSB queda
 * abierta, así que la contienda seguiría mientras el diseño cargado use esos
 * pines (por ejemplo, un SoC que ejecuta desde la flash).
 *
 * Todos los bits cambian en el mismo comando SET_BITS_LOW, y la FPGA no
 * genera SCK hasta terminar de borrar su CRAM (del orden de un milisegundo
 * después del flanco de CRESET_B). Así el FT2232H ya está afuera del bus
 * cuando la FPGA empieza a manejarlo. Las operaciones de flash posteriores
 * vuelven a configurar SCK y MOSI como salidas con `iceprogChipSelect()`.
 *
 * El valor lleva el bit de CRESET_B en 1 aunque el pin quede como entrada.
 * Después de una carga en SRAM, CRESET_B está manejado en alto; si este
 * comando mandara valor 0, el FT2232H lo pone en 0 un instante antes de
 * pasarlo a entrada, y ese pulso (a la iCE40 le alcanzan 200 ns) borraba el
 * diseño y hacía arrancar la FPGA desde la flash al apretar Desconectar.
 * Medido en la placa el 2026-12-05: el comando con valor 0 solo, mandado desde
 * la consola, ya reiniciaba la FPGA. Con el bit en 1, CRESET_B nunca baja: o
 * queda en alto manejado un instante, o pasa directo a alta impedancia y lo
 * sostiene R18. Cuando CRESET_B venía en bajo (arranque desde la flash), el
 * flanco de subida es el mismo de siempre.
 */
export function iceprogReleaseBus(adbus: AdbusBits = getActiveAdbus()): FtdiGpio {
  return { value: adbusMask(bits(adbus).creset), direction: 0 }
}

/**
 * Máscara de direcciones al entrar en modo MPSSE (SIO_SET_BITMODE): todos los
 * pines como entrada.
 *
 * iceprog usa 0xff, que pone los ocho pines como salidas con el latch en 0:
 * baja CRESET_B y reinicia la FPGA. A iceprog no le importa porque toda
 * operación suya empieza reseteando la FPGA, pero acá Conectar no tiene que
 * borrar un diseño cargado en SRAM. Con 0x00 CRESET_B queda sostenido por el
 * pull-up de la placa, y cada operación fija después las direcciones que
 * necesita con SET_BITS_LOW.
 */
export const MPSSE_ENTRY_DIRECTION = 0x00

/**
 * SPI slave (`iceprog -S`): CS/SS low, CRESET high.
 *
 * iceprog releases CRESET to high-Z and waits on the pull-up. Azukar samples
 * slave vs master on that rising edge while SS is already low. Driving CRESET
 * high as an output makes the edge, instead of hoping the 10 kΩ is fast enough.
 *
 * ADBUS3 is unused on this board. Flash /CS and FPGA SPI_SS_B are the same
 * net (ADBUS4). Separating them needs a copper cut, not another GPIO bit.
 */
export function iceprogSramSelect(adbus: AdbusBits = getActiveAdbus()): FtdiGpio {
  const map = bits(adbus)
  const creset = adbusMask(map.creset)
  return {
    value: creset,
    direction: adbusMask(map.sck) | adbusMask(map.mosi) | adbusMask(map.cs) | creset,
  }
}

/**
 * Después de cargar la SRAM: CRESET_B sigue manejado en alto y todo lo demás
 * queda en alta impedancia (SCK, MOSI, ADBUS2 y CS).
 *
 * CRESET_B se mantiene como salida en alto a propósito: si lo soltáramos o lo
 * bajáramos, un flanco de subida haría que la FPGA borre el diseño recién
 * cargado y arranque desde la flash. El valor y la dirección de CRESET_B son
 * los mismos que en el paso anterior, así que este comando no genera flancos.
 *
 * Antes dejaba SCK y MOSI como salidas en 0, igual que iceprog. Con la carga
 * terminada los pines 70 (SCK) y 67 (MOSI) pasan a ser del diseño: si el diseño
 * los maneja en alto, el FT2232H los tiraba a masa a través de R5 y R6
 * (220 Ω), unos 10 mA por línea, mientras durara la sesión WebUSB. Es la misma
 * contienda que corrige `iceprogReleaseBus()` en el arranque desde la flash
 * (ver docs/programador/contienda-bus-spi.md). ADBUS2 (el dato del bit-bang)
 * también queda como entrada, porque su bit de dirección no se incluye.
 *
 * Cualquier operación posterior que hable por SPI vuelve a poner SCK y MOSI
 * como salidas (`iceprogSramSelect()` o `iceprogChipSelect()`).
 */
export function iceprogSramReleaseCs(adbus: AdbusBits = getActiveAdbus()): FtdiGpio {
  const creset = adbusMask(bits(adbus).creset)
  return { value: creset, direction: creset }
}

/**
 * ADBUS2 = TDO/DI del FT2232H. Lo fija el motor MPSSE, no el perfil de placa.
 *
 * En el cableado estandar (FTDI + flash + FPGA sobre el mismo bus) este pin
 * comparte net con el DO de la flash y con el SPI_SI de la FPGA — o sea, es el
 * unico pin del FTDI que puede alcanzar la entrada de datos de configuracion.
 * El motor de datos del MPSSE solo transmite por ADBUS1, asi que para usarlo
 * hay que manejarlo como GPIO y bit-banguear.
 */
export const ADBUS_DATA_IN_BIT = 2
export const PIN_DATA_IN = adbusMask(ADBUS_DATA_IN_BIT)

/**
 * Direccion para el bit-bang de configuracion slave: manejamos SCK, el dato
 * (ADBUS2), CS y CRESET. **MOSI (ADBUS1) queda como entrada** a proposito: en
 * slave el SPI_SO de la FPGA es una salida sobre ese mismo net y no hay que
 * pelearlo.
 */
export function iceprogBitbangDirection(adbus: AdbusBits = getActiveAdbus()): number {
  const map = bits(adbus)
  return (
    adbusMask(map.sck) | PIN_DATA_IN | adbusMask(map.cs) | adbusMask(map.creset)
  )
}

/** Valor de ADBUS para un bit del shift: CS abajo, CRESET arriba, dato y reloj. */
export function iceprogBitbangValue(
  dataHigh: boolean,
  sckHigh: boolean,
  adbus: AdbusBits = getActiveAdbus(),
): number {
  const map = bits(adbus)
  let value = adbusMask(map.creset)
  if (dataHigh) value |= PIN_DATA_IN
  if (sckHigh) value |= adbusMask(map.sck)
  return value
}

/** Decode ADBUS after a SETB/READB so the lab log shows CS / CRESET / CDONE. */
export function formatAdbusPins(
  pins: number,
  adbus: AdbusBits = getActiveAdbus(),
): string {
  const map = bits(adbus)
  const cs = pins & adbusMask(map.cs) ? 1 : 0
  const creset = pins & adbusMask(map.creset) ? 1 : 0
  const cdone = pins & adbusMask(map.cdone) ? 1 : 0
  return `CS=${cs} CRESET=${creset} CDONE=${cdone} raw=0x${pins.toString(16).padStart(2, '0')}`
}
