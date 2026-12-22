export type Trit = -1 | 0 | 1;

export const WORD_SIZE = 9;    // 9-Trit Kelime Uzunluğu (-9841 .. +9841)
export const ADDR_SIZE = 4;    // 4-Trit Adres Uzunluğu (-40 .. +40, toplam 81 kelime)
export const MEM_SIZE = 81;    // 3^4 = 81 kelime
export const MIN_ADDR = -40;
export const MAX_ADDR = 40;
export const MIN_WORD = -9841; // -(3^9 - 1) / 2
export const MAX_WORD = 9841;  // +(3^9 - 1) / 2

export interface TritElectricalInfo {
  trit: Trit;
  symbolPlusMinus: '-' | '0' | '+';
  symbolT01: 'T' | '0' | '1';
  voltage: '-5V' | '0V (GND)' | '+5V';
  ledColor: 'red' | 'gray' | 'green';
  ledLabel: string;
}

export function getTritInfo(t: Trit): TritElectricalInfo {
  if (t === -1) {
    return {
      trit: -1,
      symbolPlusMinus: '-',
      symbolT01: 'T',
      voltage: '-5V',
      ledColor: 'red',
      ledLabel: 'Kırmızı (-5V / -1)',
    };
  }
  if (t === 1) {
    return {
      trit: 1,
      symbolPlusMinus: '+',
      symbolT01: '1',
      voltage: '+5V',
      ledColor: 'green',
      ledLabel: 'Yeşil (+5V / +1)',
    };
  }
  return {
    trit: 0,
    symbolPlusMinus: '0',
    symbolT01: '0',
    voltage: '0V (GND)',
    ledColor: 'gray',
    ledLabel: 'Sönük (0V / 0)',
  };
}

/**
 * STI: Simple Ternary Inverter
 * -1 -> +1, 0 -> 0, +1 -> -1
 */
export function STI(a: Trit): Trit {
  if (a === -1) return 1;
  if (a === 1) return -1;
  return 0;
}

/**
 * PTI: Positive Ternary Inverter
 * -1 -> +1, 0 -> +1, +1 -> -1
 */
export function PTI(a: Trit): Trit {
  return a === 1 ? -1 : 1;
}

/**
 * NTI: Negative Ternary Inverter
 * -1 -> +1, 0 -> -1, +1 -> -1
 */
export function NTI(a: Trit): Trit {
  return a === -1 ? 1 : -1;
}

/**
 * Ternary MIN (AND) Gate
 */
export function tMIN(a: Trit, b: Trit): Trit {
  return Math.min(a, b) as Trit;
}

/**
 * Ternary MAX (OR) Gate
 */
export function tMAX(a: Trit, b: Trit): Trit {
  return Math.max(a, b) as Trit;
}

/**
 * Ternary Consensus Gate (Carry detector for Half-Adder)
 * Returns +1 if a=+1 & b=+1, -1 if a=-1 & b=-1, else 0
 */
export function tCONS(a: Trit, b: Trit): Trit {
  if (a === 1 && b === 1) return 1;
  if (a === -1 && b === -1) return -1;
  return 0;
}

/**
 * Ternary Half-Adder
 * Adds two trits a and b -> produces { sum, cout } in {-1, 0, +1}
 * Using gate logic:
 *   total = a + b = 3 * cout + sum
 */
export interface HalfAdderResult {
  sum: Trit;
  cout: Trit;
}

export function ternaryHalfAdder(a: Trit, b: Trit): HalfAdderResult {
  // Carry out is simply Consensus(a, b): +1 when both +1, -1 when both -1, else 0
  const cout = tCONS(a, b);
  // Sum in balanced ternary:
  const raw = a + b;
  let sum: Trit = 0;
  if (raw === 2) sum = -1;
  else if (raw === -2) sum = 1;
  else sum = raw as Trit;

  return { sum, cout };
}

/**
 * Ternary Full-Adder
 * Composed of two Ternary Half-Adders and a carry combiner:
 * HA1(a, b) -> (s1, c1)
 * HA2(s1, cin) -> (sum, c2)
 * cout = c1 + c2 (In balanced ternary, c1 and c2 are never simultaneously non-zero of same sign)
 */
export interface FullAdderResult {
  sum: Trit;
  cout: Trit;
  s1: Trit;
  c1: Trit;
  c2: Trit;
}

export function ternaryFullAdder(a: Trit, b: Trit, cin: Trit = 0): FullAdderResult {
  const ha1 = ternaryHalfAdder(a, b);
  const ha2 = ternaryHalfAdder(ha1.sum, cin);
  const cout = (ha1.cout + ha2.cout) as Trit;
  return {
    sum: ha2.sum,
    cout,
    s1: ha1.sum,
    c1: ha1.cout,
    c2: ha2.cout,
  };
}

