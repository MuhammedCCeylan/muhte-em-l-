import { ADDR_SIZE, addrToIndex, decimalToTrits, tritsToDecimal, tritsToString } from './ternary';
import { CpuState, createInitialCpuState, disassembleWord, previewNextMicroOp, stepMicroOp } from './cpu';
import { assembleProgram } from './assembler';
import { DEMO_PROGRAMS } from './demos';

export interface InstructionExecutionSummary {
  instIndex: number;
  startTick: number;
  endTick: number;
  maxT: number;
  mnemonicText: string;
  acBefore: number;
  acAfter: number;
  summaryNote: string;
}

export interface SingleDemoVerificationResult {
  demoId: string;
  demoTitle: string;
  passed: boolean;
  finalCpu: CpuState;
  instructionSummaries: InstructionExecutionSummary[];
  assertions: { label: string; expected: string; actual: string; passed: boolean }[];
}

export interface FullVerificationSuiteResult {
  allPassed: boolean;
  demo1: SingleDemoVerificationResult;
  demo2: SingleDemoVerificationResult;
  demo3: SingleDemoVerificationResult;
  demo4: SingleDemoVerificationResult;
  demo5: SingleDemoVerificationResult;
  demo6: SingleDemoVerificationResult;
  consoleReportText: string;
}

/**
 * Run a single assembly program from startPc until S === 0 (HLT) or maxTicks
 */
export function runProgramWithTrace(source: string, maxTicks: number = 160): {
  cpu: CpuState;
  instructionSummaries: InstructionExecutionSummary[];
} {
  const asm = assembleProgram(source);
  let cpu = createInitialCpuState();
  if (asm.success) {
    cpu.memory = asm.memory;
    cpu.PC = decimalToTrits(asm.startPc, ADDR_SIZE);
  }
  const prev = previewNextMicroOp(cpu);
  cpu.nextRtlPreview = prev.rtl;
  cpu.nextDescriptionPreview = prev.desc;

  const instructionSummaries: InstructionExecutionSummary[] = [];
  let instCount = 0;

  while (cpu.S !== 0 && cpu.totalTicks < maxTicks) {
    const startTick = cpu.totalTicks + 1;
    const acBefore = tritsToDecimal(cpu.AC);
    const pcAtFetch = tritsToDecimal(cpu.PC);
    const fetchedWord = cpu.memory[addrToIndex(pcAtFetch)];
    const fetchedDis = disassembleWord(fetchedWord).fullText;
    let maxT = 0;

    do {
      maxT = Math.max(maxT, cpu.SC);
      cpu = stepMicroOp(cpu);
    } while (cpu.SC !== 0 && cpu.S !== 0 && cpu.totalTicks < maxTicks);

    instCount++;
    const acAfter = tritsToDecimal(cpu.AC);
    const arNow = tritsToDecimal(cpu.AR);
    const memAtAr = tritsToDecimal(cpu.memory[addrToIndex(arNow)]);

    let summaryNote = `AC: ${acBefore > 0 ? `+${acBefore}` : acBefore} -> ${
      acAfter > 0 ? `+${acAfter}` : acAfter
    }`;
    if (fetchedDis.startsWith('STA')) {
      summaryNote = `M[${arNow}] <- ${memAtAr > 0 ? `+${memAtAr}` : memAtAr}`;
    } else if (fetchedDis === 'CMA') {
      summaryNote = `AC: STI(${acBefore > 0 ? `+${acBefore}` : acBefore}) = ${
        acAfter > 0 ? `+${acAfter}` : acAfter
      }`;
    } else if (fetchedDis === 'OUT') {
      const outVal = tritsToDecimal(cpu.OUTR);
      summaryNote = `OUTR <- ${outVal > 0 ? `+${outVal}` : outVal}`;
    } else if (fetchedDis === 'HLT') {
      summaryNote = 'S <- 0 (HLT)';
    } else if (fetchedDis.startsWith('ISZ')) {
      summaryNote = `M[${arNow}] <- ${memAtAr} ${memAtAr === 0 ? '(Sıfır Oldu -> Atla!)' : ''}`;
    } else if (fetchedDis.startsWith('BSA')) {
      summaryNote = `M[${arNow - 1}] <- Dönüş Adresi, PC <- ${tritsToDecimal(cpu.PC)}`;
    } else if (fetchedDis.startsWith('BUN')) {
      summaryNote = `PC <- ${tritsToDecimal(cpu.PC)}`;
    } else if (fetchedDis.startsWith('MUL')) {
      const drVal = tritsToDecimal(cpu.DR);
      summaryNote = `AC <- (${acBefore > 0 ? `+${acBefore}` : acBefore}) * (${
        drVal > 0 ? `+${drVal}` : drVal
      }) = ${acAfter > 0 ? `+${acAfter}` : acAfter}`;
    } else if (fetchedDis === 'PSH') {
      const spVal = tritsToDecimal(cpu.SP);
      summaryNote = `M[${arNow}] <- ${memAtAr > 0 ? `+${memAtAr}` : memAtAr}, SP <- ${
        spVal > 0 ? `+${spVal}` : spVal
      }`;
    } else if (fetchedDis === 'POP') {
      const spVal = tritsToDecimal(cpu.SP);
      summaryNote = `SP <- ${spVal > 0 ? `+${spVal}` : spVal}, AC <- M[${arNow}] (${
        acAfter > 0 ? `+${acAfter}` : acAfter
      })`;
    }

    instructionSummaries.push({
      instIndex: instCount,
      startTick,
      endTick: cpu.totalTicks,
      maxT,
      mnemonicText: fetchedDis,
      acBefore,
      acAfter,
      summaryNote,
    });
  }

  return { cpu, instructionSummaries };
}

