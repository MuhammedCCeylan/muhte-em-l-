import {
  ADDR_SIZE,
  MEM_SIZE,
  STI,
  Trit,
  WORD_SIZE,
  addTrits,
  addrToIndex,
  cilTrits,
  cirTrits,
  cloneTrits,
  decTrits,
  decimalToTrits,
  incTrits,
  minTrits,
  mulTrits,
  resizeTrits,
  stiTrits,
  subTrits,
  tritsToDecimal,
  tritsToString,
  zeroTrits,
} from './ternary';

export type BusSource = 'NONE' | 'AR' | 'PC' | 'DR' | 'AC' | 'IR' | 'TR' | 'MEM' | 'SP';
export type BusTarget = 'AR' | 'PC' | 'DR' | 'AC' | 'IR' | 'TR' | 'OUTR' | 'MEM' | 'SP';

export type AluOperation = 'NONE' | 'ADD' | 'SUB' | 'MUL' | 'AND' | 'CMA' | 'INC' | 'CIR' | 'CIL' | 'PASS_DR' | 'INP';

export interface RegisterControlLines {
  LD: boolean;
  INR: boolean;
  CLR: boolean;
  DEC?: boolean;
}

export interface ControlSignals {
  AR: RegisterControlLines;
  PC: RegisterControlLines;
  DR: RegisterControlLines;
  AC: RegisterControlLines;
  IR: { LD: boolean };
  TR: RegisterControlLines;
  SP: { LD: boolean; INR: boolean; DEC: boolean; CLR: boolean };
  OUTR: { LD: boolean };
  SC: { INR: boolean; CLR: boolean };
  MEM: { READ: boolean; WRITE: boolean };
  busSelect: [Trit, Trit, Trit]; // S2, S1, S0
  busSource: BusSource;
  busTargets: BusTarget[];
  busValue: Trit[];
  aluOp: AluOperation;
}

export interface TraceLogEntry {
  stepIndex: number;
  tState: string;          // "T0", "T1", ..., "T6"
  pc: number;
  ar: number;
  irDecoded: string;       // "ADD 10", "LDA 9", "CMA" vb.
  busValue: number;
  busSource: string;       // "PC", "AR", "DR", "MEM", vb.
  busTarget: string;
  ac: number;
  dr: number;
  e: number;
  microOpStr: string;      // "D1·T5: AC <- AC + DR, E <- Cout, SC <- 0"
}

export interface MicroOpLogEntry {
  cycleNumber: number;
  timeStep: number; // T0..T6
  pcAddress: number;
  arAddress: number;
  acDecimal: number;
  acTrits: string;
  drDecimal: number;
  drTrits: string;
  irText: string;
  eTrit: Trit;
  busValueDecimal: number;
  busValueTrits: string;
  rtlExpression: string;
  description: string;
  busSource: BusSource;
  busTargets: BusTarget[];
}

export interface CpuState {
  // 81-word Memory (index 0 -> address -40, index 40 -> address 0, index 80 -> address +40)
  memory: Trit[][];
  // Registers
  AR: Trit[];   // 4 trits
  PC: Trit[];   // 4 trits
  DR: Trit[];   // 9 trits
  AC: Trit[];   // 9 trits
  IR: Trit[];   // 9 trits
  TR: Trit[];   // 9 trits
  SP: Trit[];   // 4 trits Stack Pointer (Initial: [+ + + +] = +40 / Physical cell 80)
  INPR: Trit[]; // 4 trits
  OUTR: Trit[]; // 4 trits
  SC: number;   // Sequence counter: 0..6 (T0..T6)

  // Flip-Flops / Trit-Flops
  I: Trit;      // Indirect Addressing Trit (-1, 0, +1; +1 = Indirect, 0 = Direct)
  S: Trit;      // Start/Stop Flag (1 = Run, 0 = Halted)
  E: Trit;      // ALU Carry/Extended Trit (-1, 0, +1)
  R: Trit;      // Interrupt Flip-Flop (0 or 1)
  IEN: Trit;    // Interrupt Enable (0 or 1)
  FGI: Trit;    // Input Flag (0 or 1)
  FGO: Trit;    // Output Flag (0 or 1)

  // Decoded state for inspection
  decodedMnemonic: string;
  decodedDecoderLine: string; // D0..D8
  lastRtl: string;
  lastDescription: string;
  nextRtlPreview: string;
  nextDescriptionPreview: string;
  signals: ControlSignals;
  totalTicks: number;
  history: MicroOpLogEntry[];
  traceLog: TraceLogEntry[];
}

export const MEMORY_OPCODES: Record<string, number> = {
  AND: 0, // 0 0 0 (D0)
  ADD: 1, // 0 0 + (D1)
  SUB: 2, // 0 + - (D2)
  LDA: 3, // 0 + 0 (D3)
  STA: 4, // 0 + + (D4)
  BUN: 5, // + - - (D5)
  BSA: 6, // + - 0 (D6)
  ISZ: 7, // + - + (D7)
  MUL: 8, // + 0 - (D8 - Donanımsal Dengeli Üçlü Çarpma)
};

export const REG_IO_OPCODE = 13; // + + + (D13 / Register & Stack & IO)

export const REGISTER_SUB_OPCODES: Record<string, number> = {
  CLA: 1,  // AC <- 0
  CLE: 2,  // E <- 0
  CMA: 3,  // AC <- STI(AC)
  CME: 4,  // E <- STI(E)
  CIR: 5,  // Circular shift right AC & E
  CIL: 6,  // Circular shift left AC & E
  INC: 7,  // AC <- AC + 1
  SPA: 8,  // Skip if AC > 0
  SNA: 9,  // Skip if AC < 0
  SZA: 10, // Skip if AC == 0
  SZE: 11, // Skip if E == 0
  HLT: 12, // S <- 0 (Halt)
  PSH: 13, // Stack Push: T3: AR <- SP, M[AR] <- AC | T4: SP <- SP - 1, SC <- 0
  POP: 14, // Stack Pop:  T3: SP <- SP + 1 | T4: AR <- SP, DR <- M[AR] | T5: AC <- DR, SC <- 0
};

export const IO_SUB_OPCODES: Record<string, number> = {
  INP: 1, // AC[3..0] <- INPR, FGI <- 0
  OUT: 2, // OUTR <- AC[3..0], FGO <- 0
  SKI: 3, // if (FGI == 1) PC <- PC + 1
  SKO: 4, // if (FGO == 1) PC <- PC + 1
  ION: 5, // IEN <- 1
  IOF: 6, // IEN <- 0
};

const BUS_SELECT_MAP: Record<BusSource, [Trit, Trit, Trit]> = {
  NONE: [0, 0, 0], // 0
  AR:   [0, 0, 1], // 1
  PC:   [0, 1, -1], // 2
  DR:   [0, 1, 0], // 3
  AC:   [0, 1, 1], // 4
  IR:   [1, -1, -1], // 5
  TR:   [1, -1, 0], // 6
  MEM:  [1, -1, 1], // 7
  SP:   [1, 0, -1], // 8 (Stack Pointer)
};