/**
 * Creates a zero-initialized Trit array of length `size`.
 * Note on indexing convention:
 * trits[0] is LSB (3^0), trits[size - 1] is MSB (3^(size-1)).
 * This directly matches Mano hardware notation IR[8], IR[7..5], IR[4..0]!
 */
export function zeroTrits(size: number): Trit[] {
  return Array.from({ length: size }, () => 0 as Trit);
}

export function cloneTrits(trits: readonly Trit[]): Trit[] {
  return [...trits];
}

/**
 * Invert all trits using STI (equivalent to arithmetic negation in Balanced Ternary!)
 */
export function stiTrits(trits: readonly Trit[]): Trit[] {
  return trits.map((t) => STI(t));
}

/**
 * Element-wise Ternary MIN (AND) on two trit arrays
 */
export function minTrits(a: readonly Trit[], b: readonly Trit[]): Trit[] {
  const len = Math.min(a.length, b.length);
  const out = zeroTrits(len);
  for (let i = 0; i < len; i++) {
    out[i] = tMIN(a[i], b[i]);
  }
  return out;
}

/**
 * Element-wise Ternary MAX (OR) on two trit arrays
 */
export function maxTrits(a: readonly Trit[], b: readonly Trit[]): Trit[] {
  const len = Math.min(a.length, b.length);
  const out = zeroTrits(len);
  for (let i = 0; i < len; i++) {
    out[i] = tMAX(a[i], b[i]);
  }
  return out;
}

/**
 * Multi-trit Ripple-Carry Adder using `ternaryFullAdder` stage by stage
 */
export interface MultiTritAddResult {
  result: Trit[];
  cout: Trit;
  carries: Trit[];
}

export function addTrits(
  a: readonly Trit[],
  b: readonly Trit[],
  cin: Trit = 0
): MultiTritAddResult {
  const len = Math.max(a.length, b.length);
  const result = zeroTrits(len);
  const carries: Trit[] = [];
  let carry: Trit = cin;

  for (let i = 0; i < len; i++) {
    const ta = a[i] ?? 0;
    const tb = b[i] ?? 0;
    const fa = ternaryFullAdder(ta, tb, carry);
    result[i] = fa.sum;
    carry = fa.cout;
    carries.push(carry);
  }

  return { result, cout: carry, carries };
}

/**
 * Multi-trit Subtraction in Balanced Ternary:
 * A - B = A + STI(B)
 */
export function subTrits(a: readonly Trit[], b: readonly Trit[]): MultiTritAddResult {
  const invertedB = stiTrits(b);
  return addTrits(a, invertedB, 0);
}

/**
 * Hardware Single-Trit CD4053 Analog Multiplexer Multiplier Cell:
 * - If multiplierTrit === +1: Output = multiplicand (AC passed as-is)
 * - If multiplierTrit === -1: Output = STI(multiplicand) (AC inverted via CD4007 STI)
 * - If multiplierTrit ===  0: Output = 000000000 (0V GND)
 */
export function ternarySingleTritMuxMul(
  multiplicand: readonly Trit[],
  multiplierTrit: Trit
): Trit[] {
  if (multiplierTrit === 1) {
    return cloneTrits(multiplicand);
  }
  if (multiplierTrit === -1) {
    return stiTrits(multiplicand);
  }
  return zeroTrits(multiplicand.length);
}

/**
 * Hardware Multi-Trit Balanced Ternary Multiplier (AC * DR)
 * Generates shifted partial products using CD4053 MUX cells (`+1 -> AC`, `-1 -> STI(AC)`, `0 -> GND`)
 * and sums them via the Balanced Ternary Full-Adder tree.
 * If the product overflows `WORD_SIZE` (9 trits), `cout` carries the overflow sign trit (-1 or +1).
 */
export function mulTrits(
  a: readonly Trit[],
  b: readonly Trit[]
): MultiTritAddResult {
  const len = Math.max(a.length, b.length);
  const fullLen = len * 2;
  let acc = zeroTrits(fullLen);

  for (let i = 0; i < b.length; i++) {
    const bt = b[i] ?? 0;
    if (bt === 0) continue;
    const partial = ternarySingleTritMuxMul(a, bt);
    const shifted = zeroTrits(fullLen);
    for (let j = 0; j < partial.length && i + j < fullLen; j++) {
      shifted[i + j] = partial[j];
    }
    acc = addTrits(acc, shifted, 0).result;
  }

  const result = acc.slice(0, len);
  const upperTrits = acc.slice(len);
  const upperDec = tritsToDecimal(upperTrits);
  const cout: Trit = upperDec > 0 ? 1 : upperDec < 0 ? -1 : 0;

  return {
    result,
    cout,
    carries: upperTrits,
  };
}

/**
 * Increment a trit vector by +1
 */
export function incTrits(a: readonly Trit[]): MultiTritAddResult {
  const zero = zeroTrits(a.length);
  return addTrits(a, zero, 1);
}

/**
 * Decrement a trit vector by -1
 */
