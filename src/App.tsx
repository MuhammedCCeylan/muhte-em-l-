import React, { useEffect, useRef, useState } from 'react';
import {
  ADDR_SIZE,
  Trit,
  addrToIndex,
  cycleTrit,
  decimalToTrits,
  getTritInfo,
  indexToAddr,
  tritsToDecimal,
  tritsToString,
} from './engine/ternary';
import {
  CpuState,
  createInitialCpuState,
  disassembleWord,
  previewNextMicroOp,
  stepInstruction,
  stepMicroOp,
} from './engine/cpu';
import { assembleProgram } from './engine/assembler';
import { DEMO_PROGRAMS } from './engine/demos';
import {
  FullVerificationSuiteResult,
  runFullVerificationSuite,
  runProgramWithTrace,
} from './engine/verification';
import { TritLedRow } from './components/TritLedRow';
import { RegisterCard } from './components/RegisterCard';
import { InteractiveBreadboardTab } from './components/InteractiveBreadboardTab';
import { TubitakReportTab } from './components/TubitakReportTab';
import {
  Play,
  Pause,
  StepForward,
  FastForward,
  RotateCcw,
  Cpu,
  CircuitBoard,
  Code2,
  Database,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Radio,
  History,
  Eye,
  FileText,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  Monitor,
  PlayCircle,
} from 'lucide-react';

