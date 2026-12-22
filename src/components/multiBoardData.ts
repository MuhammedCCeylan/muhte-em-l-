import { CpuState } from '../engine/cpu';
import { Trit, stiTrits } from '../engine/ternary';

export type BoardId = 'BB1' | 'BB2' | 'BB3' | 'BB4';

export type WireCategory = 'ALL' | 'POWER' | 'BUS' | 'CONTROL' | 'ALU_AC' | 'INTRA';

export interface BoardHoleCoord {
  board: BoardId;
  col: number; // 1..63
  row:
    | 'TOP_POS'
    | 'TOP_GND'
    | 'J'
    | 'I'
    | 'H'
    | 'G'
    | 'F'
    | 'E'
    | 'D'
    | 'C'
    | 'B'
    | 'A'
    | 'BOT_POS'
    | 'BOT_NEG';
}

export interface BoardConfig {
  id: BoardId;
  shortTitle: string;
  code: string;
  title: string;
  subtitle: string;
  badgeColor: string;
  originX: number;
  originY: number;
}

export interface RackICSpec {
  id: string;
  board: BoardId;
  partNumber: 'NE555P' | 'CD4007UBE' | 'CD4053BE' | 'TACT_SW';
  packageType: 'DIP-8' | 'DIP-14' | 'DIP-16' | 'SW-4';
  startCol: number;
  endCol: number;
  label: string;
  subLabel: string;
  accentColor: string;
}

export interface RackPassiveSpec {
  id: string;
  board: BoardId;
  type: 'resistor-10k' | 'resistor-100k' | 'resistor-330' | 'cap-10uf';
  label: string;
  from: { col: number; row: BoardHoleCoord['row'] };
  to: { col: number; row: BoardHoleCoord['row'] };
  desc: string;
}

export interface RackLedSpec {
  id: string;
  board: BoardId;
  col: number;
  placement?: 'top' | 'bottom';
  label: string;
  kind: 'bicolor' | 'clock';
  getTrit?: (cpu: CpuState) => Trit;
}

export interface RackWireSegment {
  from: BoardHoleCoord;
  fromPinLabel: string;
  to: BoardHoleCoord;
  toPinLabel: string;
  routingMode: 'horizontal-duct' | 'vertical-duct' | 'local-channel' | 'direct-ortho';
  ductY?: number;
  ductX?: number;
  localOffsetPx?: number;
}

export interface RackWireSpec {
  id: string;
  stepNum: number;
  category: Exclude<WireCategory, 'ALL'>;
  netName: string;
  colorName:
    | 'Kırmızı'
    | 'Mavi'
    | 'Antrasit'
    | 'Amber'
    | 'Zümrüt'
    | 'Turuncu'
    | 'Mor'
    | 'Okyanus'
    | 'Turkuaz';
  colorHex: string;
  thickness?: number;
  busTritIndex?: number; // 0..8 if this wire carries BUS[i] or trit slice i
  segments: RackWireSegment[];
  functionDesc: string;
}

export const BOARD_CONFIGS: Record<BoardId, BoardConfig> = {
  BB1: {
    id: 'BB1',
    shortTitle: 'Pano #1: Kontrol & Saat',
    code: 'PANO #1',
    title: 'PANO #1: KONTROL VE SAAT KATI (NE555P & T0..T6 ZAMANLAYICI)',
    subtitle:
      'NE555P Osilatör • SW1 STEP • SC Sıra Sayacı (T0..T6) • S, E, I, R, IEN Durum Flip-Flopları',
    badgeColor: '#d97706',
    originX: 55,
    originY: 85,
  },
  BB2: {
    id: 'BB2',
    shortTitle: 'Pano #2: PC, AR, SP & 9-Trit MUX',
    code: 'PANO #2',
    title: 'PANO #2: ADRES YAZAÇLARI (PC, AR, SP) VE 9-TRİT ORTAK VERİ YOLU MUX',
    subtitle:
      'PC[0..3] (U6) • AR[0..3] (U7) • SP[0..3] Yığın (U8) • 9-Trit Ortak Bus MUX (U9A/U9B: Sütun 38..62)',
    badgeColor: '#0284c7',
    originX: 1345,
    originY: 85,
  },
  BB3: {
    id: 'BB3',
    shortTitle: 'Pano #3: 9-Trit AC & 9-Trit DR',
    code: 'PANO #3',
    title: 'PANO #3: 9-TRİT AKÜMÜLATÖR (AC) VE VERİ YAZACI (DR)',
    subtitle:
      'AC[0..8]: U10 (Sütun 5..12), U11 (15..22), U12 (25..32) + Üst 9× 3-Pin LED • DR[0..8]: U13 (36..43), U14 (46..53), U15 (55..62) + Alt 9× 3-Pin LED',
    badgeColor: '#7c3aed',
    originX: 55,
    originY: 780,
  },
  BB4: {
    id: 'BB4',
    shortTitle: 'Pano #4: 9-Trit ALU, MUL & STI',
    code: 'PANO #4',
    title: 'PANO #4: 9-TRİT DENGELİ ÜÇLÜ ALU, ÇARPICI (MUL) VE STI EVİRİCİ DİZİSİ',
    subtitle:
      'STI[0..8]: U16..U18 (3× CD4007UBE + 9× 10kΩ Bias) • ALU[0..8] Tam Toplayıcı & MUL: U19..U22 (4× CD4053BE + T0→T8 Dalgalı Elde)',
    badgeColor: '#059669',
    originX: 1345,
    originY: 780,
  },
};

/**
 * Exact 9-Trit Channel Column Lookup Tables across the boards (Each LED center K spans 3 holes: K-1, K, K+1):
 * - BB2 MUX outputs (BUS[0..8]): cols 38, 41, 44, 47, 50, 53, 56, 59, 62
 * - BB3 AC[0..8] (U10: 5..12, U11: 15..22, U12: 25..32): cols 6, 9, 12, 16, 19, 22, 26, 29, 32
 * - BB3 DR[0..8] (U13: 36..43, U14: 46..53, U15: 55..62): cols 37, 40, 43, 47, 50, 53, 56, 59, 62
 * - BB4 STI[0..8] (U16: 3..9, U17: 11..17, U18: 19..25): cols 3, 6, 9, 12, 15, 18, 21, 24, 27
 * - BB4 ALU[0..8] (U19: 28..35, U20: 38..45, U21: 48..55): cols 30, 33, 36, 39, 42, 45, 49, 52, 55
 */
export const BB2_MUX_COLS = [38, 41, 44, 47, 50, 53, 56, 59, 62] as const;
export const BB3_AC_COLS = [6, 9, 12, 16, 19, 22, 26, 29, 32] as const;
export const BB3_DR_COLS = [37, 40, 43, 47, 50, 53, 56, 59, 62] as const;
export const BB4_STI_COLS = [3, 6, 9, 12, 15, 18, 21, 24, 27] as const;
export const BB4_ALU_COLS = [30, 33, 36, 39, 42, 45, 49, 52, 55] as const;