export function createEmptySignals(): ControlSignals {
  return {
    AR: { LD: false, INR: false, CLR: false },
    PC: { LD: false, INR: false, CLR: false },
    DR: { LD: false, INR: false, CLR: false },
    AC: { LD: false, INR: false, CLR: false },
    IR: { LD: false },
    TR: { LD: false, INR: false, CLR: false },
    SP: { LD: false, INR: false, DEC: false, CLR: false },
    OUTR: { LD: false },
    SC: { INR: false, CLR: false },
    MEM: { READ: false, WRITE: false },
    busSelect: [0, 0, 0],
    busSource: 'NONE',
    busTargets: [],
    busValue: zeroTrits(WORD_SIZE),
    aluOp: 'NONE',
  };
}

/**
 * Disassemble a 9-trit word into a human-readable Balanced Ternary Mano instruction
 */
export function disassembleWord(word: readonly Trit[]): {
  mnemonic: string;
  decoderLine: string;
  isIndirect: boolean;
  operandText: string;
  fullText: string;
} {
  const iTrit = word[8];
  const oprTrits = word.slice(5, 8);
  const oprDec = tritsToDecimal(oprTrits);
  const addrTrits = word.slice(0, 4);
  const addrDec = tritsToDecimal(addrTrits);
  const subOpDec = tritsToDecimal(word.slice(0, 5));

  // Check if all zero
  if (tritsToDecimal(word) === 0) {
    return {
      mnemonic: 'NOP / 0',
      decoderLine: 'D0',
      isIndirect: false,
      operandText: '0',
      fullText: 'AND 0',
    };
  }

  if (oprDec === REG_IO_OPCODE) {
    if (iTrit === 0) {
      const entry = Object.entries(REGISTER_SUB_OPCODES).find(([, code]) => code === subOpDec);
      const mnem = entry ? entry[0] : `REG?(${subOpDec})`;
      return {
        mnemonic: mnem,
        decoderLine: 'D8 (r)',
        isIndirect: false,
        operandText: '',
        fullText: mnem,
      };
    } else if (iTrit === 1) {
      const entry = Object.entries(IO_SUB_OPCODES).find(([, code]) => code === subOpDec);
      const mnem = entry ? entry[0] : `IO?(${subOpDec})`;
      return {
        mnemonic: mnem,
        decoderLine: 'D8 (p)',
        isIndirect: true,
        operandText: '',
        fullText: mnem,
      };
    }
  }

  const memEntry = Object.entries(MEMORY_OPCODES).find(([, code]) => code === oprDec);
  if (memEntry) {
    const mnem = memEntry[0];
    const indSuffix = iTrit === 1 ? ' I' : '';
    const signAddr = addrDec >= 0 ? `${addrDec}` : `${addrDec}`;
    return {
      mnemonic: mnem,
      decoderLine: `D${oprDec}`,
      isIndirect: iTrit === 1,
      operandText: `${signAddr}${indSuffix}`,
      fullText: `${mnem} ${signAddr}${indSuffix}`,
    };
  }

  return {
    mnemonic: 'DATA',
    decoderLine: `D?(${oprDec})`,
    isIndirect: iTrit === 1,
    operandText: `${tritsToDecimal(word)}`,
    fullText: `DEC ${tritsToDecimal(word)}`,
  };
}

/**
 * Compute preview of the next RTL operation based on current CPU state
 */
