import {
  ADDR_SIZE,
  MAX_ADDR,
  MIN_ADDR,
  NTI,
  PTI,
  STI,
  Trit,
  WORD_SIZE,
  addTrits,
  addrToIndex,
  decimalToTrits,
  mulTrits,
  stiTrits,
  subTrits,
  tMAX,
  tMIN,
  ternaryFullAdder,
  ternaryHalfAdder,
  ternarySingleTritMuxMul,
  tritsToDecimal,
} from './ternary';
import { assembleProgram } from './assembler';
import { createInitialCpuState, stepInstruction } from './cpu';
import { DEMO_PROGRAMS } from './demos';
import { runFullVerificationSuite } from './verification';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`TEST FAILED: ${message}`);
  }
}

console.log('=== DENGELİ ÜÇLÜ (BALANCED TERNARY) ÇEKİRDEK & CPU DOĞRULAMA TESTLERİ ===');

// 1. STI, PTI, NTI Gate Tests
assert(STI(-1) === 1 && STI(0) === 0 && STI(1) === -1, 'STI kapısı doğrulaması');
assert(PTI(-1) === 1 && PTI(0) === 1 && PTI(1) === -1, 'PTI kapısı doğrulaması');
assert(NTI(-1) === 1 && NTI(0) === -1 && NTI(1) === -1, 'NTI kapısı doğrulaması');
assert(tMIN(-1, 1) === -1 && tMIN(0, 1) === 0 && tMAX(-1, 0) === 0, 'MIN/MAX kapı doğrulaması');
console.log('[OK] 1. Temel Üçlü Mantık Kapıları (STI, PTI, NTI, MIN, MAX) doğrulandı.');

// 2. Exhaustive 1-Trit Half-Adder (9 cases) & Full-Adder (27 cases) Verification
const TRIT_VALS: Trit[] = [-1, 0, 1];
for (const a of TRIT_VALS) {
  for (const b of TRIT_VALS) {
    const ha = ternaryHalfAdder(a, b);
    assert(
      ha.cout * 3 + ha.sum === a + b,
      `Half-Adder hatası: ${a} + ${b} -> sum=${ha.sum}, cout=${ha.cout}`
    );
    for (const cin of TRIT_VALS) {
      const fa = ternaryFullAdder(a, b, cin);
      assert(
        fa.cout * 3 + fa.sum === a + b + cin,
        `Full-Adder hatası: ${a} + ${b} + ${cin} -> sum=${fa.sum}, cout=${fa.cout}`
      );
    }
  }
}
console.log('[OK] 2. Ternary Half-Adder (9/9) ve Full-Adder (27/27 kombinasyon) eksiksiz doğrulandı.');

// 3. Decimal <-> Balanced Ternary & CMA/STI Negation Verification
for (let n = -500; n <= 500; n++) {
  const trits = decimalToTrits(n, WORD_SIZE);
  const back = tritsToDecimal(trits);
  assert(back === n, `Dönüşüm hatası: ${n} != ${back}`);

  // STI(trits) must equal -n!
  const inverted = stiTrits(trits);
  const invDec = tritsToDecimal(inverted);
  assert(invDec === -n, `CMA/STI simetrik negatifleme hatası: STI(${n}) -> ${invDec}`);
}
for (let addr = MIN_ADDR; addr <= MAX_ADDR; addr++) {
  const aTrits = decimalToTrits(addr, ADDR_SIZE);
  assert(tritsToDecimal(aTrits) === addr, `4-Trit adres dönüşüm hatası: ${addr}`);
}
console.log('[OK] 3. 9-Trit Kelime, 4-Trit Adres (-40..+40) ve CMA/STI Negatifleme (-500..+500) doğrulandı.');