export const RACK_ICS: RackICSpec[] = [
  // ======================== BREADBOARD #1 (Control & Timing) ========================
  {
    id: 'U1',
    board: 'BB1',
    partNumber: 'NE555P',
    packageType: 'DIP-8',
    startCol: 2,
    endCol: 5,
    label: 'U1: NE555P',
    subLabel: 'CLK Osilatör',
    accentColor: '#d97706',
  },
  {
    id: 'SW1',
    board: 'BB1',
    partNumber: 'TACT_SW',
    packageType: 'SW-4',
    startCol: 8,
    endCol: 10,
    label: 'SW1: STEP',
    subLabel: 'Manuel Darbe',
    accentColor: '#ea580c',
  },
  {
    id: 'U2',
    board: 'BB1',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 13,
    endCol: 20,
    label: 'U2: CD4053BE',
    subLabel: 'SC Sıra Sayacı',
    accentColor: '#d97706',
  },
  {
    id: 'U3',
    board: 'BB1',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 23,
    endCol: 30,
    label: 'U3: CD4053BE',
    subLabel: 'T0..T6 Decoder',
    accentColor: '#d97706',
  },
  {
    id: 'U4',
    board: 'BB1',
    partNumber: 'CD4007UBE',
    packageType: 'DIP-14',
    startCol: 33,
    endCol: 39,
    label: 'U4: CD4007UBE',
    subLabel: 'Kontrol STI Kapısı',
    accentColor: '#059669',
  },
  {
    id: 'U5',
    board: 'BB1',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 42,
    endCol: 49,
    label: 'U5: CD4053BE',
    subLabel: 'S / E / I / IEN Latch',
    accentColor: '#7c3aed',
  },

  // ======================== BREADBOARD #2 (PC, AR, SP & 9-Trit Bus MUX) ========================
  {
    id: 'U6',
    board: 'BB2',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 4,
    endCol: 11,
    label: 'U6: CD4053BE',
    subLabel: 'PC[0..3] Latch',
    accentColor: '#0284c7',
  },
  {
    id: 'U7',
    board: 'BB2',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 15,
    endCol: 22,
    label: 'U7: CD4053BE',
    subLabel: 'AR[0..3] Latch',
    accentColor: '#d97706',
  },
  {
    id: 'U8',
    board: 'BB2',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 26,
    endCol: 33,
    label: 'U8: CD4053BE',
    subLabel: 'SP[0..3] Yığın',
    accentColor: '#059669',
  },
  {
    id: 'U9A',
    board: 'BB2',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 40,
    endCol: 47,
    label: 'U9A: CD4053BE',
    subLabel: 'BUS MUX[0..4]',
    accentColor: '#059669',
  },
  {
    id: 'U9B',
    board: 'BB2',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 50,
    endCol: 57,
    label: 'U9B: CD4053BE',
    subLabel: 'BUS MUX[5..8]',
    accentColor: '#059669',
  },

  // ======================== BREADBOARD #3 (9-Trit AC: U10..U12 & 9-Trit DR: U13..U15) ========================
  {
    id: 'U10',
    board: 'BB3',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 5,
    endCol: 12,
    label: 'U10: CD4053BE',
    subLabel: 'AC[0..2] Latch (CH A,B,C)',
    accentColor: '#7c3aed',
  },
  {
    id: 'U11',
    board: 'BB3',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 15,
    endCol: 22,
    label: 'U11: CD4053BE',
    subLabel: 'AC[3..5] Latch (CH A,B,C)',
    accentColor: '#7c3aed',
  },
  {
    id: 'U12',
    board: 'BB3',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 25,
    endCol: 32,
    label: 'U12: CD4053BE',
    subLabel: 'AC[6..8] Latch (CH A,B,C)',
    accentColor: '#7c3aed',
  },
  {
    id: 'U13',
    board: 'BB3',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 36,
    endCol: 43,
    label: 'U13: CD4053BE',
    subLabel: 'DR[0..2] Latch (CH A,B,C)',
    accentColor: '#e11d48',
  },
  {
    id: 'U14',
    board: 'BB3',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 46,
    endCol: 53,
    label: 'U14: CD4053BE',
    subLabel: 'DR[3..5] Latch (CH A,B,C)',
    accentColor: '#e11d48',
  },
  {
    id: 'U15',
    board: 'BB3',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 55,
    endCol: 62,
    label: 'U15: CD4053BE',
    subLabel: 'DR[6..8] Latch (CH A,B,C)',
    accentColor: '#e11d48',
  },

  // ======================== BREADBOARD #4 (9-Trit STI: U16..U18 & 9-Trit ALU/MUL: U19..U22) ========================
  {
    id: 'U16',
    board: 'BB4',
    partNumber: 'CD4007UBE',
    packageType: 'DIP-14',
    startCol: 3,
    endCol: 9,
    label: 'U16: CD4007UBE',
    subLabel: 'STI[0..2] Evirici',
    accentColor: '#059669',
  },
  {
    id: 'U17',
    board: 'BB4',
    partNumber: 'CD4007UBE',
    packageType: 'DIP-14',
    startCol: 11,
    endCol: 17,
    label: 'U17: CD4007UBE',
    subLabel: 'STI[3..5] Evirici',
    accentColor: '#059669',
  },
  {
    id: 'U18',
    board: 'BB4',
    partNumber: 'CD4007UBE',
    packageType: 'DIP-14',
    startCol: 19,
    endCol: 25,
    label: 'U18: CD4007UBE',
    subLabel: 'STI[6..8] Evirici',
    accentColor: '#059669',
  },
  {
    id: 'U19',
    board: 'BB4',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 28,
    endCol: 35,
    label: 'U19: CD4053BE',
    subLabel: 'ALU[0..2] Tam Toplayıcı',
    accentColor: '#059669',
  },
  {
    id: 'U20',
    board: 'BB4',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 38,
    endCol: 45,
    label: 'U20: CD4053BE',
    subLabel: 'ALU[3..5] Tam Toplayıcı',
    accentColor: '#059669',
  },
  {
    id: 'U21',
    board: 'BB4',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 48,
    endCol: 55,
    label: 'U21: CD4053BE',
    subLabel: 'ALU[6..8] Tam Toplayıcı',
    accentColor: '#059669',
  },
  {
    id: 'U22',
    board: 'BB4',
    partNumber: 'CD4053BE',
    packageType: 'DIP-16',
    startCol: 57,
    endCol: 63,
    label: 'U22: CD4053BE',
    subLabel: 'MUL Çarpıcı & Elde (E)',
    accentColor: '#d97706',
  },
];