export function previewNextMicroOp(state: CpuState): { rtl: string; desc: string } {
  if (state.S === 0) {
    return {
      rtl: 'HLT (S = 0): Sistem Durduruldu',
      desc: 'Devam etmek için S bayrağını aktif edin veya Sıfırla (Reset) butonuna basın.',
    };
  }

  const T = state.SC;

  if (state.R === 1) {
    if (T === 0) return { rtl: 'R·T0: AR ← 0, TR ← PC', desc: 'Kesme döngüsü: PC değerini TR yazacına yedekle, AR ← 0' };
    if (T === 1) return { rtl: 'R·T1: M[AR] ← TR, PC ← 0', desc: 'Dönüş adresini M[0] adresine kaydet ve PC ← 0 yap' };
    return { rtl: 'R·T2: PC ← PC + 1, IEN ← 0, R ← 0, SC ← 0', desc: 'Kesme vektörü PC ← 1 adresine dallan ve kesmeyi kapat' };
  }

  if (T === 0) {
    return {
      rtl: "R'·T0: AR ← PC",
      desc: 'Fetch (Getirme): Program Sayacı (PC) ortak veri yolu (S=0+-) üzerinden Adres Yazacına (AR) aktarılır.',
    };
  }

  if (T === 1) {
    return {
      rtl: "R'·T1: IR ← M[AR], PC ← PC + 1",
      desc: 'Fetch (Getirme): Bellekteki M[AR] buyruğu Ortak Veri Yolu ile Buyruk Yazacına (IR) okunur, PC 1 arttırılır.',
    };
  }

  if (T === 2) {
    return {
      rtl: "R'·T2: D0..D8 ← Decode IR[7..5], AR ← IR[3..0], I ← IR[8]",
      desc: 'Decode (Çözme): IR içindeki işlem kodu çözülür, adres kısmı AR yazacına ve dolaylı adres triti I flip-flopuna yüklenir.',
    };
  }

  // For T >= 3, inspect IR
  const dis = disassembleWord(state.IR);
  const oprDec = tritsToDecimal(state.IR.slice(5, 8));
  const subOpDec = tritsToDecimal(state.IR.slice(0, 5));

  if (T === 3) {
    if (oprDec === REG_IO_OPCODE) {
      if (state.I === 0) {
        // Register reference
        switch (subOpDec) {
          case REGISTER_SUB_OPCODES.CLA:
            return { rtl: 'r·B1 (CLA): AC ← 0, SC ← 0', desc: 'Yazaç Buyruğu: Akümülatörü (AC) sıfırla (0V / GND).' };
          case REGISTER_SUB_OPCODES.CLE:
            return { rtl: 'r·B2 (CLE): E ← 0, SC ← 0', desc: 'Yazaç Buyruğu: Elde tritini (E) sıfırla.' };
          case REGISTER_SUB_OPCODES.CMA:
            return { rtl: 'r·B3 (CMA): AC ← STI(AC), SC ← 0', desc: 'Yazaç Buyruğu: AC tritlerini STI kapısıyla tersle (-1↔+1 simetrik negatifleme!).' };
          case REGISTER_SUB_OPCODES.CME:
            return { rtl: 'r·B4 (CME): E ← STI(E), SC ← 0', desc: 'Yazaç Buyruğu: Elde tritini (E) STI ile tersle (-1↔+1).' };
          case REGISTER_SUB_OPCODES.CIR:
            return { rtl: 'r·B5 (CIR): AC ← shr(AC), AC[8] ← E, E ← AC[0], SC ← 0', desc: 'Yazaç Buyruğu: AC ve E tritini dairesel sağa kaydır.' };
          case REGISTER_SUB_OPCODES.CIL:
            return { rtl: 'r·B6 (CIL): AC ← shl(AC), AC[0] ← E, E ← AC[8], SC ← 0', desc: 'Yazaç Buyruğu: AC ve E tritini dairesel sola kaydır.' };
          case REGISTER_SUB_OPCODES.INC:
            return { rtl: 'r·B7 (INC): AC ← AC + 1, E ← Cout, SC ← 0', desc: 'Yazaç Buyruğu: Akümülatörü (AC) 1 arttır.' };
          case REGISTER_SUB_OPCODES.SPA:
            return { rtl: 'r·B8 (SPA): if (AC > 0) then PC ← PC + 1, SC ← 0', desc: 'Yazaç Buyruğu: AC pozitifse (> 0) bir sonraki buyruğu atla.' };
          case REGISTER_SUB_OPCODES.SNA:
            return { rtl: 'r·B9 (SNA): if (AC < 0) then PC ← PC + 1, SC ← 0', desc: 'Yazaç Buyruğu: AC negatifse (< 0) bir sonraki buyruğu atla.' };
          case REGISTER_SUB_OPCODES.SZA:
            return { rtl: 'r·B10 (SZA): if (AC == 0) then PC ← PC + 1, SC ← 0', desc: 'Yazaç Buyruğu: AC sıfırsa (== 0) bir sonraki buyruğu atla.' };
          case REGISTER_SUB_OPCODES.SZE:
            return { rtl: 'r·B11 (SZE): if (E == 0) then PC ← PC + 1, SC ← 0', desc: 'Yazaç Buyruğu: E elde triti sıfırsa (== 0) bir sonraki buyruğu atla.' };
          case REGISTER_SUB_OPCODES.HLT:
            return { rtl: 'r·B12 (HLT): S ← 0, SC ← 0', desc: 'Yazaç Buyruğu: Başlat/Durdur bayrağını sıfırla (S ← 0), bilgisayarı durdur.' };
          case REGISTER_SUB_OPCODES.PSH:
            return { rtl: 'r·B13 (PSH)·T3: AR ← SP, M[AR] ← AC', desc: 'Yığın Buyruğu (PUSH): SP yığın adresini AR yazacına yükle ve AC içeriğini M[SP] yığınına kaydet.' };
          case REGISTER_SUB_OPCODES.POP:
            return { rtl: 'r·B14 (POP)·T3: SP ← SP + 1', desc: 'Yığın Buyruğu (POP): SP yığın işaretçisini 1 arttırarak en üstteki yığın elemanına hizala.' };
          default:
            return { rtl: 'r·T3: NOP, SC ← 0', desc: 'Tanımsız yazaç buyruğu.' };
        }
      } else {
        // I/O instruction
        switch (subOpDec) {
          case IO_SUB_OPCODES.INP:
            return { rtl: 'p·B1 (INP): AC[3..0] ← INPR, FGI ← 0, SC ← 0', desc: 'G/Ç Buyruğu: INPR giriş yazacını AC alt tritlerine aktar.' };
          case IO_SUB_OPCODES.OUT:
            return { rtl: 'p·B2 (OUT): OUTR ← AC[3..0], FGO ← 0, SC ← 0', desc: 'G/Ç Buyruğu: AC alt 4 tritini OUTR çıkış yazacına aktar.' };
          case IO_SUB_OPCODES.SKI:
            return { rtl: 'p·B3 (SKI): if (FGI == 1) then PC ← PC + 1, SC ← 0', desc: 'G/Ç Buyruğu: Giriş bayrağı FGI=1 ise sonraki buyruğu atla.' };
          case IO_SUB_OPCODES.SKO:
            return { rtl: 'p·B4 (SKO): if (FGO == 1) then PC ← PC + 1, SC ← 0', desc: 'G/Ç Buyruğu: Çıkış bayrağı FGO=1 ise sonraki buyruğu atla.' };
          case IO_SUB_OPCODES.ION:
            return { rtl: 'p·B5 (ION): IEN ← 1, SC ← 0', desc: 'G/Ç Buyruğu: Kesme iznini (IEN) aktif et.' };
          case IO_SUB_OPCODES.IOF:
            return { rtl: 'p·B6 (IOF): IEN ← 0, SC ← 0', desc: 'G/Ç Buyruğu: Kesme iznini (IEN) kapat.' };
          default:
            return { rtl: 'p·T3: NOP, SC ← 0', desc: 'Tanımsız G/Ç buyruğu.' };
        }
      }
    } else {
      // Memory reference instruction at T3
      if (state.I === 1) {
        return {
          rtl: "D8'·I·T3: AR ← M[AR]",
          desc: 'Indirect (Dolaylı Adresleme): I = +1 olduğu için etkin adres bellekten (M[AR]) okunarak AR yazacına yüklenir.',
        };
      } else {
        return {
          rtl: "D8'·I'·T3: Bekle (Doğrudan Adresleme - Etkin Adres AR'de hazır)",
          desc: 'Direct (Doğrudan Adresleme): I = 0 olduğu için AR zaten etkin adresi tutuyor; T4 adımına geçilir.',
        };
      }
    }
  }

  if (T === 4) {
    if (oprDec === REG_IO_OPCODE && state.I === 0) {
      if (subOpDec === REGISTER_SUB_OPCODES.PSH) {
        return { rtl: 'r·B13 (PSH)·T4: SP ← SP - 1, SC ← 0', desc: 'Yığın Buyruğu (PUSH): SP yığın işaretçisini 1 azalt ve buyruğu tamamla.' };
      }
      if (subOpDec === REGISTER_SUB_OPCODES.POP) {
        return { rtl: 'r·B14 (POP)·T4: AR ← SP, DR ← M[AR]', desc: 'Yığın Buyruğu (POP): Güncel SP adresindeki yığın verisini (M[SP]) DR yazacına oku.' };
      }
    }
    switch (oprDec) {
      case MEMORY_OPCODES.AND:
        return { rtl: 'D0·T4: DR ← M[AR]', desc: 'AND (Ternary MIN): Bellekten M[AR] işlenenini Veri Yazacına (DR) oku.' };
      case MEMORY_OPCODES.ADD:
        return { rtl: 'D1·T4: DR ← M[AR]', desc: 'ADD: Bellekten toplanacak M[AR] verisini Veri Yazacına (DR) oku.' };
      case MEMORY_OPCODES.SUB:
        return { rtl: 'D2·T4: DR ← M[AR]', desc: 'SUB: Bellekten çıkarılacak M[AR] verisini Veri Yazacına (DR) oku.' };
      case MEMORY_OPCODES.LDA:
        return { rtl: 'D3·T4: DR ← M[AR]', desc: 'LDA: Bellekteki M[AR] kelimesini Veri Yazacına (DR) oku.' };
      case MEMORY_OPCODES.STA:
        return { rtl: 'D4·T4: M[AR] ← AC, SC ← 0', desc: 'STA: Akümülatör (AC) içeriğini Ortak Veri Yolu üzerinden M[AR] belleğine yaz.' };
      case MEMORY_OPCODES.BUN:
        return { rtl: 'D5·T4: PC ← AR, SC ← 0', desc: 'BUN (Şartsız Dallanma): AR içindeki etkin adresi PC yazacına yükle.' };
      case MEMORY_OPCODES.BSA:
        return { rtl: 'D6·T4: M[AR] ← PC, AR ← AR + 1', desc: 'BSA (Alt Programa Dallan): Dönüş adresini (PC) M[AR] belleğine kaydet ve AR değerini 1 arttır.' };
      case MEMORY_OPCODES.ISZ:
        return { rtl: 'D7·T4: DR ← M[AR]', desc: 'ISZ: Bellekteki M[AR] sayaç değerini Veri Yazacına (DR) oku.' };
      case MEMORY_OPCODES.MUL:
        return { rtl: 'D8·T4: DR ← M[AR]', desc: 'MUL (Donanımsal Çarpma): Çarpan M[AR] kelimesini Veri Yazacına (DR) oku.' };
      default:
        return { rtl: `${dis.decoderLine}·T4: NOP, SC ← 0`, desc: 'İşlem yok.' };
    }
  }

  if (T === 5) {
    if (oprDec === REG_IO_OPCODE && state.I === 0 && subOpDec === REGISTER_SUB_OPCODES.POP) {
      return { rtl: 'r·B14 (POP)·T5: AC ← DR, SC ← 0', desc: 'Yığın Buyruğu (POP): DR yazacına okunan yığın verisini Akümülatöre (AC) aktar.' };
    }
    switch (oprDec) {
      case MEMORY_OPCODES.AND:
        return { rtl: 'D0·T5: AC ← AC ∧ DR (MIN), SC ← 0', desc: 'AND: AC ve DR tritlerine Ternary MIN kapısı uygula, sonucu AC yazacına yaz.' };
      case MEMORY_OPCODES.ADD:
        return { rtl: 'D1·T5: AC ← AC + DR, E ← Cout, SC ← 0', desc: 'ADD: 9-Trit Dengeli Üçlü Tam Toplayıcı ile AC + DR hesapla, eldesini E tritine yaz.' };
      case MEMORY_OPCODES.SUB:
        return { rtl: 'D2·T5: AC ← AC + STI(DR), E ← Cout, SC ← 0', desc: 'SUB: DR tritlerini STI kapısıyla tersleyip AC ile topla (AC - DR), eldesini E tritine yaz.' };
      case MEMORY_OPCODES.LDA:
        return { rtl: 'D3·T5: AC ← DR, SC ← 0', desc: 'LDA: DR yazacındaki veriyi ALU üzerinden Akümülatöre (AC) aktar.' };
      case MEMORY_OPCODES.BSA:
        return { rtl: 'D6·T5: PC ← AR, SC ← 0', desc: 'BSA: Alt programın ilk buyruk adresini (AR) PC yazacına aktar.' };
      case MEMORY_OPCODES.ISZ:
        return { rtl: 'D7·T5: DR ← DR + 1', desc: 'ISZ: Veri Yazacındaki (DR) değeri 1 arttır.' };
      case MEMORY_OPCODES.MUL:
        return { rtl: 'D8·T5: AC ← AC * DR, E ← Cout, SC ← 0', desc: 'MUL: CD4053 kısmi çarpım çoklayıcısı (+1→AC, -1→STI(AC), 0→0V) ile AC * DR hesapla.' };
      default:
        return { rtl: `${dis.decoderLine}·T5: SC ← 0`, desc: 'Komut tamamlandı.' };
    }
  }

  if (T === 6) {
    if (oprDec === MEMORY_OPCODES.ISZ) {
      return {
        rtl: 'D7·T6: M[AR] ← DR, if (DR == 0) then PC ← PC + 1, SC ← 0',
        desc: 'ISZ: Arttırılan DR değerini M[AR] belleğine geri yaz; eğer DR == 0 olduysa PC değerini 1 arttır (Atla).',
      };
    }
  }

  return { rtl: 'SC ← 0', desc: 'Sıra sayacını sıfırla.' };
}