// 4. Multi-Trit Addition & Subtraction Verification
const testPairs: [number, number][] = [
  [25, -14],
  [-120, -345],
  [9840, 1],
  [-9840, -1],
  [1234, -1234],
  [42, 19],
];
for (const [x, y] of testPairs) {
  const tx = decimalToTrits(x, WORD_SIZE);
  const ty = decimalToTrits(y, WORD_SIZE);
  const sumRes = addTrits(tx, ty, 0);
  assert(
    tritsToDecimal(sumRes.result) === x + y,
    `9-Trit Toplama hatası: ${x} + ${y} != ${tritsToDecimal(sumRes.result)}`
  );
  const subRes = subTrits(tx, ty);
  assert(
    tritsToDecimal(subRes.result) === x - y,
    `9-Trit Çıkarma hatası: ${x} - ${y} != ${tritsToDecimal(subRes.result)}`
  );
}
console.log('[OK] 4. 9-Trit Dengeli Üçlü ALU Toplama (ADD) ve Çıkarma (SUB = ADD + STI) doğrulandı.');

// 4b. Hardware Balanced Ternary Multiplier (CD4053 MUX + Adder Array) Verification
for (const a of TRIT_VALS) {
  const vec: Trit[] = [a];
  assert(ternarySingleTritMuxMul(vec, 1)[0] === a, 'CD4053 MUX +1 durumu AC olmalı');
  assert(ternarySingleTritMuxMul(vec, -1)[0] === STI(a), 'CD4053 MUX -1 durumu STI(AC) olmalı');
  assert(ternarySingleTritMuxMul(vec, 0)[0] === 0, 'CD4053 MUX 0 durumu 0V GND olmalı');
}
const mulTestPairs: [number, number][] = [
  [5, -3],
  [-7, -9],
  [12, 11],
  [-25, 4],
  [0, -99],
];
for (const [mx, my] of mulTestPairs) {
  const tmx = decimalToTrits(mx, WORD_SIZE);
  const tmy = decimalToTrits(my, WORD_SIZE);
  const mulRes = mulTrits(tmx, tmy);
  assert(
    tritsToDecimal(mulRes.result) === mx * my,
    `9-Trit MUL hatası: ${mx} * ${my} != ${tritsToDecimal(mulRes.result)}`
  );
}
console.log('[OK] 4b. 9-Trit CD4053 MUX Donanımsal Dengeli Üçlü Çarpıcı (MUL) doğrulandı.');

// 5. End-to-End Demo Program Execution Tests (Fetch-Decode-Execute RTL Verification)
function runProgramToHalt(source: string) {
  const asm = assembleProgram(source);
  assert(asm.success, `Assembler hatası: ${asm.errors.join(', ')}`);
  let cpu = createInitialCpuState();
  cpu.memory = asm.memory;
  cpu.PC = decimalToTrits(asm.startPc, ADDR_SIZE);

  let steps = 0;
  while (cpu.S !== 0 && steps < 200) {
    cpu = stepInstruction(cpu);
    steps++;
  }
  assert(cpu.S === 0, 'Program HLT durumuna ulaşmadı!');
  return cpu;
}

// Demo 1: (+25) + (-14) = +11, - (+6) = +5, CMA -> -5
const cpuDemo1 = runProgramToHalt(DEMO_PROGRAMS[0].source);
assert(tritsToDecimal(cpuDemo1.AC) === -5, `Demo 1 AC sonucu -5 olmalı, bulunan: ${tritsToDecimal(cpuDemo1.AC)}`);
assert(tritsToDecimal(cpuDemo1.OUTR) === -5, `Demo 1 OUTR sonucu -5 olmalı`);
console.log('[OK] 5a. Demo 1 (Pozitif/Negatif Toplama, Çıkarma ve CMA) uçtan uca RTL simülasyonu doğrulandı (AC = -5).');

// Demo 2: ISZ & BUN Loop: 3 * 7 = +21
const cpuDemo2 = runProgramToHalt(DEMO_PROGRAMS[1].source);
assert(tritsToDecimal(cpuDemo2.AC) === 21, `Demo 2 AC sonucu +21 olmalı, bulunan: ${tritsToDecimal(cpuDemo2.AC)}`);
console.log('[OK] 5b. Demo 2 (ISZ & BUN Döngü Testi) uçtan uca RTL simülasyonu doğrulandı (AC = +21).');