export const RACK_PASSIVES: RackPassiveSpec[] = [
  // BB1 Passives (NE555 Oscillator & Step Pull-Down)
  {
    id: 'BB1-C1',
    board: 'BB1',
    type: 'cap-10uf',
    label: 'C1 (10µF)',
    from: { col: 1, row: 'E' },
    to: { col: 1, row: 'TOP_GND' },
    desc: 'NE555P Saat Osilatörü Zamanlama Kondansatörü (E1 → TOP_GND)',
  },
  {
    id: 'BB1-R1',
    board: 'BB1',
    type: 'resistor-10k',
    label: 'R1 (10kΩ)',
    from: { col: 2, row: 'I' },
    to: { col: 3, row: 'I' },
    desc: 'NE555P VCC (Pin 8) – DISCH (Pin 7) Şarj Direnci (I2–I3)',
  },
  {
    id: 'BB1-R2',
    board: 'BB1',
    type: 'resistor-100k',
    label: 'R2 (100kΩ)',
    from: { col: 3, row: 'H' },
    to: { col: 4, row: 'H' },
    desc: 'NE555P DISCH (Pin 7) – THR (Pin 6) Zamanlama Direnci (H3–H4)',
  },
  {
    id: 'BB1-R3',
    board: 'BB1',
    type: 'resistor-10k',
    label: 'R_STEP (10kΩ)',
    from: { col: 10, row: 'C' },
    to: { col: 10, row: 'TOP_GND' },
    desc: 'SW1 Tek Adım (Step) Butonu Pull-Down Direnci (C10–TOP_GND)',
  },
  {
    id: 'BB1-R4',
    board: 'BB1',
    type: 'resistor-330',
    label: '330Ω',
    from: { col: 49, row: 'D' },
    to: { col: 49, row: 'B' },
    desc: 'BB1 CLK LED Sol Bacak (Sütun 49) Akım Sınırlama Direnci',
  },
  {
    id: 'BB1-R5',
    board: 'BB1',
    type: 'resistor-330',
    label: '330Ω',
    from: { col: 52, row: 'D' },
    to: { col: 52, row: 'B' },
    desc: 'BB1 S (Durum) LED Sol Bacak (Sütun 52) Akım Sınırlama Direnci',
  },
  {
    id: 'BB1-R6',
    board: 'BB1',
    type: 'resistor-330',
    label: '330Ω',
    from: { col: 55, row: 'D' },
    to: { col: 55, row: 'B' },
    desc: 'BB1 E (Elde) LED Sol Bacak (Sütun 55) Akım Sınırlama Direnci',
  },
  {
    id: 'BB1-R7',
    board: 'BB1',
    type: 'resistor-330',
    label: '330Ω',
    from: { col: 58, row: 'D' },
    to: { col: 58, row: 'B' },
    desc: 'BB1 I (Dolaylı Adresleme) LED Sol Bacak (Sütun 58) Akım Sınırlama Direnci',
  },

  // BB2 Passives (PC, AR, SP 330Ω LED Protection Resistors on Left Anode Leg K-1)
  ...([3, 6, 9, 12] as const).map((col, idx) => ({
    id: `BB2-R-PC${idx}`,
    board: 'BB2' as BoardId,
    type: 'resistor-330' as const,
    label: '330Ω',
    from: { col: col - 1, row: 'G' as const },
    to: { col: col - 1, row: 'I' as const },
    desc: `PC[${idx}] Bi-Color LED Sol Bacak (Yeşil Anot, Sütun ${col - 1}) 330Ω Direnci`,
  })),
  ...([15, 18, 21, 24] as const).map((col, idx) => ({
    id: `BB2-R-AR${idx}`,
    board: 'BB2' as BoardId,
    type: 'resistor-330' as const,
    label: '330Ω',
    from: { col: col - 1, row: 'G' as const },
    to: { col: col - 1, row: 'I' as const },
    desc: `AR[${idx}] Bi-Color LED Sol Bacak (Yeşil Anot, Sütun ${col - 1}) 330Ω Direnci`,
  })),
  ...([26, 29, 32, 35] as const).map((col, idx) => ({
    id: `BB2-R-SP${idx}`,
    board: 'BB2' as BoardId,
    type: 'resistor-330' as const,
    label: '330Ω',
    from: { col: col - 1, row: 'D' as const },
    to: { col: col - 1, row: 'B' as const },
    desc: `SP[${idx}] Bi-Color LED Sol Bacak (Yeşil Anot, Sütun ${col - 1}) 330Ω Direnci`,
  })),

  // BB3 Passives: ALL 9 AC[0..8] Top 330Ω Resistors (Col K-1) & ALL 9 DR[0..8] Bottom 330Ω Resistors (Col K-1)
  ...BB3_AC_COLS.map((col, idx) => ({
    id: `BB3-R-AC${idx}`,
    board: 'BB3' as BoardId,
    type: 'resistor-330' as const,
    label: '330Ω',
    from: { col: col - 1, row: 'G' as const },
    to: { col: col - 1, row: 'I' as const },
    desc: `AC[${idx}] Sol Bacak (Yeşil Anot, Sütun ${col - 1}) 330Ω Akım Sınırlama Direnci (G${col - 1}–I${col - 1})`,
  })),
  ...BB3_DR_COLS.map((col, idx) => ({
    id: `BB3-R-DR${idx}`,
    board: 'BB3' as BoardId,
    type: 'resistor-330' as const,
    label: '330Ω',
    from: { col: col - 1, row: 'D' as const },
    to: { col: col - 1, row: 'B' as const },
    desc: `DR[${idx}] Sol Bacak (Yeşil Anot, Sütun ${col - 1}) 330Ω Akım Sınırlama Direnci (D${col - 1}–B${col - 1})`,
  })),

  // BB4 Passives: ALL 9 STI[0..8] Channels (10kΩ GND Bias + PMOS/NMOS Divider Bridges) + 9 ALU LED Resistors (Col K-1)
  ...BB4_STI_COLS.map((col, idx) => ({
    id: `BB4-R-STI-GND${idx}`,
    board: 'BB4' as BoardId,
    type: 'resistor-10k' as const,
    label: '10kΩ GND',
    from: { col, row: 'H' as const },
    to: { col, row: 'TOP_GND' as const },
    desc: `STI[${idx}] (T${idx}) CD4007UBE Çıkışı (H${col}) – 0V GND Ölü Bölge (Dead-Zone) Referans Direnci`,
  })),
  ...BB4_STI_COLS.map((col, idx) => ({
    id: `BB4-R-STI-DIV${idx}`,
    board: 'BB4' as BoardId,
    type: 'resistor-10k' as const,
    label: '10kΩ PMOS/NMOS',
    from: { col, row: 'D' as const },
    to: { col, row: 'B' as const },
    desc: `STI[${idx}] (T${idx}) CD4007UBE PMOS-NMOS Drain 10kΩ Gerilim Bölücü Direnci (D${col}–B${col})`,
  })),
  ...BB4_ALU_COLS.map((col, idx) => ({
    id: `BB4-R-ALU${idx}`,
    board: 'BB4' as BoardId,
    type: 'resistor-330' as const,
    label: '330Ω',
    from: { col: col - 1, row: 'D' as const },
    to: { col: col - 1, row: 'B' as const },
    desc: `ALU[${idx}] Sol Bacak (Yeşil Anot, Sütun ${col - 1}) 330Ω Akım Sınırlama Direnci (D${col - 1}–B${col - 1})`,
  })),
];

