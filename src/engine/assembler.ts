import {
  ADDR_SIZE,
  MAX_ADDR,
  MAX_WORD,
  MEM_SIZE,
  MIN_ADDR,
  MIN_WORD,
  Trit,
  WORD_SIZE,
  addrToIndex,
  decimalToTrits,
  stringToTrits,
  zeroTrits,
} from './ternary';
import {
  IO_SUB_OPCODES,
  MEMORY_OPCODES,
  REGISTER_SUB_OPCODES,
  REG_IO_OPCODE,
} from './cpu';

export interface AssembledLine {
  lineNumber: number;
  address: number;
  label?: string;
  sourceText: string;
  word: Trit[];
}

export interface AssemblerResult {
  success: boolean;
  memory: Trit[][];
  startPc: number;
  lines: AssembledLine[];
  symbolTable: Record<string, number>;
  errors: string[];
}

/**
 * Encode a 9-trit Mano instruction word from fields:
 * IR[8] = I (0 or +1)
 * IR[7..5] = 3-trit opcode
 * IR[4..0] = 5-trit sub-op or 4-trit address (IR[3..0], with IR[4] = 0)
 */
export function encodeInstructionWord(
  iTrit: Trit,
  opcodeDec: number,
  lowFiveDec: number,
  isFourTritAddress: boolean = true
): Trit[] {
  const word = zeroTrits(WORD_SIZE);
  word[8] = iTrit;
  const opTrits = decimalToTrits(opcodeDec, 3);
  word[5] = opTrits[0];
  word[6] = opTrits[1];
  word[7] = opTrits[2];

  if (isFourTritAddress) {
    const addrTrits = decimalToTrits(lowFiveDec, ADDR_SIZE);
    for (let i = 0; i < ADDR_SIZE; i++) {
      word[i] = addrTrits[i];
    }
    word[4] = 0;
  } else {
    const subTrits = decimalToTrits(lowFiveDec, 5);
    for (let i = 0; i < 5; i++) {
      word[i] = subTrits[i];
    }
  }

  return word;
}

/**
 * Two-Pass Balanced Ternary Mano Assembler
 */