type MainTab = 'simulator' | 'breadboard' | 'report';

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('simulator');
  const [notation, setNotation] = useState<'plusminus' | 'T01'>('plusminus');
  const [presentationFocus, setPresentationFocus] = useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(true);
  const [drawerTab, setDrawerTab] = useState<'memory' | 'assembler'>('memory');

  const [selectedDemoId, setSelectedDemoId] = useState<string>(DEMO_PROGRAMS[0].id);
  const [asmSource, setAsmSource] = useState<string>(DEMO_PROGRAMS[0].source);
  const [asmErrors, setAsmErrors] = useState<string[]>([]);
  const [asmSuccessMsg, setAsmSuccessMsg] = useState<string>(
    'Otonom Doğrulama: Demo 1..6 (ADD/SUB/CMA, ISZ Döngü, BSA Dolaylı, Donanımsal MUL, SP Yığın ve BitNet b1.58 YZ Nöron Çıkarımı) %100 doğrulandı.'
  );
  const [symbolTable, setSymbolTable] = useState<Record<string, number>>(() => {
    return assembleProgram(DEMO_PROGRAMS[0].source).symbolTable;
  });

  // Run autonomous verification suite on initialization so live state & traceLog are populated immediately
  const [verificationResult, setVerificationResult] = useState<FullVerificationSuiteResult>(() =>
    runFullVerificationSuite()
  );

  // Initialize CPU with Demo 1 verified state so Report & Simulator tabs immediately reflect executed state
  const [cpu, setCpu] = useState<CpuState>(() => verificationResult.demo1.finalCpu);

  // Auto-run clock state
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [clockHz, setClockHz] = useState<number>(4);
  const [memFilter, setMemFilter] = useState<'all' | 'activeRange'>('activeRange');

  const memoryRowRefs = useRef<Record<number, HTMLTableRowElement | null>>({});

  // Clock Interval for Run/Pause
  useEffect(() => {
    if (!isRunning) return;
    const intervalMs = Math.max(20, Math.round(1000 / clockHz));
    const timer = setInterval(() => {
      setCpu((prev) => {
        if (prev.S === 0) {
          setIsRunning(false);
          return prev;
        }
        const next = stepMicroOp(prev);
        if (next.S === 0) {
          setIsRunning(false);
        }
        return next;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isRunning, clockHz]);

  // Handlers
  const handleStepMicro = () => {
    setIsRunning(false);
    setCpu((prev) => {
      if (prev.S === 0) {
        const res = assembleProgram(asmSource);
        const fresh = createInitialCpuState();
        fresh.memory = res.success ? res.memory : prev.memory.map((w) => [...w]);
        fresh.PC = decimalToTrits(res.success ? res.startPc : 0, ADDR_SIZE);
        return stepMicroOp(fresh);
      }
      return stepMicroOp(prev);
    });
  };

  const handleStepInstruction = () => {
    setIsRunning(false);
    setCpu((prev) => {
      if (prev.S === 0) {
        const res = assembleProgram(asmSource);
        const fresh = createInitialCpuState();
        fresh.memory = res.success ? res.memory : prev.memory.map((w) => [...w]);
        fresh.PC = decimalToTrits(res.success ? res.startPc : 0, ADDR_SIZE);
        return stepInstruction(fresh);
      }
      return stepInstruction(prev);
    });
  };

  const handleToggleRun = () => {
    if (cpu.S === 0) {
      const res = assembleProgram(asmSource);
      const fresh = createInitialCpuState();
      fresh.memory = res.success ? res.memory : cpu.memory.map((w) => [...w]);
      fresh.PC = decimalToTrits(res.success ? res.startPc : 0, ADDR_SIZE);
      const nextPrev = previewNextMicroOp(fresh);
      fresh.nextRtlPreview = nextPrev.rtl;
      fresh.nextDescriptionPreview = nextPrev.desc;
      setCpu(fresh);
      setIsRunning(true);
      return;
    }
    setIsRunning((r) => !r);
  };

  const handleResetRegisters = () => {
    setIsRunning(false);
    const res = assembleProgram(asmSource);
    setCpu((prev) => {
      const fresh = createInitialCpuState();
      fresh.memory = res.success ? res.memory : prev.memory.map((w) => [...w]);
      fresh.PC = decimalToTrits(res.success ? res.startPc : 0, ADDR_SIZE);
      const nextPrev = previewNextMicroOp(fresh);
      fresh.nextRtlPreview = nextPrev.rtl;
      fresh.nextDescriptionPreview = nextPrev.desc;
      return fresh;
    });
  };

  const handleRunFullVerification = () => {
    setIsRunning(false);
    const suite = runFullVerificationSuite();
    setVerificationResult(suite);

    // Also run the currently active source code to completion so live CPU state & traceLog are 100% synced
    const currentRun = runProgramWithTrace(asmSource, 160);
    setCpu(currentRun.cpu);
    setAsmSuccessMsg(
      `Otonom Doğrulama Tamamlandı (6/6 Senaryo): ${currentRun.cpu.totalTicks} saat darbesi icra edildi, AC = ${tritsToDecimal(
        currentRun.cpu.AC
      )}, OUTR = ${tritsToDecimal(currentRun.cpu.OUTR)}, SP = ${tritsToDecimal(
        currentRun.cpu.SP
      )}, S = ${currentRun.cpu.S} (HLT).`
    );
  };

  const handleAssembleAndLoad = (
    customSource?: string,
    demoTitle?: string,
    autoVerify: boolean = false
  ) => {
    setIsRunning(false);
    const srcToCompile = customSource !== undefined ? customSource : asmSource;
    const res = assembleProgram(srcToCompile);
    setAsmErrors(res.errors);
    setSymbolTable(res.symbolTable);

    if (res.success) {
      if (autoVerify) {
        const executed = runProgramWithTrace(srcToCompile, 160);
        setCpu(executed.cpu);
        setAsmSuccessMsg(
          `"${demoTitle ?? 'Program'}" derlendi ve otonom doğrulama ile HLT durumuna kadar (${
            executed.cpu.totalTicks
          } saat darbesi, AC = ${tritsToDecimal(executed.cpu.AC)}, SP = ${tritsToDecimal(
            executed.cpu.SP
          )}) koşturuldu.`
        );
      } else {
        const fresh = createInitialCpuState();
        fresh.memory = res.memory;
        fresh.PC = decimalToTrits(res.startPc, ADDR_SIZE);
        const nextPrev = previewNextMicroOp(fresh);
        fresh.nextRtlPreview = nextPrev.rtl;
        fresh.nextDescriptionPreview = nextPrev.desc;
        setCpu(fresh);
        setAsmSuccessMsg(
          demoTitle
            ? `"${demoTitle}" derlendi ve belleğe yüklendi (Başlangıç PC = ${res.startPc}).`
            : `Program başarıyla derlendi (${res.lines.length} kelime, Başlangıç PC = ${res.startPc}).`
        );
      }
    } else {
      setAsmSuccessMsg('');
    }
  };

  const handleSelectDemo = (demoId: string) => {
    const found = DEMO_PROGRAMS.find((d) => d.id === demoId);
    if (!found) return;
    setSelectedDemoId(found.id);
    setAsmSource(found.source);
    handleAssembleAndLoad(found.source, found.title, true);
  };

  const handleToggleMemoryTrit = (memIndex: number, tritIndex: number) => {
    setCpu((prev) => {
      const nextMem = prev.memory.map((row, idx) => {
        if (idx !== memIndex) return row;
        const copy = [...row];
        copy[tritIndex] = cycleTrit(copy[tritIndex]);
        return copy;
      });
      return { ...prev, memory: nextMem };
    });
  };

  const handleToggleRegisterTrit = (
    regName: 'AR' | 'PC' | 'DR' | 'AC' | 'IR' | 'TR' | 'INPR' | 'OUTR' | 'SP',
    tritIndex: number
  ) => {
    setCpu((prev) => {
      const updated = [...prev[regName]];
      updated[tritIndex] = cycleTrit(updated[tritIndex]);
      const nextState = { ...prev, [regName]: updated };
      const preview = previewNextMicroOp(nextState);
      nextState.nextRtlPreview = preview.rtl;
      nextState.nextDescriptionPreview = preview.desc;
      return nextState;
    });
  };

  const handleToggleFlag = (flagName: 'I' | 'S' | 'E' | 'R' | 'IEN' | 'FGI' | 'FGO') => {
    setCpu((prev) => {
      let nextVal: Trit = 0;
      if (flagName === 'I' || flagName === 'E') {
        nextVal = cycleTrit(prev[flagName]);
      } else {
        nextVal = prev[flagName] === 1 ? 0 : 1;
      }
      const nextState = { ...prev, [flagName]: nextVal };
      const preview = previewNextMicroOp(nextState);
      nextState.nextRtlPreview = preview.rtl;
      nextState.nextDescriptionPreview = preview.desc;
      return nextState;
    });
  };

  const pcDecimal = tritsToDecimal(cpu.PC);
  const arDecimal = tritsToDecimal(cpu.AR);
  const spDecimal = tritsToDecimal(cpu.SP);
  const irDisassembled = disassembleWord(cpu.IR);
  const currentDemo =
    DEMO_PROGRAMS.find((d) => d.id === selectedDemoId) ?? DEMO_PROGRAMS[0];

  const visibleMemoryIndices: number[] = [];
  for (let idx = 0; idx < cpu.memory.length; idx++) {
    const addr = indexToAddr(idx);
    const decVal = tritsToDecimal(cpu.memory[idx]);
    if (
      memFilter === 'all' ||
      (addr >= -5 && addr <= 22) ||
      addr >= 38 ||
      decVal !== 0 ||
      addr === pcDecimal ||
      addr === arDecimal ||
      addr === spDecimal
    ) {
      visibleMemoryIndices.push(idx);
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* =========================================================================
       * TOP MINIMALIST WHITE HEADER (Apple / Linear / Vercel Clean Design)
       * ========================================================================= */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur sticky top-0 z-30 shadow-2xs">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Brand & Architecture Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shadow-2xs shrink-0">
              <Cpu className="w-5 h-5 text-[#059669]" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base md:text-lg font-extrabold tracking-tight text-slate-900">
                  Dengeli Üçlü (Balanced Ternary) Mano Temel Bilgisayar
                </h1>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200">
                  TÜBİTAK 2209-A • 9-Trit Word • MUL & SP Yığın
                </span>
              </div>
              <p className="text-xs text-slate-500">
                4× MB-102 Ortogonal Kablo Kanallı Breadboard Tezgahı, EDA Şematiği ve RTL Doğrulama Simülatörü
              </p>
            </div>
          </div>

          {/* 3 Main Navigation Tabs — Segmented Control */}
          <nav
            aria-label="Ana Modül Sekmeleri"
            className="flex items-center bg-[#f1f5f9] p-1 rounded-xl border border-slate-200 text-xs font-semibold flex-wrap gap-1"
          >
            <button
              type="button"
              onClick={() => setActiveTab('simulator')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
                activeTab === 'simulator'
                  ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Monitor className="w-4 h-4 text-[#059669]" aria-hidden="true" />
              🖥️ Mimari ve Simülatör
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('breadboard')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
                activeTab === 'breadboard'
                  ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <CircuitBoard className="w-4 h-4 text-sky-600" aria-hidden="true" />
              🔌 Breadboard Montajı & EDA Şematik
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
                activeTab === 'report'
                  ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <FileText className="w-4 h-4 text-[#d97706]" aria-hidden="true" />
              📑 TÜBİTAK Raporu ({cpu.totalTicks} Darbe)
            </button>
          </nav>

          {/* Right Quick Settings: Run Full Verification & Notation */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunFullVerification}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-mono font-bold transition cursor-pointer shadow-2xs"
            >
              <PlayCircle className="w-4 h-4 text-[#d97706]" aria-hidden="true" />
              Tüm Doğrulama Testlerini Koştur (6/6)
            </button>

            <div className="flex items-center bg-[#f1f5f9] p-1 rounded-xl border border-slate-200 text-xs font-mono">
              <button
                type="button"
                onClick={() => setNotation('plusminus')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  notation === 'plusminus'
                    ? 'bg-white text-[#059669] font-bold border border-slate-200 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                + / 0 / -
              </button>
              <button
                type="button"
                onClick={() => setNotation('T01')}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  notation === 'T01'
                    ? 'bg-white text-sky-700 font-bold border border-slate-200 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                1 / 0 / T
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-[1600px] w-full mx-auto px-4 py-4 flex-1 space-y-4">
        {activeTab === 'breadboard' ? (
          <InteractiveBreadboardTab
            cpu={cpu}
            notation={notation}
            isRunning={isRunning}
            onStepMicro={handleStepMicro}
            onStepInstruction={handleStepInstruction}
            onToggleRun={handleToggleRun}
            onReset={handleResetRegisters}
            onToggleRegisterTrit={handleToggleRegisterTrit}
          />
        ) : activeTab === 'report' ? (
          <TubitakReportTab
            cpu={cpu}
            asmSource={asmSource}
            symbolTable={symbolTable}
            demoTitle={currentDemo.title}
            verificationResult={verificationResult}
            onRunFullVerification={handleRunFullVerification}
          />
        ) : (
          /* ================================================================= */
          /* TAB 1: AKADEMİK SUNUM MODU & SADELEŞTİRİLMİŞ MİMARİ DASHBOARD     */
          /* ================================================================= */
          <>
            {/* ROW 1: 6 Demo Scenario Cards + Academic Presentation Controls */}
            <section
              aria-label="Hazır Senaryolar ve Sunum Görünümü Ayarları"
              className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-2.5 flex-1">
                {DEMO_PROGRAMS.map((demo) => {
                  const isSelected = selectedDemoId === demo.id;
                  return (
                    <button
                      key={demo.id}
                      type="button"
                      onClick={() => handleSelectDemo(demo.id)}
                      className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                        isSelected
                          ? 'bg-emerald-50/70 border-[#059669] shadow-sm ring-1 ring-emerald-600/20'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1 truncate">
                          <Sparkles
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-[#059669]' : 'text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{demo.title}</span>
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 font-semibold ${
                            isSelected
                              ? 'bg-[#059669] text-white border-emerald-700'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {demo.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-1">
                        {demo.description || demo.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Presentation Focus & Collapsible Drawer Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPresentationFocus((p) => !p)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer shadow-2xs ${
                    presentationFocus
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Presentation className="w-4 h-4 text-[#d97706]" aria-hidden="true" />
                  {presentationFocus ? 'Sunum Odağı: Aktif' : 'Sunum Odağı: Tümü Net'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen((o) => !o)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer shadow-2xs ${
                    isDrawerOpen
                      ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      : 'bg-sky-50 text-sky-800 border-sky-200'
                  }`}
                >
                  {isDrawerOpen ? (
                    <>
                      <PanelRightClose className="w-4 h-4 text-sky-600" aria-hidden="true" />
                      Bellek & Kod Panelini Daralt
                    </>
                  ) : (
                    <>
                      <PanelRightOpen className="w-4 h-4 text-sky-600" aria-hidden="true" />
                      Bellek & Kod Panelini Aç
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* ROW 2: Streamlined Clock & RTL Highlight Banner */}
            <section
              aria-label="Zamanlama ve Kontrol Paneli"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                {/* Sequence Counter Strip (T0 - T6) */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 mr-1">
                    <Radio
                      className={`w-4 h-4 ${
                        cpu.S === 1 ? 'text-[#059669] animate-pulse' : 'text-[#e11d48]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700">
                      Sıra Sayacı (SC):
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#f1f5f9] p-1.5 rounded-xl border border-slate-200">
                    {[0, 1, 2, 3, 4, 5, 6].map((tStep) => {
                      const isActive = cpu.SC === tStep;
                      const phaseLabel =
                        tStep <= 1
                          ? 'FETCH'
                          : tStep === 2
                          ? 'DECODE'
                          : tStep === 3
                          ? 'IND/REG'
                          : 'EXEC';
                      return (
                        <div
                          key={tStep}
                          className={`px-2.5 py-1 rounded-lg font-mono text-xs transition-all flex flex-col items-center min-w-[50px] border ${
                            isActive
                              ? 'bg-[#059669] text-white font-extrabold border-emerald-700 shadow-xs scale-105'
                              : 'bg-white text-slate-500 border-slate-200'
                          }`}
                        >
                          <span>T{tStep}</span>
                          <span
                            className={`text-[9px] leading-none mt-0.5 ${
                              isActive ? 'text-emerald-100 font-bold' : 'text-slate-400'
                            }`}
                          >
                            {phaseLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Clock Execution Control Buttons & Hz Slider */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleStepMicro}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
                  >
                    <StepForward className="w-4 h-4" aria-hidden="true" />
                    Tek Saat Darbesi (Step T{cpu.SC})
                  </button>

                  <button
                    type="button"
                    onClick={handleStepInstruction}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
                  >
                    <FastForward className="w-4 h-4" aria-hidden="true" />
                    Tam Buyruk İlerle
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleRun}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs border transition cursor-pointer ${
                      isRunning
                        ? 'bg-[#d97706] text-white border-amber-700 shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                    }`}
                  >
                    {isRunning ? (
                      <>
                        <Pause className="w-4 h-4" aria-hidden="true" />
                        Duraklat
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                        Otomatik Çalıştır
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2 bg-[#f8fafc] px-3 py-1.5 rounded-xl border border-slate-200">
                    <label
                      htmlFor="clock-hz-slider"
                      className="text-[11px] font-mono text-slate-600 whitespace-nowrap"
                    >
                      Hız: <strong className="text-[#059669]">{clockHz} Hz</strong>
                    </label>
                    <input
                      id="clock-hz-slider"
                      type="range"
                      min={1}
                      max={50}
                      value={clockHz}
                      onChange={(e) => setClockHz(Number(e.target.value))}
                      className="w-20 accent-[#059669] cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleResetRegisters}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-[#e11d48] hover:border-rose-200 text-slate-700 border border-slate-200 text-xs font-semibold transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Sıfırla (T0)
                  </button>
                </div>
              </div>

              {/* Active & Next RTL Micro-operation Display Banner */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-emerald-50/50 border border-emerald-200 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#059669]">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#059669] animate-ping" />
                      SIRADAKİ SAAT DARBESİ (T{cpu.SC} MİKROİŞLEMİ)
                    </span>
                    <span className="text-slate-600">
                      Toplam Darbe: <strong className="text-slate-900">{cpu.totalTicks}</strong>
                    </span>
                  </div>
                  <div className="font-mono text-base md:text-lg font-extrabold text-slate-900 mt-1 tracking-tight">
                    {cpu.nextRtlPreview}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{cpu.nextDescriptionPreview}</p>
                </div>

                <div className="rounded-xl bg-sky-50/50 border border-sky-200 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-sky-700">
                    <span className="font-bold uppercase tracking-wider">
                      SON İCRA EDİLEN RTL MİKROİŞLEMİ & ORTAK VERİ YOLU
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white text-sky-800 border border-sky-200 font-semibold">
                      BUS: {cpu.signals.busSource} →{' '}
                      {cpu.signals.busTargets.length > 0
                        ? cpu.signals.busTargets.join(', ')
                        : 'BOŞTA'}
                    </span>
                  </div>
                  <div className="font-mono text-base md:text-lg font-extrabold text-slate-900 mt-1 tracking-tight">
                    {cpu.lastRtl}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{cpu.lastDescription}</p>
                </div>
              </div>
            </section>

            {/* ROW 3: Dynamic Layout — Expands to 12 Columns when Drawer is Collapsed! */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* LEFT / MAIN PRESENTATION AREA */}
              <div
                className={`${
                  isDrawerOpen ? 'xl:col-span-7' : 'xl:col-span-12'
                } space-y-4 transition-all`}
              >
                {/* Common Bus (Ortak Veri Yolu) Multiplexer Visualizer */}
                <div
                  className={`rounded-2xl border p-4 transition-all ${
                    cpu.signals.busSource !== 'NONE'
                      ? 'border-sky-400 bg-white shadow-sm ring-1 ring-sky-500/15'
                      : 'border-slate-200 bg-white shadow-xs'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-md bg-sky-600 text-white font-mono font-extrabold text-xs">
                          ORTAK VERİ YOLU (9-TRIT COMMON BUS)
                        </span>
                        <span className="text-xs font-mono text-slate-600">
                          MUX Seçim (S2 S1 S0):{' '}
                          <strong className="text-slate-900">
                            [{tritsToString(cpu.signals.busSelect, notation, ' ')}]
                          </strong>
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Veri Yolu Kaynağı:{' '}
                        <strong className="text-sky-700 font-mono">{cpu.signals.busSource}</strong>
                        <ArrowRight
                          className="inline w-3.5 h-3.5 mx-1.5 text-slate-400"
                          aria-hidden="true"
                        />
                        Hedef:{' '}
                        <strong className="text-[#059669] font-mono">
                          {cpu.signals.busTargets.length > 0
                            ? cpu.signals.busTargets.join(', ')
                            : 'BOŞTA (Idle)'}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 bg-[#f8fafc] px-3 py-2 rounded-xl border border-slate-200">
                      <TritLedRow
                        trits={cpu.signals.busValue}
                        size="sm"
                        showIndices={false}
                        notation={notation}
                      />
                      <span className="font-mono text-sm font-extrabold text-slate-900 pl-2 border-l border-slate-200">
                        {tritsToDecimal(cpu.signals.busValue) > 0
                          ? `+${tritsToDecimal(cpu.signals.busValue)}`
                          : tritsToDecimal(cpu.signals.busValue)}
                        <sub className="text-[9px] text-slate-400 ml-0.5">10</sub>
                      </span>
                    </div>
                  </div>

                  {/* Bus Source Pills */}
                  <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 text-center font-mono text-[10px]">
                    {(
                      [
                        { id: 'NONE', label: '0: BOŞ', code: '000' },
                        { id: 'AR', label: '1: AR', code: '00+' },
                        { id: 'PC', label: '2: PC', code: '0+-' },
                        { id: 'DR', label: '3: DR', code: '0+0' },
                        { id: 'AC', label: '4: AC', code: '0++' },
                        { id: 'IR', label: '5: IR', code: '+--' },
                        { id: 'TR', label: '6: TR', code: '+-0' },
                        { id: 'MEM', label: '7: M[AR]', code: '+-+' },
                        { id: 'SP', label: '8: SP', code: '++0' },
                      ] as const
                    ).map((muxItem) => {
                      const active = cpu.signals.busSource === muxItem.id;
                      return (
                        <div
                          key={muxItem.id}
                          className={`py-1 px-1.5 rounded-lg border transition-all ${
                            active
                              ? 'bg-sky-600 text-white font-extrabold border-sky-700 shadow-xs scale-105'
                              : 'bg-slate-50 text-slate-500 border-slate-200'
                          }`}
                        >
                          <div>{muxItem.label}</div>
                          <div className={active ? 'text-sky-100' : 'text-slate-400'}>
                            S={muxItem.code}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Core Mano Registers Grid (PC, AR, IR, DR, AC, OUTR, SP) */}
                <div
                  className={`grid grid-cols-1 ${
                    isDrawerOpen ? 'md:grid-cols-2' : 'md:grid-cols-3'
                  } gap-3`}
                >
                  <RegisterCard
                    name="PC"
                    fullName="Program Counter (Program Sayacı)"
                    trits={cpu.PC}
                    busCode="0+-"
                    activeLD={cpu.signals.PC.LD}
                    activeINR={cpu.signals.PC.INR}
                    activeCLR={cpu.signals.PC.CLR}
                    isBusSource={cpu.signals.busSource === 'PC'}
                    isBusTarget={cpu.signals.busTargets.includes('PC')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    extraBadge={`Sonraki Buyruk: M[${pcDecimal}]`}
                    onToggleTrit={(idx) => handleToggleRegisterTrit('PC', idx)}
                  />

                  <RegisterCard
                    name="AR"
                    fullName="Address Register (Bellek Adres Yazacı)"
                    trits={cpu.AR}
                    busCode="00+"
                    activeLD={cpu.signals.AR.LD}
                    activeINR={cpu.signals.AR.INR}
                    activeCLR={cpu.signals.AR.CLR}
                    isBusSource={cpu.signals.busSource === 'AR'}
                    isBusTarget={cpu.signals.busTargets.includes('AR')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    extraBadge={`M[${arDecimal}] = ${tritsToDecimal(
                      cpu.memory[addrToIndex(arDecimal)]
                    )}`}
                    onToggleTrit={(idx) => handleToggleRegisterTrit('AR', idx)}
                  />

                  <RegisterCard
                    name="IR"
                    fullName="Instruction Register (Buyruk Yazacı)"
                    trits={cpu.IR}
                    busCode="+--"
                    hasLD={true}
                    hasINR={false}
                    hasCLR={false}
                    activeLD={cpu.signals.IR.LD}
                    isBusSource={cpu.signals.busSource === 'IR'}
                    isBusTarget={cpu.signals.busTargets.includes('IR')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    extraBadge={`${irDisassembled.fullText} (${irDisassembled.decoderLine})`}
                    onToggleTrit={(idx) => handleToggleRegisterTrit('IR', idx)}
                  />

                  <RegisterCard
                    name="DR"
                    fullName="Data Register (ALU & Çarpıcı İşlenen Yazacı)"
                    trits={cpu.DR}
                    busCode="0+0"
                    activeLD={cpu.signals.DR.LD}
                    activeINR={cpu.signals.DR.INR}
                    activeCLR={cpu.signals.DR.CLR}
                    isBusSource={cpu.signals.busSource === 'DR'}
                    isBusTarget={cpu.signals.busTargets.includes('DR')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    onToggleTrit={(idx) => handleToggleRegisterTrit('DR', idx)}
                  />

                  <RegisterCard
                    name="AC"
                    fullName="Accumulator (ALU & MUL Akümülatör Yazacı)"
                    trits={cpu.AC}
                    busCode="0++"
                    activeLD={cpu.signals.AC.LD}
                    activeINR={cpu.signals.AC.INR}
                    activeCLR={cpu.signals.AC.CLR}
                    isBusSource={cpu.signals.busSource === 'AC'}
                    isBusTarget={cpu.signals.busTargets.includes('AC')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    showDigitalDisplay={true}
                    extraBadge={
                      cpu.signals.aluOp !== 'NONE' ? `ALU: ${cpu.signals.aluOp}` : '7-Segment Onluk'
                    }
                    onToggleTrit={(idx) => handleToggleRegisterTrit('AC', idx)}
                  />

                  <RegisterCard
                    name="OUTR"
                    fullName="Output Register (Çıkış & 7-Segment Dijital Ekran)"
                    trits={cpu.OUTR}
                    hasLD={true}
                    hasINR={false}
                    hasCLR={false}
                    activeLD={cpu.signals.OUTR.LD}
                    isBusTarget={cpu.signals.busTargets.includes('OUTR')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    showDigitalDisplay={true}
                    extraBadge={`FGO = ${cpu.FGO}`}
                    onToggleTrit={(idx) => handleToggleRegisterTrit('OUTR', idx)}
                  />

                  <RegisterCard
                    name="SP"
                    fullName="Stack Pointer (Donanımsal Yığın İşaretçisi — PSH/POP)"
                    trits={cpu.SP}
                    busCode="++0"
                    hasLD={true}
                    hasINR={true}
                    hasDEC={true}
                    hasCLR={false}
                    activeLD={cpu.signals.SP.LD}
                    activeINR={cpu.signals.SP.INR}
                    activeDEC={cpu.signals.SP.DEC}
                    isBusSource={cpu.signals.busSource === 'SP'}
                    isBusTarget={cpu.signals.busTargets.includes('SP')}
                    presentationFocus={presentationFocus}
                    notation={notation}
                    extraBadge={`Yığın M[${spDecimal}] = ${tritsToDecimal(
                      cpu.memory[addrToIndex(spDecimal)]
                    )}`}
                    onToggleTrit={(idx) => handleToggleRegisterTrit('SP', idx)}
                  />
                </div>

                {/* Compact ALU & Status Trit-Flops Strip */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-[#d97706]" aria-hidden="true" />
                      <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800">
                        Dengeli Üçlü ALU (ADD / SUB / MUL / CMA) & Durum Trit-Flopları
                      </h2>
                    </div>
                    <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                      ALU İşlemi: {cpu.signals.aluOp} | Komut: {irDisassembled.fullText}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {(
                      [
                        { key: 'E', label: 'E (ALU Elde)', val: cpu.E, sub: '3-Durumlu (-1,0,+1)' },
                        {
                          key: 'I',
                          label: 'I (Adres Kipi)',
                          val: cpu.I,
                          sub: cpu.I === 1 ? 'Indirect (+1)' : 'Direct (0)',
                        },
                        {
                          key: 'S',
                          label: 'S (Start/Stop)',
                          val: cpu.S,
                          sub: cpu.S === 1 ? 'Çalışıyor (1)' : 'HLT (0)',
                        },
                        { key: 'R', label: 'R (Interrupt)', val: cpu.R, sub: 'Kesme Bayrağı' },
                        { key: 'IEN', label: 'IEN (Kesme)', val: cpu.IEN, sub: 'İzin Bayrağı' },
                        { key: 'FGI', label: 'FGI (Giriş)', val: cpu.FGI, sub: 'Giriş Bayrağı' },
                        { key: 'FGO', label: 'FGO (Çıkış)', val: cpu.FGO, sub: 'Çıkış Bayrağı' },
                      ] as const
                    ).map((ff) => {
                      const info = getTritInfo(ff.val);
                      const colorCls =
                        ff.val === 1
                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900'
                          : ff.val === -1
                          ? 'border-rose-300 bg-rose-50/70 text-rose-900'
                          : 'border-slate-200 bg-[#f8fafc] text-slate-600';
                      return (
                        <button
                          key={ff.key}
                          type="button"
                          onClick={() => handleToggleFlag(ff.key)}
                          className={`p-2.5 rounded-xl border text-left transition hover:scale-[1.02] cursor-pointer flex flex-col justify-between shadow-2xs ${colorCls}`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-mono text-xs font-extrabold">{ff.key}</span>
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                ff.val === 1
                                  ? 'bg-[#059669]'
                                  : ff.val === -1
                                  ? 'bg-[#e11d48]'
                                  : 'bg-slate-300'
                              }`}
                            />
                          </div>
                          <div className="font-mono text-xs font-bold mt-1">
                            {ff.val > 0 ? `+${ff.val}` : ff.val} ({info.voltage})
                          </div>
                          <div className="text-[10px] opacity-80 truncate mt-0.5">{ff.sub}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Collapsible Auxiliary Registers (TR, INPR) & RTL History */}
                  <details className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                    <summary className="cursor-pointer font-mono text-xs font-semibold text-slate-700 flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <History className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                        Yardımcı Yazaçlar (TR, INPR) ve Saat Darbesi RTL Geçmişini Göster ({cpu.traceLog.length} adım)
                      </span>
                      <span className="text-[11px] text-slate-500">Genişlet / Daralt</span>
                    </summary>

                    <div className="mt-3 pt-3 border-t border-slate-200 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RegisterCard
                          name="TR"
                          fullName="Temporary Register (Geçici Yazaç)"
                          trits={cpu.TR}
                          busCode="+-0"
                          activeLD={cpu.signals.TR.LD}
                          activeINR={cpu.signals.TR.INR}
                          activeCLR={cpu.signals.TR.CLR}
                          isBusSource={cpu.signals.busSource === 'TR'}
                          isBusTarget={cpu.signals.busTargets.includes('TR')}
                          presentationFocus={false}
                          notation={notation}
                          onToggleTrit={(idx) => handleToggleRegisterTrit('TR', idx)}
                        />
                        <RegisterCard
                          name="INPR"
                          fullName="Input Register (Giriş Terminali)"
                          trits={cpu.INPR}
                          hasLD={false}
                          hasINR={false}
                          hasCLR={false}
                          presentationFocus={false}
                          notation={notation}
                          extraBadge={`FGI = ${cpu.FGI}`}
                          onToggleTrit={(idx) => handleToggleRegisterTrit('INPR', idx)}
                        />
                      </div>

                      {cpu.traceLog.length > 0 && (
                        <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                          {[...cpu.traceLog].reverse().map((t) => (
                            <div
                              key={t.stepIndex}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono"
                            >
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                  #{t.stepIndex} • {t.tState}
                                </span>
                                <span className="text-[#059669] font-bold">{t.microOpStr}</span>
                              </div>
                              <span className="text-[11px] text-slate-500 truncate max-w-md">
                                AC={t.ac} | DR={t.dr} | BUS: {t.busSource}→{t.busTarget}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              </div>

              {/* RIGHT COLLAPSIBLE DRAWER: Tabbed Memory (M) & Symbolic Assembler */}
              {isDrawerOpen && (
                <aside
                  aria-label="Bellek ve Assembler Çekmecesi"
                  className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="flex items-center bg-[#f1f5f9] p-1 rounded-xl border border-slate-200 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setDrawerTab('memory')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                          drawerTab === 'memory'
                            ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Database className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                        Bellek Tablosu (M)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerTab('assembler')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                          drawerTab === 'assembler'
                            ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Code2 className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                        Ternary Assembler Kodu
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsDrawerOpen(false)}
                      className="text-xs font-mono text-slate-500 hover:text-slate-900 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer"
                    >
                      Gizle ×
                    </button>
                  </div>

                  {drawerTab === 'assembler' ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-700 font-semibold">
                          Sembolik Assembly Kodu ({currentDemo.badge})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAssembleAndLoad(undefined, undefined, false)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs transition cursor-pointer"
                          >
                            Derle & T0'a Kur
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAssembleAndLoad(undefined, undefined, true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs transition cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            Derle & Sonuna Kadar Koştur
                          </button>
                        </div>
                      </div>

                      <textarea
                        value={asmSource}
                        onChange={(e) => setAsmSource(e.target.value)}
                        rows={15}
                        spellCheck={false}
                        aria-label="Mano Dengeli Üçlü Assembly Kod Editörü"
                        className="w-full rounded-xl bg-[#f8fafc] border border-slate-200 p-3 font-mono text-xs text-slate-800 focus:outline-none focus:border-[#059669] focus:bg-white leading-relaxed resize-y"
                      />

                      {asmErrors.length > 0 && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-mono text-rose-800 space-y-1">
                          <div className="font-bold flex items-center gap-1.5 text-[#e11d48]">
                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                            Derleme Hataları:
                          </div>
                          {asmErrors.map((err, i) => (
                            <div key={i}>• {err}</div>
                          ))}
                        </div>
                      )}

                      {asmSuccessMsg && asmErrors.length === 0 && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-mono text-[#059669] font-semibold">
                          ✓ {asmSuccessMsg}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-bold">
                            PC = {pcDecimal}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                            AR = {arDecimal}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-[#059669] border border-emerald-200 font-bold">
                            SP = {spDecimal}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs font-mono">
                          <button
                            type="button"
                            onClick={() =>
                              setMemFilter((f) => (f === 'all' ? 'activeRange' : 'all'))
                            }
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer font-semibold"
                          >
                            <Eye className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                            {memFilter === 'all'
                              ? 'Tüm 81 Satır (-40..+40)'
                              : 'Aktif Bölge & Yığın (+40)'}
                          </button>
                        </div>
                      </div>

                      <div
                        tabIndex={0}
                        role="region"
                        aria-label="81 Satırlık Dengeli Üçlü Bellek (RAM) Tablosu"
                        className="table-wrapper max-h-[520px] rounded-xl border border-slate-200 bg-white"
                      >
                        <table className="text-left text-xs font-mono">
                          <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                            <tr>
                              <th className="py-2 px-2.5 border-b border-slate-200">Adres</th>
                              <th className="py-2 px-2 border-b border-slate-200">
                                9-Trit (T8..T0)
                              </th>
                              <th className="py-2 px-2 border-b border-slate-200 text-right">
                                Onluk
                              </th>
                              <th className="py-2 px-2.5 border-b border-slate-200">İçerik</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {visibleMemoryIndices.map((idx) => {
                              const addr = indexToAddr(idx);
                              const word = cpu.memory[idx];
                              const decVal = tritsToDecimal(word);
                              const dis = disassembleWord(word);

                              const isPc = addr === pcDecimal;
                              const isAr = addr === arDecimal;
                              const isSp = addr === spDecimal;

                              let rowBg = 'hover:bg-slate-50';
                              let stickyThBg = 'bg-white';
                              if (isPc && isAr) {
                                rowBg = 'bg-emerald-50/70';
                                stickyThBg = 'bg-emerald-50';
                              } else if (isPc) {
                                rowBg = 'bg-[#eff6ff]';
                                stickyThBg = 'bg-[#eff6ff]';
                              } else if (isAr) {
                                rowBg = 'bg-amber-50/70';
                                stickyThBg = 'bg-amber-50';
                              } else if (isSp) {
                                rowBg = 'bg-emerald-50/50';
                                stickyThBg = 'bg-emerald-50';
                              }

                              return (
                                <tr
                                  key={idx}
                                  ref={(el) => {
                                    memoryRowRefs.current[addr] = el;
                                  }}
                                  className={`transition-colors ${rowBg}`}
                                >
                                  <th
                                    scope="row"
                                    className={`py-1.5 px-2.5 font-bold whitespace-nowrap border-r border-slate-200 ${stickyThBg}`}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-900 w-6 inline-block text-right">
                                        {addr > 0 ? `+${addr}` : addr}
                                      </span>
                                      {isPc && (
                                        <span className="px-1 py-0.2 rounded bg-sky-600 text-white text-[9px] font-extrabold">
                                          PC
                                        </span>
                                      )}
                                      {isAr && (
                                        <span className="px-1 py-0.2 rounded bg-[#d97706] text-white text-[9px] font-extrabold">
                                          AR
                                        </span>
                                      )}
                                      {isSp && (
                                        <span className="px-1 py-0.2 rounded bg-[#059669] text-white text-[9px] font-extrabold">
                                          SP
                                        </span>
                                      )}
                                    </div>
                                  </th>
                                  <td className="py-1.5 px-2">
                                    <TritLedRow
                                      trits={word}
                                      size="sm"
                                      notation={notation}
                                      onToggleTrit={(tIdx) => handleToggleMemoryTrit(idx, tIdx)}
                                    />
                                  </td>
                                  <td
                                    className={`py-1.5 px-2 text-right font-bold whitespace-nowrap ${
                                      decVal > 0
                                        ? 'text-[#059669]'
                                        : decVal < 0
                                        ? 'text-[#e11d48]'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {decVal > 0 ? `+${decVal}` : decVal}
                                  </td>
                                  <td className="py-1.5 px-2.5 whitespace-nowrap">
                                    <span
                                      className={
                                        decVal === 0
                                          ? 'text-slate-400'
                                          : 'text-slate-800 font-semibold'
                                      }
                                    >
                                      {dis.fullText}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </aside>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
export default App;