export const RACK_LEDS: RackLedSpec[] = [
  // ======================== BB1 Control & Status LEDs (Each spans 3 holes: K-1, K, K+1) ========================
  { id: 'LED-CLK', board: 'BB1', col: 50, placement: 'bottom', label: 'CLK', kind: 'clock' },
  {
    id: 'LED-S',
    board: 'BB1',
    col: 53,
    placement: 'bottom',
    label: 'S(RUN)',
    kind: 'bicolor',
    getTrit: (c) => c.S,
  },
  {
    id: 'LED-E',
    board: 'BB1',
    col: 56,
    placement: 'bottom',
    label: 'E(ELDE)',
    kind: 'bicolor',
    getTrit: (c) => c.E,
  },
  {
    id: 'LED-I',
    board: 'BB1',
    col: 59,
    placement: 'bottom',
    label: 'I(IND)',
    kind: 'bicolor',
    getTrit: (c) => c.I,
  },
  {
    id: 'LED-SC0',
    board: 'BB1',
    col: 62,
    placement: 'bottom',
    label: 'SC',
    kind: 'bicolor',
    getTrit: (c) => (c.SC > 0 ? 1 : 0),
  },

  // ======================== BB2: PC[0..3] (Top), AR[0..3] (Top), SP[0..3] (Bottom) & MUX[0..8] (Bottom) ========================
  ...([3, 6, 9, 12] as const).map((col, idx) => ({
    id: `LED-PC${idx}`,
    board: 'BB2' as BoardId,
    col,
    placement: 'top' as const,
    label: `PC[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.PC[idx] ?? 0,
  })),
  ...([15, 18, 21, 24] as const).map((col, idx) => ({
    id: `LED-AR${idx}`,
    board: 'BB2' as BoardId,
    col,
    placement: 'top' as const,
    label: `AR[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.AR[idx] ?? 0,
  })),
  ...([26, 29, 32, 35] as const).map((col, idx) => ({
    id: `LED-SP${idx}`,
    board: 'BB2' as BoardId,
    col,
    placement: 'bottom' as const,
    label: `SP[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.SP[idx] ?? 0,
  })),
  ...BB2_MUX_COLS.map((col, idx) => ({
    id: `LED-MUX${idx}`,
    board: 'BB2' as BoardId,
    col,
    placement: 'bottom' as const,
    label: `BUS[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.signals.busValue[idx] ?? 0,
  })),

  // ======================== BB3: FULL 9-TRIT AC[0..8] ON TOP ROW & FULL 9-TRIT DR[0..8] ON BOTTOM ROW ========================
  ...BB3_AC_COLS.map((col, idx) => ({
    id: `LED-AC${idx}`,
    board: 'BB3' as BoardId,
    col,
    placement: 'top' as const,
    label: `AC[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.AC[idx] ?? 0,
  })),
  ...BB3_DR_COLS.map((col, idx) => ({
    id: `LED-DR${idx}`,
    board: 'BB3' as BoardId,
    col,
    placement: 'bottom' as const,
    label: `DR[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.DR[idx] ?? 0,
  })),

  // ======================== BB4: FULL 9-TRIT STI[0..8] ON TOP ROW & FULL 9-TRIT ALU[0..8] + COUT ON BOTTOM ROW ========================
  ...BB4_STI_COLS.map((col, idx) => ({
    id: `LED-STI${idx}`,
    board: 'BB4' as BoardId,
    col,
    placement: 'top' as const,
    label: `STI[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => stiTrits(c.DR)[idx] ?? 0,
  })),
  ...BB4_ALU_COLS.map((col, idx) => ({
    id: `LED-ALU${idx}`,
    board: 'BB4' as BoardId,
    col,
    placement: 'bottom' as const,
    label: `ALU[${idx}]`,
    kind: 'bicolor' as const,
    getTrit: (c: CpuState) => c.AC[idx] ?? 0,
  })),
  {
    id: 'LED-COUT',
    board: 'BB4',
    col: 61,
    placement: 'bottom',
    label: 'COUT(E)',
    kind: 'bicolor',
    getTrit: (c) => c.E,
  },
];

// Color palette for the 9-wire BUS[0..8] ribbon harness
const BUS_RIBBON_COLORS: {
  colorName: RackWireSpec['colorName'];
  colorHex: string;
}[] = [
  { colorName: 'Zümrüt', colorHex: '#059669' },
  { colorName: 'Zümrüt', colorHex: '#10b981' },
  { colorName: 'Turkuaz', colorHex: '#0d9488' },
  { colorName: 'Okyanus', colorHex: '#0284c7' },
  { colorName: 'Okyanus', colorHex: '#2563eb' },
  { colorName: 'Mor', colorHex: '#7c3aed' },
  { colorName: 'Mor', colorHex: '#9333ea' },
  { colorName: 'Turuncu', colorHex: '#ea580c' },
  { colorName: 'Amber', colorHex: '#d97706' },
];

/**
 * Generate the 9-wire Common Bus Ribbon Harness (BUS-00 .. BUS-08)
 * Every BUS[k] (k = 0..8) connects:
 * 1) BB2 MUX[k] Output (A{muxCol}) -> BB3 AC[k] Input (J{acCol}) via ductY
 * 2) BB3 AC[k] Node (I{acCol})     -> BB3 DR[k] Input (J{drCol}) via ductY
 * 3) BB3 DR[k] Node (I{drCol})     -> BB4 ALU[k] Input (J{aluCol}) via ductY
 */
const GENERATED_BUS_WIRES: RackWireSpec[] = Array.from({ length: 9 }, (_, k) => {
  const muxCol = BB2_MUX_COLS[k];
  const acCol = BB3_AC_COLS[k];
  const drCol = BB3_DR_COLS[k];
  const aluCol = BB4_ALU_COLS[k];
  const stiCol = BB4_STI_COLS[k];
  const ductY = 605 + k * 8.5;
  const acIc = k < 3 ? 'U10' : k < 6 ? 'U11' : 'U12';
  const drIc = k < 3 ? 'U13' : k < 6 ? 'U14' : 'U15';
  const aluIc = k < 3 ? 'U19' : k < 6 ? 'U20' : 'U21';
  const stiIc = k < 3 ? 'U16' : k < 6 ? 'U17' : 'U18';
  const muxIc = k < 5 ? 'U9A' : 'U9B';
  const chName = k % 3 === 0 ? 'CH-A' : k % 3 === 1 ? 'CH-B' : 'CH-C';
  const bitRole =
    k === 0
      ? 'Trit 0 - LSB'
      : k === 3
      ? 'Trit 3 - Adres MSB'
      : k === 8
      ? 'Trit 8 - MSB / Dolaylı Adres (I)'
      : `Trit ${k}`;

  return {
    id: `BUS-0${k}`,
    stepNum: 10 + k,
    category: 'BUS',
    netName: `BUS-0${k} (${bitRole}) -> BB2:A${muxCol} to BB3:J${acCol}/J${drCol} to BB4:J${aluCol}`,
    colorName: BUS_RIBBON_COLORS[k].colorName,
    colorHex: BUS_RIBBON_COLORS[k].colorHex,
    thickness: 2.3,
    busTritIndex: k,
    segments: [
      {
        from: { board: 'BB2', col: muxCol, row: 'A' },
        fromPinLabel: `BB2 ${muxIc} BUS_MUX[${k}] Çıkışı (Delik A${muxCol})`,
        to: { board: 'BB3', col: acCol, row: 'J' },
        toPinLabel: `BB3 ${acIc} (${chName}) AC[${k}] Latch Girişi (Delik J${acCol})`,
        routingMode: 'horizontal-duct',
        ductY,
      },
      {
        from: { board: 'BB3', col: acCol, row: 'I' },
        fromPinLabel: `BB3 AC[${k}] Veri Yolu Düğümü (Delik I${acCol})`,
        to: { board: 'BB3', col: drCol, row: 'J' },
        toPinLabel: `BB3 ${drIc} (${chName}) DR[${k}] Latch Girişi (Delik J${drCol})`,
        routingMode: 'horizontal-duct',
        ductY,
      },
      {
        from: { board: 'BB3', col: drCol, row: 'I' },
        fromPinLabel: `BB3 DR[${k}] Veri Yolu Düğümü (Delik I${drCol})`,
        to: { board: 'BB4', col: aluCol, row: 'J' },
        toPinLabel: `BB4 ${aluIc} ALU[${k}] & ${stiIc} STI[${k}] (J${stiCol}) Girişi (Delik J${aluCol})`,
        routingMode: 'horizontal-duct',
        ductY,
      },
    ],
    functionDesc: `Ortak Veri Yolu ${k}. triti (BUS[${k}] - ${bitRole}): Pano #2 ${muxIc} (A${muxCol}) çıkışından çıkar, orta kanalda ${
      k + 1
    }. paralel şeritten (Y=${ductY}) ilerleyerek Pano #3 AC[${k}] (J${acCol}), DR[${k}] (J${drCol}) ve Pano #4 ALU[${k}] (J${aluCol}) deliklerine 90° açıyla bağlanır.`,
  };
});

/**
 * Generate Full 9-Trit ALU <-> AC / DR / STI Inter-Board & Intra-Board Bridges (T0..T8)
 */
const GENERATED_ALU_9TRIT_WIRES: RackWireSpec[] = Array.from({ length: 9 }, (_, k) => {
  const acCol = BB3_AC_COLS[k];
  const drCol = BB3_DR_COLS[k];
  const stiCol = BB4_STI_COLS[k];
  const aluCol = BB4_ALU_COLS[k];
  const acIc = k < 3 ? 'U10' : k < 6 ? 'U11' : 'U12';
  const drIc = k < 3 ? 'U13' : k < 6 ? 'U14' : 'U15';
  const stiIc = k < 3 ? 'U16' : k < 6 ? 'U17' : 'U18';
  const aluIc = k < 3 ? 'U19' : k < 6 ? 'U20' : 'U21';
  const ductY = 724 + k * 4.5;

  return {
    id: `ALU-T${k}`,
    stepNum: 27 + k,
    category: 'ALU_AC',
    netName: `ALU-T${k} (Trit ${k} ALU↔AC/DR/STI) -> BB3:H${drCol} to BB4:I${stiCol}/I${aluCol} to BB3:H${acCol}`,
    colorName: k % 2 === 0 ? 'Mor' : 'Turuncu',
    colorHex: k % 2 === 0 ? '#7c3aed' : '#ea580c',
    thickness: 2.1,
    busTritIndex: k,
    segments: [
      {
        from: { board: 'BB3', col: drCol, row: 'H' },
        fromPinLabel: `BB3 ${drIc} DR[${k}] Q Çıkışı (Delik H${drCol})`,
        to: { board: 'BB4', col: stiCol, row: 'I' },
        toPinLabel: `BB4 ${stiIc} STI[${k}] Gate Girişi (Delik I${stiCol})`,
        routingMode: 'horizontal-duct',
        ductY,
      },
      {
        from: { board: 'BB4', col: stiCol, row: 'G' },
        fromPinLabel: `BB4 ${stiIc} STI[${k}] 10kΩ Çıkış Düğümü (Delik G${stiCol})`,
        to: { board: 'BB4', col: aluCol, row: 'I' },
        toPinLabel: `BB4 ${aluIc} ALU[${k}] B/STI Girişi (Delik I${aluCol})`,
        routingMode: 'local-channel',
        localOffsetPx: -9 - (k % 3) * 3,
      },
      {
        from: { board: 'BB4', col: aluCol, row: 'H' },
        fromPinLabel: `BB4 ${aluIc} ALU[${k}] SUM/MUL Çıkışı (Delik H${aluCol})`,
        to: { board: 'BB3', col: acCol, row: 'H' },
        toPinLabel: `BB3 ${acIc} AC[${k}] Sonuç Girişi (Delik H${acCol})`,
        routingMode: 'horizontal-duct',
        ductY: ductY + 2,
      },
    ],
    functionDesc: `Trit ${k} (T${k}) Tam Donanım ALU Döngüsü: DR[${k}] (H${drCol}) → STI[${k}] Evirici (I${stiCol}) → ALU[${k}] Toplayıcı/Çarpıcı (I${aluCol}) → AC[${k}] Akümülatör Girişi (H${acCol}).`,
  };
});

export const RACK_WIRES: RackWireSpec[] = [
  // ============================================================================
  // 1. POWER DISTRIBUTION BRIDGES (Panolardan Panolara +5V, 0V GND, -5V Köprüleri)
  // ============================================================================
  {
    id: 'PWR-01',
    stepNum: 1,
    category: 'POWER',
    netName: '+5.0V VDD Üst Pano Köprüsü (BB1:TOP_POS63 → BB2:TOP_POS1)',
    colorName: 'Kırmızı',
    colorHex: '#e11d48',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB1', col: 63, row: 'TOP_POS' },
        fromPinLabel: 'BB1 Üst Kırmızı Ray (+5V, Sütun 63)',
        to: { board: 'BB2', col: 1, row: 'TOP_POS' },
        toPinLabel: 'BB2 Üst Kırmızı Ray (+5V, Sütun 1)',
        routingMode: 'direct-ortho',
      },
    ],
    functionDesc:
      'Breadboard #1 ana +5.0V VDD rayını Breadboard #2 üst +5.0V rayına doğrudan yatay köprüler.',
  },
  {
    id: 'PWR-02',
    stepNum: 2,
    category: 'POWER',
    netName: '0.0V GND Şase Üst Pano Köprüsü (BB1:TOP_GND63 → BB2:TOP_GND1)',
    colorName: 'Antrasit',
    colorHex: '#334155',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB1', col: 63, row: 'TOP_GND' },
        fromPinLabel: 'BB1 Üst Siyah Ray (0V GND, Sütun 63)',
        to: { board: 'BB2', col: 1, row: 'TOP_GND' },
        toPinLabel: 'BB2 Üst Siyah Ray (0V GND, Sütun 1)',
        routingMode: 'direct-ortho',
      },
    ],
    functionDesc:
      'Breadboard #1 0V ortak şase (GND) referansını Breadboard #2 şase rayına yatay bağlar.',
  },
  {
    id: 'PWR-03',
    stepNum: 3,
    category: 'POWER',
    netName: '-5.0V VEE/VSS Negatif Üst Pano Köprüsü (BB1:BOT_NEG63 → BB2:BOT_NEG1)',
    colorName: 'Mavi',
    colorHex: '#2563eb',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB1', col: 63, row: 'BOT_NEG' },
        fromPinLabel: 'BB1 Alt Mavi Ray (-5V VEE, Sütun 63)',
        to: { board: 'BB2', col: 1, row: 'BOT_NEG' },
        toPinLabel: 'BB2 Alt Mavi Ray (-5V VEE, Sütun 1)',
        routingMode: 'direct-ortho',
      },
    ],
    functionDesc:
      'Breadboard #1 -5.0V negatif besleme rayını Breadboard #2 alt mavi rayına köprüler.',
  },
  {
    id: 'PWR-04',
    stepNum: 4,
    category: 'POWER',
    netName: '+5.0V VDD Sol Dikey Kanal Köprüsü (BB1:BOT_POS2 → BB3:TOP_POS2)',
    colorName: 'Kırmızı',
    colorHex: '#e11d48',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB1', col: 2, row: 'BOT_POS' },
        fromPinLabel: 'BB1 Alt Kırmızı Ray (+5V, Sütun 2)',
        to: { board: 'BB3', col: 2, row: 'TOP_POS' },
        toPinLabel: 'BB3 Üst Kırmızı Ray (+5V, Sütun 2)',
        routingMode: 'vertical-duct',
        ductX: 36,
      },
    ],
    functionDesc:
      'Sol dikey güç kanalından (X=36) 90° açıyla inerek Pano #1 +5V hattını Pano #3 +5V rayına bağlar.',
  },
  {
    id: 'PWR-05',
    stepNum: 5,
    category: 'POWER',
    netName: '0.0V GND Sol Dikey Şase Köprüsü (BB1:TOP_GND1 → BB3:TOP_GND1)',
    colorName: 'Antrasit',
    colorHex: '#334155',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB1', col: 1, row: 'TOP_GND' },
        fromPinLabel: 'BB1 Üst Siyah Ray (0V GND, Sütun 1)',
        to: { board: 'BB3', col: 1, row: 'TOP_GND' },
        toPinLabel: 'BB3 Üst Siyah Ray (0V GND, Sütun 1)',
        routingMode: 'vertical-duct',
        ductX: 26,
      },
    ],
    functionDesc:
      'Sol dikey güç kanalından (X=26) 90° açıyla inerek Pano #1 ile Pano #3 arasında 0V GND sürekliliği sağlar.',
  },
  {
    id: 'PWR-06',
    stepNum: 6,
    category: 'POWER',
    netName: '-5.0V VEE/VSS Sol Dikey Kanal Köprüsü (BB1:BOT_NEG3 → BB3:BOT_NEG3)',
    colorName: 'Mavi',
    colorHex: '#2563eb',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB1', col: 3, row: 'BOT_NEG' },
        fromPinLabel: 'BB1 Alt Mavi Ray (-5V VEE, Sütun 3)',
        to: { board: 'BB3', col: 3, row: 'BOT_NEG' },
        toPinLabel: 'BB3 Alt Mavi Ray (-5V VEE, Sütun 3)',
        routingMode: 'vertical-duct',
        ductX: 16,
      },
    ],
    functionDesc:
      'Sol dikey güç kanalından (X=16) 90° açıyla inerek Pano #1 -5.0V rayını Pano #3 alt mavi rayına taşır.',
  },
  {
    id: 'PWR-07',
    stepNum: 7,
    category: 'POWER',
    netName: '+5.0V VDD Alt Pano Köprüsü (BB3:TOP_POS63 → BB4:TOP_POS1)',
    colorName: 'Kırmızı',
    colorHex: '#e11d48',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB3', col: 63, row: 'TOP_POS' },
        fromPinLabel: 'BB3 Üst Kırmızı Ray (+5V, Sütun 63)',
        to: { board: 'BB4', col: 1, row: 'TOP_POS' },
        toPinLabel: 'BB4 Üst Kırmızı Ray (+5V, Sütun 1)',
        routingMode: 'direct-ortho',
      },
    ],
    functionDesc:
      'Breadboard #3 +5.0V VDD beslemesini Breadboard #4 (9-Trit ALU & STI katı) +5V rayına yatay aktarır.',
  },
  {
    id: 'PWR-08',
    stepNum: 8,
    category: 'POWER',
    netName: '0.0V GND Şase Alt Pano Köprüsü (BB3:TOP_GND63 → BB4:TOP_GND1)',
    colorName: 'Antrasit',
    colorHex: '#334155',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB3', col: 63, row: 'TOP_GND' },
        fromPinLabel: 'BB3 Üst Siyah Ray (0V GND, Sütun 63)',
        to: { board: 'BB4', col: 1, row: 'TOP_GND' },
        toPinLabel: 'BB4 Üst Siyah Ray (0V GND, Sütun 1)',
        routingMode: 'direct-ortho',
      },
    ],
    functionDesc: 'Breadboard #3 0V şase hattını Breadboard #4 0V GND rayına yatay bağlar.',
  },
  {
    id: 'PWR-09',
    stepNum: 9,
    category: 'POWER',
    netName: '-5.0V VEE/VSS Negatif Alt Pano Köprüsü (BB3:BOT_NEG63 → BB4:BOT_NEG1)',
    colorName: 'Mavi',
    colorHex: '#2563eb',
    thickness: 3.4,
    segments: [
      {
        from: { board: 'BB3', col: 63, row: 'BOT_NEG' },
        fromPinLabel: 'BB3 Alt Mavi Ray (-5V VEE, Sütun 63)',
        to: { board: 'BB4', col: 1, row: 'BOT_NEG' },
        toPinLabel: 'BB4 Alt Mavi Ray (-5V VEE, Sütun 1)',
        routingMode: 'direct-ortho',
      },
    ],
    functionDesc:
      'Breadboard #3 -5.0V negatif beslemesini Breadboard #4 CD4007 VSS ve CD4053 VEE rayına taşır.',
  },

  // ============================================================================
  // 2. FULL 9-TRIT COMMON BUS RIBBON HARNESS (BUS-00 .. BUS-08)
  // ============================================================================
  ...GENERATED_BUS_WIRES,

  // ============================================================================
  // 3. INTER-BOARD CONTROL & CLOCK BRIDGES (Orthogonal Duct Lanes Y=686..720)
  // ============================================================================
  {
    id: 'CTL-01',
    stepNum: 19,
    category: 'CONTROL',
    netName: 'CLK_MASTER Sistem Saat Dağıtım Hattı (BB1:B4 → BB2:J6 & BB3:G5)',
    colorName: 'Amber',
    colorHex: '#d97706',
    thickness: 2.8,
    segments: [
      {
        from: { board: 'BB1', col: 4, row: 'B' },
        fromPinLabel: 'BB1 U1 NE555 Pin 3 (CLK OUT - Delik B4)',
        to: { board: 'BB2', col: 6, row: 'J' },
        toPinLabel: 'BB2 U6..U8 PC/AR/SP Saat Girişi (Delik J6)',
        routingMode: 'horizontal-duct',
        ductY: 686,
      },
      {
        from: { board: 'BB1', col: 4, row: 'A' },
        fromPinLabel: 'BB1 U1 NE555 Pin 3 (CLK OUT - Delik A4)',
        to: { board: 'BB3', col: 5, row: 'G' },
        toPinLabel: 'BB3 U10..U15 9-Trit AC & DR Saat Girişi (Delik G5)',
        routingMode: 'horizontal-duct',
        ductY: 686,
      },
    ],
    functionDesc:
      'Pano #1 NE555P osilatöründen çıkan ana saat darbesini orta kontrol kanalı (Y=686) üzerinden Pano #2 ve Pano #3’teki tüm yazaçlara dağıtır.',
  },
  {
    id: 'CTL-02',
    stepNum: 20,
    category: 'CONTROL',
    netName: 'LD_AR & LD_SP Adres/Yığın Yükleme Köprüsü (BB1:A24 → BB2:A18 & A28)',
    colorName: 'Mor',
    colorHex: '#7c3aed',
    segments: [
      {
        from: { board: 'BB1', col: 24, row: 'A' },
        fromPinLabel: 'BB1 U3 T0/T2/PSH/POP Decoder Çıkışı (Delik A24)',
        to: { board: 'BB2', col: 18, row: 'A' },
        toPinLabel: 'BB2 U7 AR & U8 SP Latch Pin 11 (Delik A18)',
        routingMode: 'horizontal-duct',
        ductY: 691,
      },
    ],
    functionDesc:
      'T0 (AR <- PC), T2 (AR <- IR[0..3]) ve PSH/POP mikroişlemlerinde Pano #2 üzerindeki AR ve SP yazaçlarına yazma/güncelleme izni verir.',
  },
  {
    id: 'CTL-03',
    stepNum: 21,
    category: 'CONTROL',
    netName: 'LD_PC & INR_PC Program Sayacı Kontrol Köprüsü (BB1:A26 → BB2:A8)',
    colorName: 'Mor',
    colorHex: '#7c3aed',
    segments: [
      {
        from: { board: 'BB1', col: 26, row: 'A' },
        fromPinLabel: 'BB1 U3 T1/BUN/BSA Decoder (Delik A26)',
        to: { board: 'BB2', col: 8, row: 'A' },
        toPinLabel: 'BB2 U6 PC Latch Pin 11 (LD_PC - Delik A8)',
        routingMode: 'horizontal-duct',
        ductY: 696,
      },
    ],
    functionDesc:
      'T1 (PC <- PC + 1) ve BUN/BSA dallanma buyruklarında Pano #2 üzerindeki 4-trit PC sayacını günceller.',
  },
  {
    id: 'CTL-04',
    stepNum: 22,
    category: 'CONTROL',
    netName: 'BUS_SEL (S2,S1,S0) 9-Trit Ortak Veri Yolu MUX Seçici (BB1:A29 → BB2:J44 & J54)',
    colorName: 'Turuncu',
    colorHex: '#ea580c',
    segments: [
      {
        from: { board: 'BB1', col: 29, row: 'A' },
        fromPinLabel: 'BB1 U3 Kontrol Birimi MUX Seçici (Delik A29)',
        to: { board: 'BB2', col: 44, row: 'J' },
        toPinLabel: 'BB2 U9A/U9B 9-Trit Bus MUX Pin 9/10/11 (Delik J44)',
        routingMode: 'horizontal-duct',
        ductY: 701,
      },
    ],
    functionDesc:
      'Ortak Veri Yoluna (BUS[0..8]) hangi 9-tritlik kaynağın çıkacağını seçen kontrol hattı.',
  },
  {
    id: 'CTL-05',
    stepNum: 23,
    category: 'CONTROL',
    netName: 'LD_AC 9-Trit Akümülatör (U10..U12) Yükleme Köprüsü (BB1:A25 → BB3:G8/G18/G28)',
    colorName: 'Mor',
    colorHex: '#7c3aed',
    segments: [
      {
        from: { board: 'BB1', col: 25, row: 'A' },
        fromPinLabel: 'BB1 U3 ADD/SUB/MUL/LDA/CMA/POP Kontrol Çıkışı (Delik A25)',
        to: { board: 'BB3', col: 8, row: 'G' },
        toPinLabel: 'BB3 U10..U12 AC[0..8] Latch Pin 11 (LD_AC - Delik G8)',
        routingMode: 'horizontal-duct',
        ductY: 706,
      },
    ],
    functionDesc:
      'ADD, SUB, MUL, LDA, CMA ve POP buyruklarında Pano #3 üzerindeki U10, U11 ve U12 (AC[0..8]) entegrelerine eşzamanlı yükleme yaptırır.',
  },
  {
    id: 'CTL-06',
    stepNum: 24,
    category: 'CONTROL',
    netName: 'LD_DR 9-Trit Veri Yazacı (U13..U15) Yükleme Köprüsü (BB1:A28 → BB3:G39/G49/G59)',
    colorName: 'Turuncu',
    colorHex: '#ea580c',
    segments: [
      {
        from: { board: 'BB1', col: 28, row: 'A' },
        fromPinLabel: 'BB1 U3 T4 Bellek Okuma Kontrol Çıkışı (Delik A28)',
        to: { board: 'BB3', col: 39, row: 'G' },
        toPinLabel: 'BB3 U13..U15 DR[0..8] Latch Pin 11 (LD_DR - Delik G39)',
        routingMode: 'horizontal-duct',
        ductY: 711,
      },
    ],
    functionDesc:
      'Bellekten okunan 9-tritlik işlenenin (DR <- M[AR]) Pano #3 üzerindeki U13, U14 ve U15 (DR[0..8]) entegrelerine yazılmasını sağlar.',
  },
  {
    id: 'CTL-07',
    stepNum: 25,
    category: 'CONTROL',
    netName: 'ALU_SUB_MUL_CMA (9-Trit STI & MUL Mod Seçimi: BB1:A36 → BB4:G30)',
    colorName: 'Turuncu',
    colorHex: '#ea580c',
    segments: [
      {
        from: { board: 'BB1', col: 36, row: 'A' },
        fromPinLabel: 'BB1 U4 Kontrol STI/SUB/MUL Seçici (Delik A36)',
        to: { board: 'BB4', col: 30, row: 'G' },
        toPinLabel: 'BB4 U19..U22 ALU/MUL Pin 11 (Mod Seçimi - Delik G30)',
        routingMode: 'horizontal-duct',
        ductY: 715,
      },
    ],
    functionDesc:
      'SUB (AC + STI(DR)), MUL (AC * DR) ve CMA (STI(AC)) buyruklarında Pano #4 üzerindeki U16..U18 STI ve U19..U22 ALU/MUL katlarını yönlendirir.',
  },
  {
    id: 'CTL-08',
    stepNum: 26,
    category: 'CONTROL',
    netName: 'ALU_COUT_TO_E (T8 Nihai Elde Çıkışı: BB4:J61 → BB1:A45)',
    colorName: 'Amber',
    colorHex: '#d97706',
    segments: [
      {
        from: { board: 'BB4', col: 61, row: 'J' },
        fromPinLabel: 'BB4 U22 ALU[8]/MUL Sonuç Elde Çıkışı (Cout Pin 4 - Delik J61)',
        to: { board: 'BB1', col: 45, row: 'A' },
        toPinLabel: 'BB1 U5 E (Elde) Flip-Flop Girişi (Delik A45)',
        routingMode: 'horizontal-duct',
        ductY: 719,
      },
    ],
    functionDesc:
      'Pano #4 9-Trit Tam Toplayıcı / Çarpıcı dizisinden çıkan T8 nihai elde tritini (-1, 0, +1) Pano #1 E flip-flobuna geri taşır.',
  },

  // ============================================================================
  // 4. FULL 9-TRIT ALU <-> AC / DR / STI DATA BRIDGES (ALU-T0 .. ALU-T8)
  // ============================================================================
  ...GENERATED_ALU_9TRIT_WIRES,

  // ============================================================================
  // 5. INTRA-BOARD 9-TRIT RIPPLE-CARRY & HOLD FEEDBACK WIRES
  // ============================================================================
  {
    id: 'INT-01',
    stepNum: 36,
    category: 'INTRA',
    netName: 'BB4 9-Trit Dalgalı Elde Zinciri (Ripple-Carry T0→T1→T2→T3→T4→T5→T6→T7→T8)',
    colorName: 'Amber',
    colorHex: '#d97706',
    thickness: 2.6,
    segments: [
      {
        from: { board: 'BB4', col: 29, row: 'C' },
        fromPinLabel: 'BB4 U19 ALU[0] Cout (Delik C29)',
        to: { board: 'BB4', col: 32, row: 'C' },
        toPinLabel: 'BB4 U19 ALU[1] Cin (Delik C32)',
        routingMode: 'local-channel',
        localOffsetPx: 9,
      },
      {
        from: { board: 'BB4', col: 32, row: 'C' },
        fromPinLabel: 'BB4 U19 ALU[1] Cout (Delik C32)',
        to: { board: 'BB4', col: 35, row: 'C' },
        toPinLabel: 'BB4 U19 ALU[2] Cin (Delik C35)',
        routingMode: 'local-channel',
        localOffsetPx: 12,
      },
      {
        from: { board: 'BB4', col: 35, row: 'C' },
        fromPinLabel: 'BB4 U19 ALU[2] Cout (Delik C35)',
        to: { board: 'BB4', col: 39, row: 'C' },
        toPinLabel: 'BB4 U20 ALU[3] Cin (Delik C39)',
        routingMode: 'local-channel',
        localOffsetPx: 9,
      },
      {
        from: { board: 'BB4', col: 39, row: 'C' },
        fromPinLabel: 'BB4 U20 ALU[3] Cout (Delik C39)',
        to: { board: 'BB4', col: 42, row: 'C' },
        toPinLabel: 'BB4 U20 ALU[4] Cin (Delik C42)',
        routingMode: 'local-channel',
        localOffsetPx: 12,
      },
      {
        from: { board: 'BB4', col: 42, row: 'C' },
        fromPinLabel: 'BB4 U20 ALU[4] Cout (Delik C42)',
        to: { board: 'BB4', col: 45, row: 'C' },
        toPinLabel: 'BB4 U20 ALU[5] Cin (Delik C45)',
        routingMode: 'local-channel',
        localOffsetPx: 9,
      },
      {
        from: { board: 'BB4', col: 45, row: 'C' },
        fromPinLabel: 'BB4 U20 ALU[5] Cout (Delik C45)',
        to: { board: 'BB4', col: 49, row: 'C' },
        toPinLabel: 'BB4 U21 ALU[6] Cin (Delik C49)',
        routingMode: 'local-channel',
        localOffsetPx: 12,
      },
      {
        from: { board: 'BB4', col: 49, row: 'C' },
        fromPinLabel: 'BB4 U21 ALU[6] Cout (Delik C49)',
        to: { board: 'BB4', col: 52, row: 'C' },
        toPinLabel: 'BB4 U21 ALU[7] Cin (Delik C52)',
        routingMode: 'local-channel',
        localOffsetPx: 9,
      },
      {
        from: { board: 'BB4', col: 52, row: 'C' },
        fromPinLabel: 'BB4 U21 ALU[7] Cout (Delik C52)',
        to: { board: 'BB4', col: 55, row: 'C' },
        toPinLabel: 'BB4 U21 ALU[8] Cin (Delik C55)',
        routingMode: 'local-channel',
        localOffsetPx: 12,
      },
      {
        from: { board: 'BB4', col: 55, row: 'C' },
        fromPinLabel: 'BB4 U21 ALU[8] Cout (Delik C55)',
        to: { board: 'BB4', col: 61, row: 'C' },
        toPinLabel: 'BB4 U22 COUT(E) Çıkışı (Delik C61)',
        routingMode: 'local-channel',
        localOffsetPx: 9,
      },
    ],
    functionDesc:
      'Pano #4 üzerindeki 9-Trit Tam Toplayıcı dizisinde T0 basamağından T8 basamağına kadar tüm 9 tritin dalgalı elde (Ripple-Carry: C0→C1→C2→C3→C4→C5→C6→C7→C8→E) zincirini kurar.',
  },
  {
    id: 'INT-02',
    stepNum: 37,
    category: 'INTRA',
    netName: 'BB3 9-Trit AC (U10..U12) & 9-Trit DR (U13..U15) Trit-Flop Hold Geri Besleme Köprüleri',
    colorName: 'Mor',
    colorHex: '#7c3aed',
    segments: [
      ...BB3_AC_COLS.map((col, idx) => ({
        from: { board: 'BB3' as BoardId, col: col - 1, row: 'E' as const },
        fromPinLabel: `BB3 AC[${idx}] Q Çıkışı (Delik E${col - 1})`,
        to: { board: 'BB3' as BoardId, col, row: 'E' as const },
        toPinLabel: `BB3 AC[${idx}] Hold Girişi (Delik E${col})`,
        routingMode: 'local-channel' as const,
        localOffsetPx: 8,
      })),
      ...BB3_DR_COLS.map((col, idx) => ({
        from: { board: 'BB3' as BoardId, col: col - 1, row: 'E' as const },
        fromPinLabel: `BB3 DR[${idx}] Q Çıkışı (Delik E${col - 1})`,
        to: { board: 'BB3' as BoardId, col, row: 'E' as const },
        toPinLabel: `BB3 DR[${idx}] Hold Girişi (Delik E${col})`,
        routingMode: 'local-channel' as const,
        localOffsetPx: 8,
      })),
    ],
    functionDesc:
      'Pano #3 üzerindeki 9-trit AC (U10, U11, U12) ve 9-trit DR (U13, U14, U15) CD4053BE yazaçlarının 18 kanalının tamamında saat darbesi yokken trit voltajını (-5V/0V/+5V) kilitleyen geri besleme köprüleri.',
  },
];