export function createInitialCpuState(): CpuState {
  const memory = Array.from({ length: MEM_SIZE }, () => zeroTrits(WORD_SIZE));
  const state: CpuState = {
    memory,
    AR: zeroTrits(ADDR_SIZE),
    PC: zeroTrits(ADDR_SIZE),
    DR: zeroTrits(WORD_SIZE),
    AC: zeroTrits(WORD_SIZE),
    IR: zeroTrits(WORD_SIZE),
    TR: zeroTrits(WORD_SIZE),
    SP: [1, 1, 1, 1], // [+ + + +] = +40 (Physical memory index 80, top of stack)
    INPR: zeroTrits(ADDR_SIZE),
    OUTR: zeroTrits(ADDR_SIZE),
    SC: 0,
    I: 0,
    S: 1,
    E: 0,
    R: 0,
    IEN: 0,
    FGI: 0,
    FGO: 1,
    decodedMnemonic: 'AND',
    decodedDecoderLine: 'D0',
    lastRtl: 'Sistem Hazır (SC = T0, PC = 0)',
    lastDescription: 'Saat darbesi (Step Micro-op) veya Otomatik Çalıştır ile simülasyonu başlatın.',
    nextRtlPreview: "R'·T0: AR ← PC",
    nextDescriptionPreview: 'Fetch (Getirme): Program Sayacı (PC) ortak veri yolu üzerinden Adres Yazacına (AR) aktarılır.',
    signals: createEmptySignals(),
    totalTicks: 0,
    history: [],
    traceLog: [],
  };
  return state;
}

/**
 * Execute a single Clock Tick (Micro-operation T_i) and return the new immutable CpuState
 */