// Demo 3: BSA Subroutine & Indirect Addressing (I=+1): (8 * 2) + (-5) = +11
const cpuDemo3 = runProgramToHalt(DEMO_PROGRAMS[2].source);
assert(tritsToDecimal(cpuDemo3.AC) === 11, `Demo 3 AC sonucu +11 olmalı, bulunan: ${tritsToDecimal(cpuDemo3.AC)}`);
console.log('[OK] 5c. Demo 3 (BSA Alt Program ve Dolaylı Adresleme I=+1) uçtan uca RTL simülasyonu doğrulandı (AC = +11).');

// Demo 4: Hardware Multiplier (MUL): (+5) * (-3) = -15
const cpuDemo4 = runProgramToHalt(DEMO_PROGRAMS[3].source);
assert(tritsToDecimal(cpuDemo4.AC) === -15, `Demo 4 AC sonucu -15 olmalı, bulunan: ${tritsToDecimal(cpuDemo4.AC)}`);
assert(
  tritsToDecimal(cpuDemo4.memory[addrToIndex(8)]) === -15,
  `Demo 4 M[8] (SONUC) -15 olmalı, bulunan: ${tritsToDecimal(cpuDemo4.memory[addrToIndex(8)])}`
);
console.log('[OK] 5d. Demo 4 (Donanımsal Çarpıcı MUL: (+5) * (-3) = -15) uçtan uca RTL simülasyonu doğrulandı (AC = -15, M[8] = -15).');

// Demo 5: Stack Register (SP) & PSH / POP: LDA +25 -> PSH -> CLA -> POP -> AC = +25, M[40] = +25
const cpuDemo5 = runProgramToHalt(DEMO_PROGRAMS[4].source);
assert(tritsToDecimal(cpuDemo5.AC) === 25, `Demo 5 AC sonucu +25 olmalı, bulunan: ${tritsToDecimal(cpuDemo5.AC)}`);
assert(
  tritsToDecimal(cpuDemo5.memory[addrToIndex(40)]) === 25,
  `Demo 5 M[40] (Hücre 80) sonucu +25 olmalı, bulunan: ${tritsToDecimal(cpuDemo5.memory[addrToIndex(40)])}`
);
assert(tritsToDecimal(cpuDemo5.SP) === 40, `Demo 5 SP dengesi +40 olmalı, bulunan: ${tritsToDecimal(cpuDemo5.SP)}`);
console.log('[OK] 5e. Demo 5 (Yığın Yazacı SP ve PSH/POP: +25 -> M[40] -> CLA -> POP -> AC = +25) uçtan uca RTL simülasyonu doğrulandı.');

// Demo 6: BitNet b1.58 Ternary AI Neuron Inference: Y = (14 * +1) + (-6 * -1) + (25 * 0) = +20
const cpuDemo6 = runProgramToHalt(DEMO_PROGRAMS[5].source);
assert(tritsToDecimal(cpuDemo6.AC) === 20, `Demo 6 AC sonucu +20 olmalı, bulunan: ${tritsToDecimal(cpuDemo6.AC)}`);
assert(tritsToDecimal(cpuDemo6.OUTR) === 20, `Demo 6 OUTR sonucu +20 olmalı, bulunan: ${tritsToDecimal(cpuDemo6.OUTR)}`);
assert(
  tritsToDecimal(cpuDemo6.memory[addrToIndex(21)]) === 20,
  `Demo 6 M[21] (Y Nöron Çıkışı) +20 olmalı, bulunan: ${tritsToDecimal(cpuDemo6.memory[addrToIndex(21)])}`
);
console.log('[OK] 5f. Demo 6 (BitNet b1.58 YZ Nöron Çıkarımı: Y = 14*1 + (-6*-1) + 25*0 = +20) uçtan uca RTL simülasyonu doğrulandı.\n');

const fullSuite = runFullVerificationSuite();
assert(fullSuite.allPassed, 'Otonom doğrulama paketi başarısız oldu!');
assert(fullSuite.demo1.finalCpu.traceLog.length === fullSuite.demo1.finalCpu.totalTicks, 'traceLog uzunluğu totalTicks ile eşleşmeli!');