export function decTrits(a: readonly Trit[]): MultiTritAddResult {
  const zero = zeroTrits(a.length);
  return addTrits(a, zero, -1);
}

/**
 * Circular shift right (CIR) with Carry trit E:
 * AC[i] <- AC[i+1], AC[MSB] <- E, E <- AC[0]
 */
export function cirTrits(trits: readonly Trit[], e: Trit): { result: Trit[]; eOut: Trit } {
  const len = trits.length;
  const result = zeroTrits(len);
  const eOut = trits[0];
  for (let i = 0; i < len - 1; i++) {
    result[i] = trits[i + 1];
  }
  result[len - 1] = e;
  return { result, eOut };
}

/**
 * Circular shift left (CIL) with Carry trit E:
 * AC[i] <- AC[i-1], AC[0] <- E, E <- AC[MSB]
 */
export function cilTrits(trits: readonly Trit[], e: Trit): { result: Trit[]; eOut: Trit } {
  const len = trits.length;
  const result = zeroTrits(len);
  const eOut = trits[len - 1];
  for (let i = len - 1; i > 0; i--) {
    result[i] = trits[i - 1];
  }
  result[0] = e;
  return { result, eOut };
}

/**
 * Convert Trit array (LSB at index 0, MSB at index length-1) to Decimal number
 */
export function tritsToDecimal(trits: readonly Trit[]): number {
  let sum = 0;
  let power = 1;
  for (let i = 0; i < trits.length; i++) {
    sum += trits[i] * power;
    power *= 3;
  }
  return sum;
}

/**
 * Convert Decimal integer to Balanced Ternary array of given `size` (LSB at index 0)
 */
export function decimalToTrits(value: number, size: number = WORD_SIZE): Trit[] {
  const result = zeroTrits(size);
  let n = Math.trunc(value);
  const isNegative = n < 0;
  n = Math.abs(n);

  for (let i = 0; i < size && n > 0; i++) {
    let rem = n % 3;
    n = Math.floor(n / 3);
    if (rem === 2) {
      rem = -1;
      n += 1;
    }
    result[i] = (rem === 0 ? 0 : rem) as Trit;
  }

  return isNegative ? stiTrits(result) : result;
}

/**
 * Format Trit array as MSB-first string (e.g., "+ 0 - +" or "10T1")
 */
export function tritsToString(
  trits: readonly Trit[],
  mode: 'plusminus' | 'T01' = 'plusminus',
  separator: string = ' '
): string {
  const chars: string[] = [];
  for (let i = trits.length - 1; i >= 0; i--) {
    const t = trits[i];
    if (mode === 'plusminus') {
      chars.push(t === 1 ? '+' : t === -1 ? '-' : '0');
    } else {
      chars.push(t === 1 ? '1' : t === -1 ? 'T' : '0');
    }
  }
  return chars.join(separator);
}

/**
 * Parse MSB-first string of '+', '-', '0', 'T', '1' into Trit array (LSB at index 0)
 */
export function stringToTrits(str: string, size?: number): Trit[] {
  const cleaned = str
    .trim()
    .split('')
    .filter((ch) => ['+', '-', '0', 'T', 't', '1'].includes(ch));
  const msbFirst: Trit[] = cleaned.map((ch) => {
    if (ch === '+' || ch === '1') return 1;
    if (ch === '-' || ch === 'T' || ch === 't') return -1;
    return 0;
  });
  const lsbFirst = msbFirst.reverse();
  if (size === undefined) return lsbFirst;
  const out = zeroTrits(size);
  for (let i = 0; i < Math.min(size, lsbFirst.length); i++) {
    out[i] = lsbFirst[i];
  }
  return out;
}

/**
 * Resize a trit array (sign/zero-extension in Balanced Ternary IS simply padding with 0s!)
 * One of the remarkable properties of Balanced Ternary: extending with 0s preserves both
 * positive and negative numbers without a sign-extension bit!
 */
export function resizeTrits(trits: readonly Trit[], newSize: number): Trit[] {
  const out = zeroTrits(newSize);
  for (let i = 0; i < Math.min(trits.length, newSize); i++) {
    out[i] = trits[i];
  }
  return out;
}

/**
 * Cycle a single trit: -1 -> 0 -> +1 -> -1 (for interactive 3-position toggle switches)
 */
export function cycleTrit(t: Trit): Trit {
  if (t === -1) return 0;
  if (t === 0) return 1;
  return -1;
}

/**
 * Convert 4-trit address (-40..+40) to linear array index (0..80)
 */
export function addrToIndex(addrDecimal: number): number {
  const clamped = Math.max(MIN_ADDR, Math.min(MAX_ADDR, Math.trunc(addrDecimal)));
  return clamped - MIN_ADDR; // -40 -> 0, 0 -> 40, +40 -> 80
}

/**
 * Convert linear array index (0..80) to 4-trit signed decimal address (-40..+40)
 */
export function indexToAddr(index: number): number {
  return index + MIN_ADDR;
}