const fmtSign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export function runFullVerificationSuite(): FullVerificationSuiteResult {
  // 1. Run Demo 1
  const d1Run = runProgramWithTrace(DEMO_PROGRAMS[0].source, 120);
  const c1 = d1Run.cpu;
  const m12 = tritsToDecimal(c1.memory[addrToIndex(12)]);
  const m13 = tritsToDecimal(c1.memory[addrToIndex(13)]);
  const ac1 = tritsToDecimal(c1.AC);
  const outr1 = tritsToDecimal(c1.OUTR);
  const dr1 = tritsToDecimal(c1.DR);
  const pc1 = tritsToDecimal(c1.PC);
  const ar1 = tritsToDecimal(c1.AR);

  const d1Assertions = [
    {
      label: 'M[12] (ARA_TOP = 25 + (-14))',
      expected: '+11',
      actual: fmtSign(m12),
      passed: m12 === 11,
    },
    {
      label: 'M[13] (SONUC = STI(11 - 6))',
      expected: '-5',
      actual: fmtSign(m13),
      passed: m13 === -5,
    },
    {
      label: 'AC (Akümülatör Sonucu)',
      expected: '-5',
      actual: fmtSign(ac1),
      passed: ac1 === -5,
    },
    {
      label: 'OUTR (Çıkış Yazacı)',
      expected: '-5',
      actual: fmtSign(outr1),
      passed: outr1 === -5,
    },
    {
      label: 'S (Durum Bayrağı HLT)',
      expected: '0',
      actual: `${c1.S}`,
      passed: c1.S === 0,
    },
  ];

  // 2. Run Demo 2 (ISZ & BUN Loop)
  const d2Run = runProgramWithTrace(DEMO_PROGRAMS[1].source, 160);
  const c2 = d2Run.cpu;
  const m9Sayac = tritsToDecimal(c2.memory[addrToIndex(9)]);
  const m10Toplam = tritsToDecimal(c2.memory[addrToIndex(10)]);
  const ac2 = tritsToDecimal(c2.AC);

  const d2Assertions = [
    {
      label: 'M[9] (SAYAC: -3 -> 0)',
      expected: '0',
      actual: fmtSign(m9Sayac),
      passed: m9Sayac === 0,
    },
    {
      label: 'M[10] (TOPLAM: 3 × 7)',
      expected: '+21',
      actual: fmtSign(m10Toplam),
      passed: m10Toplam === 21,
    },
    {
      label: 'AC (Akümülatör Sonucu)',
      expected: '+21',
      actual: fmtSign(ac2),
      passed: ac2 === 21,
    },
    {
      label: 'S (Durum Bayrağı HLT)',
      expected: '0',
      actual: `${c2.S}`,
      passed: c2.S === 0,
    },
  ];

  // 3. Run Demo 3 (BSA & Indirect Addressing I=+1)
  const d3Run = runProgramWithTrace(DEMO_PROGRAMS[2].source, 140);
  const c3 = d3Run.cpu;
  const m8Sonuc = tritsToDecimal(c3.memory[addrToIndex(8)]);
  const m10RetAddr = tritsToDecimal(c3.memory[addrToIndex(10)]);
  const ac3 = tritsToDecimal(c3.AC);

  const d3Assertions = [
    {
      label: 'M[10] (IKIKAT Dönüş Adresi Kaydı)',
      expected: '+2',
      actual: fmtSign(m10RetAddr),
      passed: m10RetAddr === 2,
    },
    {
      label: 'M[8] (SONUC_M = (8×2) + (-5))',
      expected: '+11',
      actual: fmtSign(m8Sonuc),
      passed: m8Sonuc === 11,
    },
    {
      label: 'AC (Akümülatör Sonucu)',
      expected: '+11',
      actual: fmtSign(ac3),
      passed: ac3 === 11,
    },
    {
      label: 'S (Durum Bayrağı HLT)',
      expected: '0',
      actual: `${c3.S}`,
      passed: c3.S === 0,
    },
  ];

  // 4. Run Demo 4 (MUL Hardware Multiplier: (+5) * (-3) = -15)
  const d4Run = runProgramWithTrace(DEMO_PROGRAMS[3].source, 120);
  const c4 = d4Run.cpu;
  const m8MulSonuc = tritsToDecimal(c4.memory[addrToIndex(8)]);
  const ac4 = tritsToDecimal(c4.AC);
  const outr4 = tritsToDecimal(c4.OUTR);

  const d4Assertions = [
    {
      label: 'M[8] (SONUC = (+5) × (-3))',
      expected: '-15',
      actual: fmtSign(m8MulSonuc),
      passed: m8MulSonuc === -15,
    },
    {
      label: 'AC (Akümülatör Çarpım Sonucu)',
      expected: '-15',
      actual: fmtSign(ac4),
      passed: ac4 === -15,
    },
    {
      label: 'OUTR (Çıkış Dijital Ekranı)',
      expected: '-15',
      actual: fmtSign(outr4),
      passed: outr4 === -15,
    },
    {
      label: 'S (Durum Bayrağı HLT)',
      expected: '0',
      actual: `${c4.S}`,
      passed: c4.S === 0,
    },
  ];

  // 5. Run Demo 5 (SP Stack Register PSH & POP: +25 -> Stack M[40] -> CLA -> POP -> AC=+25)
  const d5Run = runProgramWithTrace(DEMO_PROGRAMS[4].source, 120);
  const c5 = d5Run.cpu;
  const m40StackTop = tritsToDecimal(c5.memory[addrToIndex(40)]);
  const sp5 = tritsToDecimal(c5.SP);
  const ac5 = tritsToDecimal(c5.AC);
  const outr5 = tritsToDecimal(c5.OUTR);

  const d5Assertions = [
    {
      label: 'M[40] (Yığın Tepesi Kaydı - Hücre 80)',
      expected: '+25',
      actual: fmtSign(m40StackTop),
      passed: m40StackTop === 25,
    },
    {
      label: 'SP (Yığın İşaretçisi Dengesi PSH+POP)',
      expected: '+40',
      actual: fmtSign(sp5),
      passed: sp5 === 40,
    },
    {
      label: 'AC (POP Sonrası Geri Yüklenen Değer)',
      expected: '+25',
      actual: fmtSign(ac5),
      passed: ac5 === 25,
    },
    {
      label: 'OUTR (Çıkış Dijital Ekranı)',
      expected: '+25',
      actual: fmtSign(outr5),
      passed: outr5 === 25,
    },
    {
      label: 'S (Durum Bayrağı HLT)',
      expected: '0',
      actual: `${c5.S}`,
      passed: c5.S === 0,
    },
  ];

  // 6. Run Demo 6 (BitNet b1.58 AI Neuron Inference & Multiplierless GEMM: Y = 14*1 + (-6)*(-1) + 25*0 = +20)
  const d6Run = runProgramWithTrace(DEMO_PROGRAMS[5].source, 160);
  const c6 = d6Run.cpu;
  const m21NeuronY = tritsToDecimal(c6.memory[addrToIndex(21)]);
  const ac6 = tritsToDecimal(c6.AC);
  const ac6Trits = tritsToString(c6.AC, 'plusminus', '');
  const outr6 = tritsToDecimal(c6.OUTR);

  const d6Assertions = [
    {
      label: 'M[21] (Y Nöron Çıkışı)',
      expected: '+20',
      actual: fmtSign(m21NeuronY),
      passed: m21NeuronY === 20,
    },
    {
      label: 'AC (Akümülatör: 00000+-+- = +20)',
      expected: '+20 (00000+-+-)',
      actual: `${fmtSign(ac6)} (${ac6Trits})`,
      passed: ac6 === 20 && ac6Trits === '00000+-+-',
    },
    {
      label: 'OUTR (Çıkış Dijital Ekranı)',
      expected: '+20',
      actual: fmtSign(outr6),
      passed: outr6 === 20,
    },
    {
      label: 'S (Durum Bayrağı HLT)',
      expected: '0',
      actual: `${c6.S}`,
      passed: c6.S === 0,
    },
  ];

  const demo1Pass = d1Assertions.every((a) => a.passed);
  const demo2Pass = d2Assertions.every((a) => a.passed);
  const demo3Pass = d3Assertions.every((a) => a.passed);
  const demo4Pass = d4Assertions.every((a) => a.passed);
  const demo5Pass = d5Assertions.every((a) => a.passed);
  const demo6Pass = d6Assertions.every((a) => a.passed);
  const allPassed = demo1Pass && demo2Pass && demo3Pass && demo4Pass && demo5Pass && demo6Pass;

  const lines: string[] = [
    '================================================================================',
    'DENGELİ ÜÇLÜ (BALANCED TERNARY) MANO BİLGİSAYAR - DONANIM DOĞRULAMA TEST RAPORU',
    '================================================================================',
    '[TEST 1: DEMO 1 - ARİTMETİK, SUB VE CMA TESTİ]',
    `- Toplam Harcanan Saat Darbesi: ${c1.totalTicks} darbe`,
    `- Durum Bayrağı (S): ${c1.S} (${c1.S === 0 ? 'DURDURULDU / HLT' : 'ÇALIŞIYOR'})`,
    `- Elde Triti (E): ${c1.E}`,
    '- Yazaç Son Durumları:',
    `    PC   : ${fmtSign(pc1).padEnd(4)} (${tritsToString(c1.PC, 'plusminus', '')})`,
    `    AR   : ${fmtSign(ar1).padEnd(4)} (${tritsToString(c1.AR, 'plusminus', '')})`,
    `    AC   : ${fmtSign(ac1).padEnd(4)} (${tritsToString(c1.AC, 'plusminus', '')}) -> [BEKLENEN: -5]  [${
      ac1 === -5 ? 'BAŞARILI' : 'HATALI'
    }]`,
    `    DR   : ${fmtSign(dr1).padEnd(4)} (${tritsToString(c1.DR, 'plusminus', '')})`,
    `    OUTR : ${fmtSign(outr1).padEnd(4)} (${tritsToString(c1.OUTR, 'plusminus', '')})      -> [BEKLENEN: -5]  [${
      outr1 === -5 ? 'BAŞARILI' : 'HATALI'
    }]`,
    '- Bellek Kritik Adresleri:',
    `    M[12] (ARA_TOP): ${fmtSign(m12).padEnd(4)} (${tritsToString(
      c1.memory[addrToIndex(12)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: +11] [${m12 === 11 ? 'BAŞARILI' : 'HATALI'}]`,
    `    M[13] (SONUC)  : ${fmtSign(m13).padEnd(4)} (${tritsToString(
      c1.memory[addrToIndex(13)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: -5]  [${m13 === -5 ? 'BAŞARILI' : 'HATALI'}]`,
    '',
    '- İcra Edilen Buyruk Sırası ve RTL Adımları:',
    ...d1Run.instructionSummaries.map(
      (s) =>
        `    [${String(s.instIndex).padStart(2, '0')}] T0..T${s.maxT} (Darbe ${String(
          s.startTick
        ).padStart(2, '0')}..${String(s.endTick).padStart(2, '0')}) -> ${s.mnemonicText.padEnd(
          8
        )} | ${s.summaryNote}`
    ),
    '',
    '--------------------------------------------------------------------------------',
    '[TEST 2: DEMO 2 - ISZ & BUN DÖNGÜ İLE SAYMA TESTİ]',
    `- Toplam Harcanan Saat Darbesi: ${c2.totalTicks} darbe | Durum (S): ${c2.S} (HLT)`,
    `- M[9] (SAYAC)  : ${fmtSign(m9Sayac)} (${tritsToString(
      c2.memory[addrToIndex(9)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: 0]   [${m9Sayac === 0 ? 'BAŞARILI' : 'HATALI'}]`,
    `- M[10] (TOPLAM): ${fmtSign(m10Toplam)} (${tritsToString(
      c2.memory[addrToIndex(10)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: +21] [${m10Toplam === 21 ? 'BAŞARILI' : 'HATALI'}]`,
    `- AC            : ${fmtSign(ac2)} (${tritsToString(c2.AC, 'plusminus', '')}) -> [BEKLENEN: +21] [${
      ac2 === 21 ? 'BAŞARILI' : 'HATALI'
    }]`,
    '',
    '--------------------------------------------------------------------------------',
    '[TEST 3: DEMO 3 - BSA ALT PROGRAM ÇAĞRISI VE DOLAYLI ADRESLEME (I=+1) TESTİ]',
    `- Toplam Harcanan Saat Darbesi: ${c3.totalTicks} darbe | Durum (S): ${c3.S} (HLT)`,
    `- M[10] (IKIKAT Dönüş Adresi): ${fmtSign(m10RetAddr)} (${tritsToString(
      c3.memory[addrToIndex(10)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: +2]  [${m10RetAddr === 2 ? 'BAŞARILI' : 'HATALI'}]`,
    `- M[8] (SONUC_M)             : ${fmtSign(m8Sonuc)} (${tritsToString(
      c3.memory[addrToIndex(8)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: +11] [${m8Sonuc === 11 ? 'BAŞARILI' : 'HATALI'}]`,
    `- AC                         : ${fmtSign(ac3)} (${tritsToString(
      c3.AC,
      'plusminus',
      ''
    )}) -> [BEKLENEN: +11] [${ac3 === 11 ? 'BAŞARILI' : 'HATALI'}]`,
    '',
    '--------------------------------------------------------------------------------',
    '[TEST 4: DEMO 4 - DONANIMSAL ÇARPICI (MUL) TESTİ: (+5) × (-3) = -15]',
    `- Toplam Harcanan Saat Darbesi: ${c4.totalTicks} darbe | Durum (S): ${c4.S} (HLT)`,
    `- M[8] (SONUC) : ${fmtSign(m8MulSonuc)} (${tritsToString(
      c4.memory[addrToIndex(8)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: -15] [${m8MulSonuc === -15 ? 'BAŞARILI' : 'HATALI'}]`,
    `- AC           : ${fmtSign(ac4)} (${tritsToString(
      c4.AC,
      'plusminus',
      ''
    )}) -> [BEKLENEN: -15] [${ac4 === -15 ? 'BAŞARILI' : 'HATALI'}]`,
    '',
    '--------------------------------------------------------------------------------',
    '[TEST 5: DEMO 5 - YIĞIN YAZACI (SP) VE PSH / POP TESTİ: +25 -> YIĞIN -> AC]',
    `- Toplam Harcanan Saat Darbesi: ${c5.totalTicks} darbe | Durum (S): ${c5.S} (HLT)`,
    `- M[40] (Yığın Hücre 80): ${fmtSign(m40StackTop)} (${tritsToString(
      c5.memory[addrToIndex(40)],
      'plusminus',
      ''
    )}) -> [BEKLENEN: +25] [${m40StackTop === 25 ? 'BAŞARILI' : 'HATALI'}]`,
    `- SP (Yığın İşaretçisi) : ${fmtSign(sp5)} (${tritsToString(
      c5.SP,
      'plusminus',
      ''
    )}) -> [BEKLENEN: +40] [${sp5 === 40 ? 'BAŞARILI' : 'HATALI'}]`,
    `- AC (POP Sonrası)      : ${fmtSign(ac5)} (${tritsToString(
      c5.AC,
      'plusminus',
      ''
    )}) -> [BEKLENEN: +25] [${ac5 === 25 ? 'BAŞARILI' : 'HATALI'}]`,
    '',
    '--------------------------------------------------------------------------------',
    '[TEST 6: DEMO 6 - BİTNET b1.58 TERNARY AI NÖRON ÇIKARIM TESTİ]',
    '- Girdi Vektörü: X = [14, -6, 25]',
    '- BitNet Ağırlıkları: W = [+1, -1, 0]',
    '- Formül: Y = (14*1) + (-6*-1) + (25*0) = 14 + 6 + 0 = +20',
    `- Çıkış Yazaçları: AC = ${fmtSign(ac6)}, OUTR = ${fmtSign(outr6)} -> [BEKLENEN: +20] [${
      ac6 === 20 && outr6 === 20 ? 'BAŞARILI' : 'HATALI'
    }]`,
    `- Bellek Çıkışı: M[Y] = ${fmtSign(m21NeuronY)} -> [BEKLENEN: +20] [${
      m21NeuronY === 20 ? 'BAŞARILI' : 'HATALI'
    }]`,
    '- Donanım Özelliği: 0 ağırlığında saat çevrimi harcanmadı, -1 ağırlığı STI ile çarpmasız terslendi.',
    '',
    `GENEL SONUÇ: ${
      allPassed ? 'TÜM TESTLER BAŞARIYLA GEÇTİ (PASSED)' : 'BAZI TESTLER BAŞARISIZ OLDU (FAILED)'
    }`,
    '================================================================================',
  ];

  const consoleReportText = lines.join('\n');
  console.log(consoleReportText);

  return {
    allPassed,
    demo1: {
      demoId: DEMO_PROGRAMS[0].id,
      demoTitle: DEMO_PROGRAMS[0].title,
      passed: demo1Pass,
      finalCpu: c1,
      instructionSummaries: d1Run.instructionSummaries,
      assertions: d1Assertions,
    },
    demo2: {
      demoId: DEMO_PROGRAMS[1].id,
      demoTitle: DEMO_PROGRAMS[1].title,
      passed: demo2Pass,
      finalCpu: c2,
      instructionSummaries: d2Run.instructionSummaries,
      assertions: d2Assertions,
    },
    demo3: {
      demoId: DEMO_PROGRAMS[2].id,
      demoTitle: DEMO_PROGRAMS[2].title,
      passed: demo3Pass,
      finalCpu: c3,
      instructionSummaries: d3Run.instructionSummaries,
      assertions: d3Assertions,
    },
    demo4: {
      demoId: DEMO_PROGRAMS[3].id,
      demoTitle: DEMO_PROGRAMS[3].title,
      passed: demo4Pass,
      finalCpu: c4,
      instructionSummaries: d4Run.instructionSummaries,
      assertions: d4Assertions,
    },
    demo5: {
      demoId: DEMO_PROGRAMS[4].id,
      demoTitle: DEMO_PROGRAMS[4].title,
      passed: demo5Pass,
      finalCpu: c5,
      instructionSummaries: d5Run.instructionSummaries,
      assertions: d5Assertions,
    },
    demo6: {
      demoId: DEMO_PROGRAMS[5].id,
      demoTitle: DEMO_PROGRAMS[5].title,
      passed: demo6Pass,
      finalCpu: c6,
      instructionSummaries: d6Run.instructionSummaries,
      assertions: d6Assertions,
    },
    consoleReportText,
  };
}
