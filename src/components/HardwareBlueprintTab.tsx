import React, { useState } from 'react';
import {
  NTI,
  PTI,
  STI,
  Trit,
  cycleTrit,
  getTritInfo,
  tMAX,
  tMIN,
  ternaryFullAdder,
  ternaryHalfAdder,
} from '../engine/ternary';
import { Cpu, Zap, CircuitBoard, Layers, CheckCircle2, Sliders } from 'lucide-react';

export const HardwareBlueprintTab: React.FC = () => {
  const [testA, setTestA] = useState<Trit>(1);
  const [testB, setTestB] = useState<Trit>(-1);
  const [testCin, setTestCin] = useState<Trit>(0);
  const [tritFlopStored, setTritFlopStored] = useState<Trit>(0);
  const [clockLoad, setClockLoad] = useState<boolean>(false);

  const infoA = getTritInfo(testA);

  const stiOut = STI(testA);
  const ptiOut = PTI(testA);
  const ntiOut = NTI(testA);
  const minOut = tMIN(testA, testB);
  const maxOut = tMAX(testA, testB);
  const haOut = ternaryHalfAdder(testA, testB);
  const faOut = ternaryFullAdder(testA, testB, testCin);

  const renderVoltageBadge = (t: Trit) => {
    const info = getTritInfo(t);
    const cls =
      t === 1
        ? 'bg-emerald-50 text-[#059669] border-emerald-200'
        : t === -1
        ? 'bg-rose-50 text-[#e11d48] border-rose-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-xs font-bold ${cls}`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            t === 1 ? 'bg-[#059669]' : t === -1 ? 'bg-[#e11d48]' : 'bg-slate-400'
          }`}
        />
        {info.symbolPlusMinus} ({t}) • {info.voltage}
      </span>
    );
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#059669] text-xs font-mono font-bold mb-2">
              <CircuitBoard className="w-3.5 h-3.5" />
              BREADBOARD PROTOTİPLEME & PIN BAĞLANTI KILAVUZU
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">
              CD4007 & CD4053 ile ±5V Dengeli Üçlü (Balanced Ternary) Donanım Rehberi
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
              Simülatörde doğruladığınız Mano Temel Bilgisayar bileşenlerini fiziksel breadboard üzerinde{' '}
              <span className="text-[#059669] font-mono font-bold">CD4007UBE</span> (Tamamlayıcı MOSFET Çifti),{' '}
              <span className="text-sky-700 font-mono font-bold">CD4053BE</span> (Üçlü Analog Çoklayıcı, VEE = -5V destekli) ve{' '}
              <span className="text-[#e11d48] font-mono font-bold">±5V / GND</span> simetrik güç kaynağı ile kurmanız için gereken tüm pin bağlantılarını içerir.
            </p>
          </div>
          <div className="flex flex-col gap-1.5 bg-[#f8fafc] p-3.5 rounded-xl border border-slate-200 shrink-0 font-mono text-xs">
            <div className="text-slate-700 font-bold mb-0.5">Gerilim & LED Standardı:</div>
            <div className="flex items-center gap-2 text-[#059669] font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
              <span>+1 (Sembol +): +5V (VDD) → Zümrüt Yeşili LED</span>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              <span> 0 (Sembol 0):  0V (GND) → Nötr Gri / Sönük</span>
            </div>
            <div className="flex items-center gap-2 text-[#e11d48] font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e11d48]" />
              <span>-1 (Sembol -): -5V (VEE/VSS) → Mercan Kırmızısı LED</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Live Breadboard Gate Tester */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">
              Canlı Breadboard Kapı & Tam Toplayıcı Test Laboratuvarı
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Fiziksel 3-Konumlu SPDT (ON-OFF-ON) Toggle Anahtar Simülasyonu
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Input Switches */}
          <div className="lg:col-span-4 space-y-3 bg-[#f8fafc] p-4 rounded-xl border border-slate-200">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-600 font-bold">
              Giriş Anahtarları (-5V / 0V / +5V)
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-800 font-bold">Giriş A (Vin_A):</span>
              <button
                type="button"
                onClick={() => setTestA(cycleTrit(testA))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              >
                {renderVoltageBadge(testA)}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-800 font-bold">Giriş B (Vin_B):</span>
              <button
                type="button"
                onClick={() => setTestB(cycleTrit(testB))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              >
                {renderVoltageBadge(testB)}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-800 font-bold">Elde Girişi (Cin):</span>
              <button
                type="button"
                onClick={() => setTestCin(cycleTrit(testCin))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              >
                {renderVoltageBadge(testCin)}
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-xs text-amber-800 font-bold">
                  1-Trit Latch (Trit-Flop):
                </div>
                <div className="text-[11px] text-slate-500">
                  Tutulan: {getTritInfo(tritFlopStored).voltage}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTritFlopStored(testA);
                  setClockLoad(true);
                  setTimeout(() => setClockLoad(false), 350);
                }}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold border transition cursor-pointer ${
                  clockLoad
                    ? 'bg-[#059669] text-white border-emerald-700'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                LD Darbesi Ver (D ← A)
              </button>
            </div>
          </div>

          {/* Live Outputs */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Inverters Card */}
            <div className="bg-[#f8fafc] p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-[#059669]">
                CD4007 Eviriciler (Giriş A = {infoA.voltage})
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">STI(A):</span>
                {renderVoltageBadge(stiOut)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">PTI(A):</span>
                {renderVoltageBadge(ptiOut)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">NTI(A):</span>
                {renderVoltageBadge(ntiOut)}
              </div>
              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                {testA === 1 && 'PMOS Kesimde, NMOS İletimde → Çıkış -5V'}
                {testA === -1 && 'PMOS İletimde, NMOS Kesimde → Çıkış +5V'}
                {testA === 0 && 'R1-R2 Gerilim Bölücü Orta Nokta → Çıkış 0V (GND)'}
              </div>
            </div>

            {/* MIN / MAX & Half Adder Card */}
            <div className="bg-[#f8fafc] p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-sky-700">
                CD4053 Yarı Toplayıcı (A + B)
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">HA Sum:</span>
                {renderVoltageBadge(haOut.sum)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">HA Cout:</span>
                {renderVoltageBadge(haOut.cout)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-slate-200">
                <span className="text-slate-600">MIN(A,B):</span>
                {renderVoltageBadge(minOut)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">MAX(A,B):</span>
                {renderVoltageBadge(maxOut)}
              </div>
            </div>

            {/* Full Adder & Trit-Flop Card */}
            <div className="bg-[#f8fafc] p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-[#d97706]">
                Tam Toplayıcı (A + B + Cin)
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">FA Sum:</span>
                {renderVoltageBadge(faOut.sum)}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">FA Cout:</span>
                {renderVoltageBadge(faOut.cout)}
              </div>
              <div className="text-[11px] font-mono text-slate-700 bg-white px-2 py-1 rounded border border-slate-200">
                Denklem: ({testA}) + ({testB}) + ({testCin}) = {testA + testB + testCin} = 3×({faOut.cout}) + ({faOut.sum})
              </div>
              <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-slate-200">
                <span className="text-slate-600">Trit-Flop Q:</span>
                {renderVoltageBadge(tritFlopStored)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Blueprint Grid: 3 Core Hardware Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. STI Gate Blueprint */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-[#059669] border border-emerald-200 font-mono text-xs font-bold">
                DEVRE 1 • CD4007UBE
              </span>
              <Zap className="w-4 h-4 text-[#059669]" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              1. STI Kapısı (Simple Ternary Inverter)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              CD4007 içindeki tamamlayıcı PMOS ve NMOS transistörlerinin Drain uçları arasına iki adet{' '}
              <code className="text-[#059669] font-bold">10kΩ</code> direnç bağlanır ve orta noktası ayrıca{' '}
              <code className="text-[#059669] font-bold">10kΩ</code> ile{' '}
              <code className="text-slate-800 font-bold">0V (GND)</code> hattına referanslanır.
            </p>

            <div
              tabIndex={0}
              role="region"
              aria-label="STI Kapısı CD4007 Pin Bağlantı Tablosu"
              className="table-wrapper rounded-lg border border-slate-200"
            >
              <table className="responsive-stack-table text-left text-xs font-mono">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="p-2 border-b border-slate-200">CD4007 Pin</th>
                    <th className="p-2 border-b border-slate-200">Fonksiyon</th>
                    <th className="p-2 border-b border-slate-200">Breadboard Bağlantısı</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#059669]">Pin 14 (VDD)</th>
                    <td className="p-2">Pozitif Besleme</td>
                    <td className="p-2 text-[#059669] font-semibold">+5V Rayı (Mantık +1)</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#e11d48]">Pin 7 (VSS)</th>
                    <td className="p-2">Negatif Besleme</td>
                    <td className="p-2 text-[#e11d48] font-semibold">-5V Rayı (Mantık -1)</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-sky-700">Pin 6 (Gate)</th>
                    <td className="p-2">Ortak Kapı Girişi</td>
                    <td className="p-2">Vin (-5V / 0V / +5V)</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-slate-800">Pin 13 (PMOS D)</th>
                    <td className="p-2">Üst Evirici Çıkışı</td>
                    <td className="p-2">R1 (10kΩ) üzerinden Vout düğümüne</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-slate-800">Pin 8 (NMOS D)</th>
                    <td className="p-2">Alt Evirici Çıkışı</td>
                    <td className="p-2">R2 (10kΩ) üzerinden Vout düğümüne</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#d97706]">Vout Düğümü</th>
                    <td className="p-2">STI Çıkışı</td>
                    <td className="p-2">R1-R2 orta noktası + Çift Renkli LED</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] font-mono text-slate-500 flex items-center justify-between">
            <span>PTI: Pin 13 doğrudan Vout</span>
            <span>NTI: Pin 8 doğrudan Vout</span>
          </div>
        </div>

        {/* 2. 1-Trit Memory (Trit-Flop) Blueprint */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-mono text-xs font-bold">
                DEVRE 2 • CD4053BE + CD4007
              </span>
              <Layers className="w-4 h-4 text-sky-600" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              2. 1-Trit Hafıza Hücresi (Trit-Flop / D-Latch)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              CD4053 analog çoklayıcısı <code className="text-[#e11d48] font-bold">VEE = -5V</code> pini sayesinde{' '}
              <code className="text-[#059669] font-bold">-5V, 0V, +5V</code> gerilimlerini kayıpsız anahtarlar. Çift STI kapılı geri besleme ile 3-durumlu kararlı bellek oluşturur.
            </p>

            <div
              tabIndex={0}
              role="region"
              aria-label="1-Trit Hafıza CD4053 Pin Bağlantı Tablosu"
              className="table-wrapper rounded-lg border border-slate-200"
            >
              <table className="responsive-stack-table text-left text-xs font-mono">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="p-2 border-b border-slate-200">CD4053 Pin</th>
                    <th className="p-2 border-b border-slate-200">Sembol</th>
                    <th className="p-2 border-b border-slate-200">Breadboard Bağlantısı</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#059669]">Pin 16 (VDD)</th>
                    <td className="p-2">Pozitif Besleme</td>
                    <td className="p-2 text-[#059669] font-semibold">+5V Rayı</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-slate-800">Pin 8 (VSS)</th>
                    <td className="p-2">Dijital Referans</td>
                    <td className="p-2">0V (GND) — Kontrol eşiği için</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#e11d48]">Pin 7 (VEE)</th>
                    <td className="p-2">Negatif Analog Besleme</td>
                    <td className="p-2 text-[#e11d48] font-semibold">-5V Rayı (Kritik: -1 geçişi için!)</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#d97706]">Pin 11 (Select A)</th>
                    <td className="p-2">LD (Load) Saat Girişi</td>
                    <td className="p-2">0V = Tut (Hold), +5V = Yükle (Load)</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-sky-700">Pin 12 (ax)</th>
                    <td className="p-2">Tutma Girişi (Hold)</td>
                    <td className="p-2">Çift STI (Buffer) Q geri besleme çıkışı</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-sky-700">Pin 13 (ay)</th>
                    <td className="p-2">Veri Girişi (D_in)</td>
                    <td className="p-2">Ortak Veri Yolu (Common Bus) triti</td>
                  </tr>
                  <tr>
                    <th className="p-2 bg-slate-50 font-bold text-[#059669]">Pin 14 (a_com)</th>
                    <td className="p-2">Hücre Çıkışı (Q)</td>
                    <td className="p-2">Çift STI girişine ve LED göstergesine</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] font-mono text-slate-500">
            Pin 6 (INH / Inhibit) → <span className="text-[#e11d48] font-bold">0V (GND)</span> (Sürekli aktif)
          </div>
        </div>

        {/* 3. Ternary Half-Adder & Multiplier Blueprint */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono text-xs font-bold">
                DEVRE 3 • ALU & MUL ÇARPICI
              </span>
              <Cpu className="w-4 h-4 text-[#d97706]" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              3. Ternary Half-Adder & CD4053 MUL Hücresi
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Dengeli üçlü yarım toplayıcı ve tek saat darbeli <code className="text-[#059669] font-bold">MUL</code> çarpıcı, CD4053 analog çoklayıcı ile gerçeklenir: Çarpan triti <code className="text-[#059669]">+1</code> ise AC olduğu gibi geçer, <code className="text-[#e11d48]">-1</code> ise STI(AC) eviricisinden geçer, <code className="text-slate-600">0</code> ise 0V GND olur.
            </p>

            <div
              tabIndex={0}
              role="region"
              aria-label="Ternary Half-Adder Doğruluk ve Gerilim Tablosu"
              className="table-wrapper rounded-lg border border-slate-200"
            >
              <table className="responsive-stack-table text-left text-xs font-mono">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="p-1.5 border-b border-slate-200">A (Vin)</th>
                    <th className="p-1.5 border-b border-slate-200">B (Vin)</th>
                    <th className="p-1.5 border-b border-slate-200">Toplam</th>
                    <th className="p-1.5 border-b border-slate-200">Cout (Elde)</th>
                    <th className="p-1.5 border-b border-slate-200">Sum (Çıkış)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <th className="p-1.5 bg-slate-50 text-[#e11d48]">- (-5V)</th>
                    <td className="p-1.5 text-[#e11d48]">- (-5V)</td>
                    <td className="p-1.5">-2</td>
                    <td className="p-1.5 text-[#e11d48] font-bold">- (-5V)</td>
                    <td className="p-1.5 text-[#059669] font-bold">+ (+5V)</td>
                  </tr>
                  <tr>
                    <th className="p-1.5 bg-slate-50 text-[#e11d48]">- (-5V)</th>
                    <td className="p-1.5 text-slate-500">0 (0V)</td>
                    <td className="p-1.5">-1</td>
                    <td className="p-1.5 text-slate-500">0 (0V)</td>
                    <td className="p-1.5 text-[#e11d48] font-bold">- (-5V)</td>
                  </tr>
                  <tr>
                    <th className="p-1.5 bg-slate-50 text-[#e11d48]">- (-5V)</th>
                    <td className="p-1.5 text-[#059669]">+ (+5V)</td>
                    <td className="p-1.5">0</td>
                    <td className="p-1.5 text-slate-500">0 (0V)</td>
                    <td className="p-1.5 text-slate-500">0 (0V)</td>
                  </tr>
                  <tr>
                    <th className="p-1.5 bg-slate-50 text-slate-500">0 (0V)</th>
                    <td className="p-1.5 text-[#059669]">+/-</td>
                    <td className="p-1.5">B</td>
                    <td className="p-1.5 text-slate-500">0 (0V)</td>
                    <td className="p-1.5 text-sky-700 font-semibold">B (Doğrudan)</td>
                  </tr>
                  <tr>
                    <th className="p-1.5 bg-slate-50 text-[#059669]">+ (+5V)</th>
                    <td className="p-1.5 text-[#059669]">+ (+5V)</td>
                    <td className="p-1.5">+2</td>
                    <td className="p-1.5 text-[#059669] font-bold">+ (+5V)</td>
                    <td className="p-1.5 text-[#e11d48] font-bold">- (-5V)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] font-mono text-[#059669] font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Çıkarma (SUB): B girişine 1 adet CD4007 STI eklenerek A + STI(B) yapılır!</span>
          </div>
        </div>
      </div>
    </div>
  );
};
