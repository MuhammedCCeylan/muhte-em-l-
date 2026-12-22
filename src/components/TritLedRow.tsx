import React from 'react';
import { Trit, getTritInfo } from '../engine/ternary';

interface TritLedRowProps {
  trits: readonly Trit[];
  onToggleTrit?: (tritIndex: number) => void;
  size?: 'sm' | 'md' | 'lg';
  showIndices?: boolean;
  notation?: 'plusminus' | 'T01';
  highlightRange?: [number, number]; // e.g., [5, 7] for opcode
}

export const TritLedRow: React.FC<TritLedRowProps> = ({
  trits,
  onToggleTrit,
  size = 'md',
  showIndices = false,
  notation = 'plusminus',
  highlightRange,
}) => {
  // Render MSB (length - 1) on the left down to LSB (0) on the right
  const indices: number[] = [];
  for (let i = trits.length - 1; i >= 0; i--) {
    indices.push(i);
  }

  const sizeClasses = {
    sm: 'w-5 h-5 text-[10px]',
    md: 'w-6 h-6 text-xs',
    lg: 'w-7 h-7 text-xs',
  }[size];

  return (
    <div className="inline-flex items-center gap-1 select-none" role="group" aria-label="Trit dizisi">
      {indices.map((idx) => {
        const t = trits[idx];
        const info = getTritInfo(t);
        const symbol = notation === 'plusminus' ? info.symbolPlusMinus : info.symbolT01;

        const isHighlighted =
          highlightRange && idx >= highlightRange[0] && idx <= highlightRange[1];

        let ledStyle = '';
        if (t === 1) {
          // +1 / +5V: Saturated Clean Emerald Green (#059669)
          ledStyle =
            'bg-[#059669] border-emerald-700 text-white shadow-xs';
        } else if (t === -1) {
          // -1 / -5V: Crisp Coral Red (#e11d48)
          ledStyle =
            'bg-[#e11d48] border-rose-700 text-white shadow-xs';
        } else {
          // 0 / 0V: Clean Neutral Gray (#94a3b8)
          ledStyle = 'bg-slate-100 border-slate-300 text-slate-600';
        }

        return (
          <div key={idx} className="flex flex-col items-center">
            {showIndices && (
              <span
                className={`text-[9px] font-mono leading-none mb-0.5 ${
                  isHighlighted ? 'text-amber-700 font-bold' : 'text-slate-400'
                }`}
              >
                T{idx}
              </span>
            )}
            <button
              type="button"
              disabled={!onToggleTrit}
              onClick={() => onToggleTrit?.(idx)}
              aria-label={`Trit ${idx}: ${info.ledLabel} (${info.voltage})`}
              className={`trit-led rounded-full border font-mono font-bold flex items-center justify-center transition-all duration-150 ${sizeClasses} ${ledStyle} ${
                onToggleTrit
                  ? 'cursor-pointer hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-600/40'
                  : 'cursor-default'
              }`}
            >
              {symbol}
            </button>
          </div>
        );
      })}
    </div>
  );
};
