import React from 'react';
import { Trit, tritsToDecimal, tritsToString } from '../engine/ternary';
import { TritLedRow } from './TritLedRow';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';

interface RegisterCardProps {
  name: string;
  fullName: string;
  trits: readonly Trit[];
  busCode?: string; // e.g. "S = 0+-"
  hasLD?: boolean;
  hasINR?: boolean;
  hasDEC?: boolean;
  hasCLR?: boolean;
  activeLD?: boolean;
  activeINR?: boolean;
  activeDEC?: boolean;
  activeCLR?: boolean;
  isBusSource?: boolean;
  isBusTarget?: boolean;
  presentationFocus?: boolean;
  notation?: 'plusminus' | 'T01';
  showDigitalDisplay?: boolean;
  extraBadge?: string;
  onToggleTrit?: (tritIndex: number) => void;
}

export const RegisterCard: React.FC<RegisterCardProps> = ({
  name,
  fullName,
  trits,
  busCode,
  hasLD = true,
  hasINR = true,
  hasDEC = false,
  hasCLR = true,
  activeLD = false,
  activeINR = false,
  activeDEC = false,
  activeCLR = false,
  isBusSource = false,
  isBusTarget = false,
  presentationFocus = false,
  notation = 'plusminus',
  showDigitalDisplay = false,
  extraBadge,
  onToggleTrit,
}) => {
  const decVal = tritsToDecimal(trits);
  const formattedDec = decVal > 0 ? `+${decVal}` : `${decVal}`;
  const tritStr = tritsToString(trits, notation, '');

  // Format 4-digit 7-segment string (e.g. "+025", "-015", " 000")
  const absStr = String(Math.abs(decVal)).padStart(3, '0');
  const sevenSegStr = decVal > 0 ? `+${absStr}` : decVal < 0 ? `-${absStr}` : ` ${absStr}`;

  const isActive =
    isBusSource || isBusTarget || activeLD || activeINR || activeDEC || activeCLR;

  let containerStyle = 'border-slate-200 bg-white shadow-xs';
  if (isBusSource && isBusTarget) {
    containerStyle =
      'border-amber-500 bg-amber-50/50 shadow-md ring-2 ring-amber-500/20';
  } else if (isBusSource) {
    containerStyle =
      'border-sky-500 bg-sky-50/40 shadow-md ring-2 ring-sky-500/20';
  } else if (isBusTarget) {
    containerStyle =
      'border-[#059669] bg-emerald-50/40 shadow-md ring-2 ring-emerald-600/20';
  } else if (activeINR || activeDEC || activeCLR || activeLD) {
    containerStyle =
      'border-amber-500 bg-amber-50/40 shadow-sm ring-1 ring-amber-500/20';
  } else if (presentationFocus) {
    containerStyle = 'border-slate-200/80 bg-white/70 opacity-65 hover:opacity-100';
  }

  return (
    <article
      aria-label={`${name} Yazacı (${fullName})`}
      className={`rounded-xl border p-3.5 transition-all duration-200 flex flex-col justify-between gap-2.5 ${containerStyle}`}
    >
      {/* Top Row: Register Name & Control Lines (LD, INR, DEC, CLR) */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`font-mono font-extrabold text-sm tracking-tight px-2 py-0.5 rounded-md border ${
                isActive
                  ? 'bg-emerald-50 text-[#059669] border-emerald-300'
                  : 'bg-slate-100 text-slate-900 border-slate-200'
              }`}
            >
              {name}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              ({trits.length}-Trit)
            </span>
            {busCode && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                MUX: {busCode}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">{fullName}</p>
        </div>

        {/* Control Signal Lamps: LD, INR, DEC, CLR */}
        <div className="flex items-center gap-1" aria-label={`${name} kontrol sinyalleri`}>
          {hasLD && (
            <span
              className={`ctrl-pill px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border transition-all ${
                activeLD
                  ? 'bg-[#059669] text-white border-emerald-700 shadow-xs'
                  : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              LD{activeLD ? '●' : ''}
            </span>
          )}
          {hasINR && (
            <span
              className={`ctrl-pill px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border transition-all ${
                activeINR
                  ? 'bg-[#d97706] text-white border-amber-700 shadow-xs'
                  : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              INR{activeINR ? '▲' : ''}
            </span>
          )}
          {hasDEC && (
            <span
              className={`ctrl-pill px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border transition-all ${
                activeDEC
                  ? 'bg-[#e11d48] text-white border-rose-700 shadow-xs'
                  : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              DEC{activeDEC ? '▼' : ''}
            </span>
          )}
          {hasCLR && (
            <span
              className={`ctrl-pill px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border transition-all ${
                activeCLR
                  ? 'bg-[#e11d48] text-white border-rose-700 shadow-xs'
                  : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              CLR{activeCLR ? '×' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Middle Row: Dual-Color LEDs (Red: -1/-5V, Gray: 0/0V, Green: +1/+5V) + Optional 4-Digit 7-Segment Display */}
      <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-lg px-2.5 py-2 border border-slate-200 overflow-x-auto">
        <TritLedRow
          trits={trits}
          size="md"
          showIndices={true}
          notation={notation}
          highlightRange={name === 'IR' ? [5, 7] : undefined}
          onToggleTrit={onToggleTrit}
        />

        {/* Decimal & 4-Digit 7-Segment Digital Readout */}
        <div className="flex items-center gap-2 shrink-0 pl-2 border-l border-slate-200">
          {showDigitalDisplay && (
            <div
              aria-label={`${name} 4 Haneli 7-Segment Onluk Gösterge`}
              className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 shadow-inner flex flex-col items-end"
            >
              <span className="text-[8px] font-mono uppercase tracking-wider text-slate-400 leading-none">
                7-SEG ONLUK
              </span>
              <span
                className={`font-mono text-sm font-extrabold tracking-widest leading-tight mt-0.5 ${
                  decVal > 0
                    ? 'text-emerald-400'
                    : decVal < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
                }`}
              >
                {sevenSegStr}
              </span>
            </div>
          )}

          <div className="flex flex-col items-end">
            <span
              className={`font-mono text-base font-extrabold tracking-tight ${
                decVal > 0
                  ? 'text-[#059669]'
                  : decVal < 0
                  ? 'text-[#e11d48]'
                  : 'text-slate-600'
              }`}
            >
              {formattedDec}
              <sub className="text-[9px] text-slate-400 ml-0.5 font-normal">10</sub>
            </span>
            <span className="font-mono text-[10px] text-slate-500 tracking-wider">
              {tritStr}
              <sub className="text-[8px] text-slate-400 ml-0.5">3</sub>
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Bus Activity & Extra Badge */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono min-h-[20px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isBusSource && (
            <span className="bus-active-badge inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-bold">
              <ArrowUpFromLine className="w-3 h-3" aria-hidden="true" />
              VERİ YOLUNA ÇIKIYOR
            </span>
          )}
          {isBusTarget && (
            <span className="bus-active-badge inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-[#059669] border border-emerald-200 font-bold">
              <ArrowDownToLine className="w-3 h-3" aria-hidden="true" />
              VERİ YOLUNDAN YÜKLENİYOR
            </span>
          )}
          {!isBusSource && !isBusTarget && (
            <span className="text-slate-400">Veri yolu: Beklemede</span>
          )}
        </div>

        {extraBadge && (
          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-[190px] font-semibold">
            {extraBadge}
          </span>
        )}
      </div>
    </article>
  );
};