export function assembleProgram(source: string): AssemblerResult {
  const memory: Trit[][] = Array.from({ length: MEM_SIZE }, () => zeroTrits(WORD_SIZE));
  const symbolTable: Record<string, number> = {};
  const errors: string[] = [];
  const assembledLines: AssembledLine[] = [];

  const rawLines = source.split(/\r?\n/);

  interface ParsedStatement {
    lineNumber: number;
    rawText: string;
    label?: string;
    mnemonic: string;
    operandRaw: string;
    address: number;
  }

  const statements: ParsedStatement[] = [];
  let lc = 0; // Location Counter (default 0)
  let startPc: number | null = null;

  // PASS 1: Build Symbol Table and assign addresses
  for (let i = 0; i < rawLines.length; i++) {
    const lineNum = i + 1;
    // Strip comments (;, //, or #)
    const cleanLine = rawLines[i].replace(/(;|\/\/|#).*$/, '').trim();
    if (!cleanLine) continue;

    let label: string | undefined;
    let rest = cleanLine;

    // Check for label separated by comma (Mano style: "LOOP, ADD X") or colon ("LOOP: ADD X")
    const labelMatch = rest.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*[,:]\s*(.*)$/);
    if (labelMatch) {
      label = labelMatch[1].toUpperCase();
      rest = labelMatch[2].trim();
      if (symbolTable[label] !== undefined) {
        errors.push(`Satır ${lineNum}: Yinelenen etiket (Label) "${label}".`);
      } else {
        symbolTable[label] = lc;
      }
    }

    if (!rest) continue;

    const tokens = rest.split(/\s+/);
    const mnemonic = tokens[0].toUpperCase();
    const operandRaw = tokens.slice(1).join(' ').trim();

    if (mnemonic === 'ORG') {
      const orgVal = Number(operandRaw);
      if (Number.isNaN(orgVal) || orgVal < MIN_ADDR || orgVal > MAX_ADDR) {
        errors.push(
          `Satır ${lineNum}: Geçersiz ORG adresi "${operandRaw}" (${MIN_ADDR} ile +${MAX_ADDR} arasında olmalı).`
        );
      } else {
        lc = Math.trunc(orgVal);
        if (startPc === null) startPc = lc;
      }
      continue;
    }

    if (mnemonic === 'END') {
      break;
    }

    if (startPc === null) {
      startPc = lc;
    }

    if (lc < MIN_ADDR || lc > MAX_ADDR) {
      errors.push(`Satır ${lineNum}: Adres taşması (${lc}). Bellek aralığı ${MIN_ADDR}..+${MAX_ADDR}.`);
      break;
    }

    statements.push({
      lineNumber: lineNum,
      rawText: cleanLine,
      label,
      mnemonic,
      operandRaw,
      address: lc,
    });

    lc += 1;
  }

  // PASS 2: Generate 9-Trit Machine Code
  for (const stmt of statements) {
    const { lineNumber, rawText, label, mnemonic, operandRaw, address } = stmt;
    let word = zeroTrits(WORD_SIZE);

    if (mnemonic === 'DEC') {
      const val = Number(operandRaw);
      if (Number.isNaN(val) || val < MIN_WORD || val > MAX_WORD) {
        errors.push(
          `Satır ${lineNumber}: Geçersiz DEC sabiti "${operandRaw}" (${MIN_WORD}..+${MAX_WORD}).`
        );
      } else {
        word = decimalToTrits(Math.trunc(val), WORD_SIZE);
      }
    } else if (mnemonic === 'TRIT') {
      word = stringToTrits(operandRaw, WORD_SIZE);
    } else if (MEMORY_OPCODES[mnemonic] !== undefined) {
      const opcodeDec = MEMORY_OPCODES[mnemonic];
      let isIndirect = false;
      let targetToken = operandRaw;

      // Support "LDA 10 I", "BUN PTR I", or "LDA @10"
      const parts = operandRaw.split(/\s+/).filter(Boolean);
      if (parts.length >= 2 && parts[parts.length - 1].toUpperCase() === 'I') {
        isIndirect = true;
        targetToken = parts.slice(0, -1).join('');
      } else if (targetToken.startsWith('@')) {
        isIndirect = true;
        targetToken = targetToken.slice(1).trim();
      }

      let targetAddr = 0;
      const upperTarget = targetToken.toUpperCase();
      if (symbolTable[upperTarget] !== undefined) {
        targetAddr = symbolTable[upperTarget];
      } else {
        const parsedNum = Number(targetToken);
        if (!targetToken || Number.isNaN(parsedNum)) {
          errors.push(`Satır ${lineNumber}: Tanımsız sembol veya geçersiz adres "${targetToken}".`);
        } else if (parsedNum < MIN_ADDR || parsedNum > MAX_ADDR) {
          errors.push(
            `Satır ${lineNumber}: Adres "${parsedNum}" 4-Trit sınırları (${MIN_ADDR}..+${MAX_ADDR}) dışında.`
          );
        } else {
          targetAddr = Math.trunc(parsedNum);
        }
      }

      word = encodeInstructionWord(isIndirect ? 1 : 0, opcodeDec, targetAddr, true);
    } else if (REGISTER_SUB_OPCODES[mnemonic] !== undefined || mnemonic === 'PUSH') {
      const subCode = mnemonic === 'PUSH' ? REGISTER_SUB_OPCODES.PSH : REGISTER_SUB_OPCODES[mnemonic];
      word = encodeInstructionWord(0, REG_IO_OPCODE, subCode, false);
    } else if (IO_SUB_OPCODES[mnemonic] !== undefined) {
      const subCode = IO_SUB_OPCODES[mnemonic];
      word = encodeInstructionWord(1, REG_IO_OPCODE, subCode, false);
    } else {
      errors.push(`Satır ${lineNumber}: Bilinmeyen buyruk (Mnemonic) "${mnemonic}".`);
    }

    const memIndex = addrToIndex(address);
    memory[memIndex] = word;
    assembledLines.push({
      lineNumber,
      address,
      label,
      sourceText: rawText,
      word,
    });
  }

  return {
    success: errors.length === 0,
    memory,
    startPc: startPc ?? 0,
    lines: assembledLines,
    symbolTable,
    errors,
  };
}