export function stepMicroOp(prevState: CpuState): CpuState {
  // Deep copy mutable arrays
  const state: CpuState = {
    ...prevState,
    memory: prevState.memory.map((w) => cloneTrits(w)),
    AR: cloneTrits(prevState.AR),
    PC: cloneTrits(prevState.PC),
    DR: cloneTrits(prevState.DR),
    AC: cloneTrits(prevState.AC),
    IR: cloneTrits(prevState.IR),
    TR: cloneTrits(prevState.TR),
    SP: cloneTrits(prevState.SP),
    INPR: cloneTrits(prevState.INPR),
    OUTR: cloneTrits(prevState.OUTR),
    signals: createEmptySignals(),
    history: [...prevState.history],
    traceLog: [...prevState.traceLog],
  };

  if (state.S === 0) {
    const preview = previewNextMicroOp(state);
    state.nextRtlPreview = preview.rtl;
    state.nextDescriptionPreview = preview.desc;
    return state;
  }

  const sig = state.signals;
  const T = state.SC;
  const pcBefore = tritsToDecimal(state.PC);

  const setBus = (source: BusSource, value: Trit[], targets: BusTarget[]) => {
    sig.busSource = source;
    sig.busSelect = BUS_SELECT_MAP[source];
    sig.busValue = resizeTrits(value, WORD_SIZE);
    sig.busTargets = targets;
  };

  const readMemAtAR = (): Trit[] => {
    const addr = tritsToDecimal(state.AR);
    const idx = addrToIndex(addr);
    return cloneTrits(state.memory[idx]);
  };

  const writeMemAtAR = (word: readonly Trit[]) => {
    const addr = tritsToDecimal(state.AR);
    const idx = addrToIndex(addr);
    state.memory[idx] = resizeTrits(word, WORD_SIZE);
  };

  let rtl = '';
  let desc = '';
  let resetSC = false;

  // Check if in Interrupt Cycle (R == 1)
  if (state.R === 1) {
    if (T === 0) {
      rtl = 'R·T0: AR ← 0, TR ← PC';
      desc = 'Kesme Döngüsü: AR sıfırlandı, PC içeriği ortak veri yolu üzerinden TR yazacına aktarıldı.';
      setBus('PC', state.PC, ['TR']);
      sig.AR.CLR = true;
      sig.TR.LD = true;
      state.AR = zeroTrits(ADDR_SIZE);
      state.TR = resizeTrits(state.PC, WORD_SIZE);
    } else if (T === 1) {
      rtl = 'R·T1: M[AR] ← TR, PC ← 0';
      desc = 'Kesme Döngüsü: TR içindeki dönüş adresi M[0] belleğine yazıldı, PC sıfırlandı.';
      setBus('TR', state.TR, ['MEM']);
      sig.MEM.WRITE = true;
      sig.PC.CLR = true;
      writeMemAtAR(state.TR);
      state.PC = zeroTrits(ADDR_SIZE);
    } else {
      rtl = 'R·T2: PC ← PC + 1, IEN ← 0, R ← 0, SC ← 0';
      desc = 'Kesme Döngüsü: PC 1 arttırıldı (Kesme rutini adresi +1), IEN ve R sıfırlandı.';
      sig.PC.INR = true;
      state.PC = incTrits(state.PC).result;
      state.IEN = 0;
      state.R = 0;
      resetSC = true;
    }
  } else {
    // Normal Instruction Cycle (R == 0)
    if (T === 0) {
      rtl = "R'·T0: AR ← PC";
      desc = 'Fetch (Getirme): PC içeriği Ortak Veri Yolu (S=0+-) üzerinden AR yazacına yüklendi.';
      setBus('PC', state.PC, ['AR']);
      sig.AR.LD = true;
      state.AR = cloneTrits(state.PC);
    } else if (T === 1) {
      const memWord = readMemAtAR();
      rtl = "R'·T1: IR ← M[AR], PC ← PC + 1";
      desc = `Fetch (Getirme): M[${tritsToDecimal(state.AR)}] adresindeki buyruk (${disassembleWord(memWord).fullText}) IR yazacına okundu ve PC 1 arttırıldı.`;
      setBus('MEM', memWord, ['IR']);
      sig.MEM.READ = true;
      sig.IR.LD = true;
      sig.PC.INR = true;
      state.IR = memWord;
      state.PC = incTrits(state.PC).result;

      const dis = disassembleWord(state.IR);
      state.decodedMnemonic = dis.mnemonic;
      state.decodedDecoderLine = dis.decoderLine;
    } else if (T === 2) {
      rtl = "R'·T2: D0..D8 ← Decode IR[7..5], AR ← IR[3..0], I ← IR[8]";
      const dis = disassembleWord(state.IR);
      state.decodedMnemonic = dis.mnemonic;
      state.decodedDecoderLine = dis.decoderLine;
      setBus('IR', state.IR, ['AR']);
      sig.AR.LD = true;
      state.AR = state.IR.slice(0, ADDR_SIZE);
      state.I = state.IR[8];
      desc = `Decode (Çözme): Buyruk "${dis.fullText}" (${dis.decoderLine}) olarak çözüldü; AR ← ${tritsToDecimal(state.AR)}, I ← ${state.I}.`;
    } else if (T === 3) {
      const oprDec = tritsToDecimal(state.IR.slice(5, 8));
      const subOpDec = tritsToDecimal(state.IR.slice(0, 5));

      if (oprDec === REG_IO_OPCODE) {
        resetSC = true;
        if (state.I === 0) {
          // Register-Reference Instruction (r = D8 * I' * T3)
          switch (subOpDec) {
            case REGISTER_SUB_OPCODES.CLA:
              rtl = 'r·B1 (CLA): AC ← 0, SC ← 0';
              desc = 'CLA: Akümülatör (AC) tamamen sıfırlandı (000000000).';
              sig.AC.CLR = true;
              state.AC = zeroTrits(WORD_SIZE);
              break;
            case REGISTER_SUB_OPCODES.CLE:
              rtl = 'r·B2 (CLE): E ← 0, SC ← 0';
              desc = 'CLE: Elde triti (E) sıfırlandı.';
              state.E = 0;
              break;
            case REGISTER_SUB_OPCODES.CMA:
              rtl = 'r·B3 (CMA): AC ← STI(AC), SC ← 0';
              desc = `CMA: AC tritleri STI kapısıyla terslendi (${tritsToDecimal(state.AC)} → ${-tritsToDecimal(state.AC)}).`;
              sig.aluOp = 'CMA';
              sig.AC.LD = true;
              state.AC = stiTrits(state.AC);
              break;
            case REGISTER_SUB_OPCODES.CME:
              rtl = 'r·B4 (CME): E ← STI(E), SC ← 0';
              desc = `CME: Elde triti STI ile terslendi (${state.E} → ${STI(state.E)}).`;
              state.E = STI(state.E);
              break;
            case REGISTER_SUB_OPCODES.CIR: {
              rtl = 'r·B5 (CIR): AC ← shr(AC), AC[8] ← E, E ← AC[0], SC ← 0';
              desc = 'CIR: AC ve E sağa dairesel kaydırıldı.';
              sig.aluOp = 'CIR';
              sig.AC.LD = true;
              const shifted = cirTrits(state.AC, state.E);
              state.AC = shifted.result;
              state.E = shifted.eOut;
              break;
            }
            case REGISTER_SUB_OPCODES.CIL: {
              rtl = 'r·B6 (CIL): AC ← shl(AC), AC[0] ← E, E ← AC[8], SC ← 0';
              desc = 'CIL: AC ve E sola dairesel kaydırıldı.';
              sig.aluOp = 'CIL';
              sig.AC.LD = true;
              const shifted = cilTrits(state.AC, state.E);
              state.AC = shifted.result;
              state.E = shifted.eOut;
              break;
            }
            case REGISTER_SUB_OPCODES.INC: {
              rtl = 'r·B7 (INC): AC ← AC + 1, E ← Cout, SC ← 0';
              sig.aluOp = 'INC';
              sig.AC.INR = true;
              const incRes = incTrits(state.AC);
              state.AC = incRes.result;
              state.E = incRes.cout;
              desc = `INC: Akümülatör 1 arttırıldı (Yeni AC = ${tritsToDecimal(state.AC)}, E = ${state.E}).`;
              break;
            }
            case REGISTER_SUB_OPCODES.SPA: {
              const acVal = tritsToDecimal(state.AC);
              rtl = 'r·B8 (SPA): if (AC > 0) then PC ← PC + 1, SC ← 0';
              if (acVal > 0) {
                sig.PC.INR = true;
                state.PC = incTrits(state.PC).result;
                desc = `SPA: AC (${acVal}) > 0 olduğu için PC 1 arttırıldı (Buyruk atlandı).`;
              } else {
                desc = `SPA: AC (${acVal}) > 0 olmadığı için atlama yapılmadı.`;
              }
              break;
            }
            case REGISTER_SUB_OPCODES.SNA: {
              const acVal = tritsToDecimal(state.AC);
              rtl = 'r·B9 (SNA): if (AC < 0) then PC ← PC + 1, SC ← 0';
              if (acVal < 0) {
                sig.PC.INR = true;
                state.PC = incTrits(state.PC).result;
                desc = `SNA: AC (${acVal}) < 0 olduğu için PC 1 arttırıldı (Buyruk atlandı).`;
              } else {
                desc = `SNA: AC (${acVal}) < 0 olmadığı için atlama yapılmadı.`;
              }
              break;
            }
            case REGISTER_SUB_OPCODES.SZA: {
              const acVal = tritsToDecimal(state.AC);
              rtl = 'r·B10 (SZA): if (AC == 0) then PC ← PC + 1, SC ← 0';
              if (acVal === 0) {
                sig.PC.INR = true;
                state.PC = incTrits(state.PC).result;
                desc = 'SZA: AC == 0 olduğu için PC 1 arttırıldı (Buyruk atlandı).';
              } else {
                desc = `SZA: AC (${acVal}) != 0 olduğu için atlama yapılmadı.`;
              }
              break;
            }
            case REGISTER_SUB_OPCODES.SZE: {
              rtl = 'r·B11 (SZE): if (E == 0) then PC ← PC + 1, SC ← 0';
              if (state.E === 0) {
                sig.PC.INR = true;
                state.PC = incTrits(state.PC).result;
                desc = 'SZE: E == 0 olduğu için PC 1 arttırıldı (Buyruk atlandı).';
              } else {
                desc = `SZE: E (${state.E}) != 0 olduğu için atlama yapılmadı.`;
              }
              break;
            }
            case REGISTER_SUB_OPCODES.HLT:
              rtl = 'r·B12 (HLT): S ← 0, SC ← 0';
              desc = 'HLT: Bilgisayar durduruldu (S ← 0).';
              state.S = 0;
              break;
            case REGISTER_SUB_OPCODES.PSH:
              resetSC = false; // Continues to T4 (SP <- SP - 1)
              state.AR = cloneTrits(state.SP);
              sig.AR.LD = true;
              setBus('AC', state.AC, ['MEM']);
              sig.MEM.WRITE = true;
              writeMemAtAR(state.AC);
              rtl = 'r·B13 (PSH)·T3: AR ← SP, M[AR] ← AC';
              desc = `PSH (T3): Yığın işaretçisi SP (${tritsToDecimal(state.SP)}) AR yazacına aktarıldı ve AC (${tritsToDecimal(state.AC)}) değeri M[${tritsToDecimal(state.AR)}] yığınına yazıldı.`;
              break;
            case REGISTER_SUB_OPCODES.POP:
              resetSC = false; // Continues to T4 (AR <- SP, DR <- M[AR]) and T5 (AC <- DR)
              sig.SP.INR = true;
              state.SP = incTrits(state.SP).result;
              rtl = 'r·B14 (POP)·T3: SP ← SP + 1';
              desc = `POP (T3): Yığın işaretçisi SP 1 arttırıldı (Yeni SP = ${tritsToDecimal(state.SP)}).`;
              break;
            default:
              rtl = 'r·T3: NOP, SC ← 0';
              desc = 'Tanımsız yazaç buyruğu.';
          }
        } else {
          // I/O Instruction (p = D8 * I * T3)
          switch (subOpDec) {
            case IO_SUB_OPCODES.INP:
              rtl = 'p·B1 (INP): AC[3..0] ← INPR, FGI ← 0, SC ← 0';
              desc = `INP: INPR (${tritsToDecimal(state.INPR)}) değeri AC alt 4 tritine yüklendi, FGI ← 0.`;
              sig.aluOp = 'INP';
              sig.AC.LD = true;
              for (let i = 0; i < ADDR_SIZE; i++) {
                state.AC[i] = state.INPR[i];
              }
              state.FGI = 0;
              break;
            case IO_SUB_OPCODES.OUT:
              rtl = 'p·B2 (OUT): OUTR ← AC[3..0], FGO ← 0, SC ← 0';
              setBus('AC', state.AC, ['OUTR']);
              sig.OUTR.LD = true;
              state.OUTR = state.AC.slice(0, ADDR_SIZE);
              state.FGO = 0;
              desc = `OUT: AC alt 4 triti (${tritsToDecimal(state.OUTR)}) OUTR çıkış yazacına aktarıldı, FGO ← 0.`;
              break;
            case IO_SUB_OPCODES.SKI:
              rtl = 'p·B3 (SKI): if (FGI == 1) then PC ← PC + 1, SC ← 0';
              if (state.FGI === 1) {
                sig.PC.INR = true;
                state.PC = incTrits(state.PC).result;
                desc = 'SKI: FGI == 1 olduğu için PC 1 arttırıldı.';
              } else {
                desc = 'SKI: FGI == 0, atlama yapılmadı.';
              }
              break;
            case IO_SUB_OPCODES.SKO:
              rtl = 'p·B4 (SKO): if (FGO == 1) then PC ← PC + 1, SC ← 0';
              if (state.FGO === 1) {
                sig.PC.INR = true;
                state.PC = incTrits(state.PC).result;
                desc = 'SKO: FGO == 1 olduğu için PC 1 arttırıldı.';
              } else {
                desc = 'SKO: FGO == 0, atlama yapılmadı.';
              }
              break;
            case IO_SUB_OPCODES.ION:
              rtl = 'p·B5 (ION): IEN ← 1, SC ← 0';
              desc = 'ION: Kesme izni aktif edildi (IEN ← 1).';
              state.IEN = 1;
              break;
            case IO_SUB_OPCODES.IOF:
              rtl = 'p·B6 (IOF): IEN ← 0, SC ← 0';
              desc = 'IOF: Kesme izni kapatıldı (IEN ← 0).';
              state.IEN = 0;
              break;
            default:
              rtl = 'p·T3: NOP, SC ← 0';
              desc = 'Tanımsız G/Ç buyruğu.';
          }
        }
      } else {
        // Memory-Reference Instruction at T3: Direct vs Indirect
        if (state.I === 1) {
          const ptrWord = readMemAtAR();
          const newAddr = ptrWord.slice(0, ADDR_SIZE);
          rtl = "D8'·I·T3: AR ← M[AR]";
          desc = `Indirect (Dolaylı Adresleme): M[${tritsToDecimal(state.AR)}] içinden etkin adres (${tritsToDecimal(newAddr)}) okunarak AR yazacına yüklendi.`;
          setBus('MEM', ptrWord, ['AR']);
          sig.MEM.READ = true;
          sig.AR.LD = true;
          state.AR = newAddr;
        } else {
          rtl = "D8'·I'·T3: Doğrudan Adresleme (NO-OP)";
          desc = `Direct (Doğrudan Adresleme): I = 0 olduğundan etkin adres AR = ${tritsToDecimal(state.AR)} olarak korundu.`;
        }
      }
    } else if (T === 4) {
      const oprDec = tritsToDecimal(state.IR.slice(5, 8));
      const subOpDec = tritsToDecimal(state.IR.slice(0, 5));
      if (oprDec === REG_IO_OPCODE && state.I === 0) {
        if (subOpDec === REGISTER_SUB_OPCODES.PSH) {
          sig.SP.DEC = true;
          state.SP = decTrits(state.SP).result;
          rtl = 'r·B13 (PSH)·T4: SP ← SP - 1, SC ← 0';
          desc = `PSH (T4): Yığın işaretçisi SP 1 azaltıldı (Yeni SP = ${tritsToDecimal(state.SP)}) ve buyruk tamamlandı.`;
          resetSC = true;
        } else if (subOpDec === REGISTER_SUB_OPCODES.POP) {
          state.AR = cloneTrits(state.SP);
          sig.AR.LD = true;
          const memWord = readMemAtAR();
          setBus('MEM', memWord, ['DR']);
          sig.MEM.READ = true;
          sig.DR.LD = true;
          state.DR = memWord;
          rtl = 'r·B14 (POP)·T4: AR ← SP, DR ← M[AR]';
          desc = `POP (T4): AR ← SP (${tritsToDecimal(state.AR)}) yapıldı ve yığındaki M[${tritsToDecimal(state.AR)}] verisi (${tritsToDecimal(memWord)}) DR yazacına okundu.`;
          resetSC = false;
        } else {
          resetSC = true;
        }
      } else {
        switch (oprDec) {
          case MEMORY_OPCODES.AND:
          case MEMORY_OPCODES.ADD:
          case MEMORY_OPCODES.SUB:
          case MEMORY_OPCODES.LDA:
          case MEMORY_OPCODES.ISZ:
          case MEMORY_OPCODES.MUL: {
            const memWord = readMemAtAR();
            rtl = `D${oprDec}·T4: DR ← M[AR]`;
            desc = `Bellek Okuma: M[${tritsToDecimal(state.AR)}] adresindeki veri (${tritsToDecimal(memWord)} / ${tritsToString(memWord, 'plusminus', '')}) Ortak Veri Yolu ile DR yazacına yüklendi.`;
            setBus('MEM', memWord, ['DR']);
            sig.MEM.READ = true;
            sig.DR.LD = true;
            state.DR = memWord;
            break;
          }
          case MEMORY_OPCODES.STA: {
            rtl = 'D4·T4: M[AR] ← AC, SC ← 0';
            desc = `STA (Belleğe Yaz): AC içeriği (${tritsToDecimal(state.AC)}) Ortak Veri Yolu üzerinden M[${tritsToDecimal(state.AR)}] adresine yazıldı.`;
            setBus('AC', state.AC, ['MEM']);
            sig.MEM.WRITE = true;
            writeMemAtAR(state.AC);
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.BUN: {
            rtl = 'D5·T4: PC ← AR, SC ← 0';
            desc = `BUN (Şartsız Dallanma): AR içindeki hedef adres (${tritsToDecimal(state.AR)}) Ortak Veri Yolu ile PC yazacına yüklendi.`;
            setBus('AR', state.AR, ['PC']);
            sig.PC.LD = true;
            state.PC = cloneTrits(state.AR);
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.BSA: {
            rtl = 'D6·T4: M[AR] ← PC, AR ← AR + 1';
            desc = `BSA (Alt Programa Dallan): Dönüş adresi PC (${tritsToDecimal(state.PC)}) M[${tritsToDecimal(state.AR)}] belleğine kaydedildi ve AR 1 arttırıldı.`;
            setBus('PC', state.PC, ['MEM']);
            sig.MEM.WRITE = true;
            sig.AR.INR = true;
            writeMemAtAR(resizeTrits(state.PC, WORD_SIZE));
            state.AR = incTrits(state.AR).result;
            break;
          }
          default:
            rtl = `D?·T4: SC ← 0`;
            desc = 'Tanımsız bellek işlemi.';
            resetSC = true;
        }
      }
    } else if (T === 5) {
      const oprDec = tritsToDecimal(state.IR.slice(5, 8));
      const subOpDec = tritsToDecimal(state.IR.slice(0, 5));
      if (oprDec === REG_IO_OPCODE && state.I === 0 && subOpDec === REGISTER_SUB_OPCODES.POP) {
        state.AC = cloneTrits(state.DR);
        sig.aluOp = 'PASS_DR';
        sig.AC.LD = true;
        rtl = 'r·B14 (POP)·T5: AC ← DR, SC ← 0';
        desc = `POP (T5): Yığından DR yazacına çekilen veri (${tritsToDecimal(state.DR)}) Akümülatöre (AC) yüklendi.`;
        resetSC = true;
      } else {
        switch (oprDec) {
          case MEMORY_OPCODES.AND: {
            const prevAc = tritsToDecimal(state.AC);
            const drVal = tritsToDecimal(state.DR);
            state.AC = minTrits(state.AC, state.DR);
            sig.aluOp = 'AND';
            sig.AC.LD = true;
            rtl = 'D0·T5: AC ← AC ∧ DR (MIN), SC ← 0';
            desc = `AND (Ternary MIN): AC (${prevAc}) ve DR (${drVal}) trit-trit MIN işlemine sokuldu → Yeni AC = ${tritsToDecimal(state.AC)}.`;
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.ADD: {
            const prevAc = tritsToDecimal(state.AC);
            const drVal = tritsToDecimal(state.DR);
            const addRes = addTrits(state.AC, state.DR, 0);
            state.AC = addRes.result;
            state.E = addRes.cout;
            sig.aluOp = 'ADD';
            sig.AC.LD = true;
            rtl = 'D1·T5: AC ← AC + DR, E ← Cout, SC ← 0';
            desc = `ADD (Dengeli Üçlü Toplama): AC (${prevAc}) + DR (${drVal}) = ${tritsToDecimal(state.AC)}, Elde E = ${state.E}.`;
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.SUB: {
            const prevAc = tritsToDecimal(state.AC);
            const drVal = tritsToDecimal(state.DR);
            const subRes = subTrits(state.AC, state.DR);
            state.AC = subRes.result;
            state.E = subRes.cout;
            sig.aluOp = 'SUB';
            sig.AC.LD = true;
            rtl = 'D2·T5: AC ← AC + STI(DR), E ← Cout, SC ← 0';
            desc = `SUB (Dengeli Üçlü Çıkarma): DR tritleri STI ile terslendi (${-drVal}) ve AC (${prevAc}) ile toplandı → Yeni AC = ${tritsToDecimal(state.AC)}, E = ${state.E}.`;
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.LDA: {
            state.AC = cloneTrits(state.DR);
            sig.aluOp = 'PASS_DR';
            sig.AC.LD = true;
            rtl = 'D3·T5: AC ← DR, SC ← 0';
            desc = `LDA: DR içeriği (${tritsToDecimal(state.DR)}) ALU üzerinden Akümülatöre (AC) yüklendi.`;
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.BSA: {
            setBus('AR', state.AR, ['PC']);
            sig.PC.LD = true;
            state.PC = cloneTrits(state.AR);
            rtl = 'D6·T5: PC ← AR, SC ← 0';
            desc = `BSA: Alt program başlangıç adresi AR (${tritsToDecimal(state.AR)}) Ortak Veri Yolu ile PC yazacına aktarıldı.`;
            resetSC = true;
            break;
          }
          case MEMORY_OPCODES.ISZ: {
            sig.DR.INR = true;
            state.DR = incTrits(state.DR).result;
            rtl = 'D7·T5: DR ← DR + 1';
            desc = `ISZ: DR içindeki değer 1 arttırıldı (Yeni DR = ${tritsToDecimal(state.DR)}).`;
            break;
          }
          case MEMORY_OPCODES.MUL: {
            const prevAc = tritsToDecimal(state.AC);
            const drVal = tritsToDecimal(state.DR);
            const mulRes = mulTrits(state.AC, state.DR);
            state.AC = mulRes.result;
            state.E = mulRes.cout;
            sig.aluOp = 'MUL';
            sig.AC.LD = true;
            rtl = 'D8·T5: AC ← AC * DR, E ← Cout, SC ← 0';
            desc = `MUL (Donanımsal Dengeli Üçlü Çarpma): AC (${prevAc}) * DR (${drVal}) = ${tritsToDecimal(state.AC)}, Elde/Taşma E = ${state.E}.`;
            resetSC = true;
            break;
          }
          default:
            resetSC = true;
        }
      }
    } else if (T === 6) {
      const oprDec = tritsToDecimal(state.IR.slice(5, 8));
      if (oprDec === MEMORY_OPCODES.ISZ) {
        const drVal = tritsToDecimal(state.DR);
        setBus('DR', state.DR, ['MEM']);
        sig.MEM.WRITE = true;
        writeMemAtAR(state.DR);
        rtl = 'D7·T6: M[AR] ← DR, if (DR == 0) then PC ← PC + 1, SC ← 0';
        if (drVal === 0) {
          sig.PC.INR = true;
          state.PC = incTrits(state.PC).result;
          desc = `ISZ: DR (0) M[${tritsToDecimal(state.AR)}] belleğine geri yazıldı; DR == 0 olduğu için PC 1 arttırıldı (Döngüden çıkış/Atlama!).`;
        } else {
          desc = `ISZ: DR (${drVal}) M[${tritsToDecimal(state.AR)}] belleğine geri yazıldı; DR != 0 olduğu için atlama yapılmadı.`;
        }
      }
      resetSC = true;
    }
  }

  // Update Sequence Counter (SC)
  if (resetSC) {
    sig.SC.CLR = true;
    state.SC = 0;
    // Check if an interrupt is pending when returning to T0
    if (state.IEN === 1 && (state.FGI === 1 || state.FGO === 1)) {
      state.R = 1;
    }
  } else {
    sig.SC.INR = true;
    state.SC = Math.min(6, state.SC + 1);
  }

  state.totalTicks += 1;
  state.lastRtl = rtl;
  state.lastDescription = desc;

  const irTextNow = disassembleWord(state.IR).fullText;
  const traceLogEntry: TraceLogEntry = {
    stepIndex: state.totalTicks,
    tState: `T${T}`,
    pc: tritsToDecimal(state.PC),
    ar: tritsToDecimal(state.AR),
    irDecoded: irTextNow,
    busValue: tritsToDecimal(sig.busValue),
    busSource: sig.busSource === 'MEM' ? 'MEMORY' : sig.busSource,
    busTarget: sig.busTargets.join(', ') || 'NONE',
    ac: tritsToDecimal(state.AC),
    dr: tritsToDecimal(state.DR),
    e: state.E,
    microOpStr: rtl,
  };
  state.traceLog.push(traceLogEntry);

  state.history.unshift({
    cycleNumber: state.totalTicks,
    timeStep: T,
    pcAddress: pcBefore,
    arAddress: tritsToDecimal(state.AR),
    acDecimal: tritsToDecimal(state.AC),
    acTrits: tritsToString(state.AC, 'plusminus', ''),
    drDecimal: tritsToDecimal(state.DR),
    drTrits: tritsToString(state.DR, 'plusminus', ''),
    irText: irTextNow,
    eTrit: state.E,
    busValueDecimal: tritsToDecimal(sig.busValue),
    busValueTrits: tritsToString(sig.busValue, 'plusminus', ''),
    rtlExpression: rtl,
    description: desc,
    busSource: sig.busSource,
    busTargets: sig.busTargets,
  });
  if (state.history.length > 200) {
    state.history.pop();
  }

  const nextPrev = previewNextMicroOp(state);
  state.nextRtlPreview = nextPrev.rtl;
  state.nextDescriptionPreview = nextPrev.desc;

  return state;
}

/**
 * Step a full instruction (Fetch -> Decode -> Execute until SC returns to 0 or Halted)
 */
export function stepInstruction(prevState: CpuState): CpuState {
  if (prevState.S === 0) return prevState;
  let current = prevState;
  let guard = 0;
  do {
    current = stepMicroOp(current);
    guard++;
  } while (current.SC !== 0 && current.S !== 0 && guard < 10);
  return current;
}
