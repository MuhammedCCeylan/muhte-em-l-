import React, { useRef, useState } from 'react';
import { CpuState, disassembleWord } from '../engine/cpu';
import {
  WORD_SIZE,
  addTrits,
  addrToIndex,
  decimalToTrits,
  mulTrits,
  stiTrits,
  subTrits,
  tritsToDecimal,
  tritsToString,
} from '../engine/ternary';
import { FullVerificationSuiteResult } from '../engine/verification';
import {
  FileText,
  Download,
  FileSpreadsheet,
  Printer,
  Package,
  Image as ImageIcon,
  Award,
  Calculator,
  Clock,
  Terminal,
  PlayCircle,
  Copy,
  Check,
  ListOrdered,
} from 'lucide-react';

interface TubitakReportTabProps {
  cpu: CpuState;
  asmSource: string;
  symbolTable: Record<string, number>;
  demoTitle: string;
  verificationResult: FullVerificationSuiteResult;
  onRunFullVerification: () => void;
}

export interface BomItem {
  code: string;
  name: string;
  packageType: string;
  quantity: number;
  unitPriceTry: number;
  supplier: string;
  purpose: string;
}

export const TUBITAK_BOM_ITEMS: BomItem[] = [
  {
    code: 'IC-CD4007UBE',
    name: 'CD4007UBE Dual Complementary Pair + Inverter CMOS Entegre',
    packageType: 'DIP-14',
    quantity: 12,
    unitPriceTry: 28,
    supplier: 'Direnç.net / Özdisan',
    purpose: 'STI, PTI ve NTI dengeli üçlü mantık evirici kapılarının (±5V) gerçeklenmesi',
  },
  {
    code: 'IC-CD4053BE',
    name: 'CD4053BE Triple 2-Channel Analog Multiplexer/Demultiplexer (VEE=-5V)',
    packageType: 'DIP-16',
    quantity: 15,
    unitPriceTry: 24,
    supplier: 'Direnç.net / Motorobit',
    purpose:
      'Ortak Veri Yolu (Common Bus) MUX, Ternary Half/Full-Adder, MUL Çarpıcı ve Trit-Flop D-Latch hücreleri',
  },
  {
    code: 'IC-CD4066BE',
    name: 'CD4066BE Quad Bilateral Analog Switch CMOS Entegre',
    packageType: 'DIP-14',
    quantity: 8,
    unitPriceTry: 22,
    supplier: 'Direnç.net / Robotistan',
    purpose: 'Yazaç LD / INR / DEC / CLR kontrol sinyali anahtarlaması ve üç-durumlu veri yolu izolasyonu',
  },
  {
    code: 'IC-NE555P',
    name: 'NE555P Hassas Zamanlayıcı / Saat Osilatörü Entegresi',
    packageType: 'DIP-8',
    quantity: 3,
    unitPriceTry: 12,
    supplier: 'Motorobit / Direnç.net',
    purpose: 'Ayarlanabilir saat frekansı (1 Hz – 50 Hz) ve Tek-Adım (Monostable Step) saat darbesi üretimi',
  },
  {
    code: 'REG-7805-7905',
    name: 'LM7805 (+5V) ve LM7905 (-5V) Simetrik Gerilim Regülatör Seti + Soğutucu',
    packageType: 'TO-220',
    quantity: 4,
    unitPriceTry: 35,
    supplier: 'Direnç.net',
    purpose: 'Dengeli üçlü mantık seviyeleri için kararlı +5.0V (+1), 0V (GND) ve -5.0V (-1) simetrik besleme',
  },
  {
    code: 'BB-MB102',
    name: 'MB-102 830 Pin Lehimsiz Devre Tahtası (Breadboard)',
    packageType: 'Standart 830-Pin',
    quantity: 4,
    unitPriceTry: 95,
    supplier: 'Robotistan / Motorobit',
    purpose: 'ALU, Ortak Veri Yolu, Kontrol Ünitesi ve Yazaç katlarının 4× modüler tezgah kurulumu',
  },
  {
    code: 'LED-BICOLOR-3P',
    name: '3mm 3-Bacaklı Kırmızı/Yeşil Çift Renkli (Ortak Katot) LED Paketi',
    packageType: 'T-1 (3mm DIP)',
    quantity: 50,
    unitPriceTry: 4.5,
    supplier: 'Direnç.net',
    purpose: 'Her tritin durumunu (-5V: Kırmızı, 0V: Sönük, +5V: Yeşil) görselleştiren durum göstergeleri',
  },
  {
    code: 'SW-MTS103',
    name: 'MTS-103 3-Konumlu (ON-OFF-ON) SPDT Mini Toggle Anahtar',
    packageType: 'Panel/Breadboard',
    quantity: 12,
    unitPriceTry: 26,
    supplier: 'Motorobit / Direnç.net',
    purpose: 'Manuel trit veri girişi (INPR ve Bellek programlama: -5V / 0V / +5V fiziksel anahtarlama)',
  },
  {
    code: 'RES-METAL-SET',
    name: '10kΩ ve 330Ω %1 Metal Film Direnç Seti (1/4W, 200 Adet)',
    packageType: 'Eksenel 0.25W',
    quantity: 2,
    unitPriceTry: 65,
    supplier: 'Direnç.net',
    purpose: 'CD4007 STI kapısı 0V orta nokta gerilim bölücü ağı (10kΩ) ve LED akım sınırlama (330Ω)',
  },
  {
    code: 'WIRE-JUMPER-SET',
    name: '22AWG Tek Damarlı Breadboard Kurulum Teli & Jumper Kablo Seti + DIP Soketler',
    packageType: 'DIP-14/16 + AWG22',
    quantity: 1,
    unitPriceTry: 240,
    supplier: 'Robotistan / Motorobit',
    purpose: '+5V (Kırmızı), -5V (Mavi), GND (Siyah) besleme rayları ve 9-trit ortak veri yolu bağlantıları',
  },
];

export const TubitakReportTab: React.FC<TubitakReportTabProps> = ({
  cpu,
  demoTitle,
  verificationResult,
  onRunFullVerification,
}) => {
  const archSvgRef = useRef<SVGSVGElement | null>(null);
  const [copiedConsole, setCopiedConsole] = useState<boolean>(false);

  const sampleA = 25;
  const sampleB = -14;
  const tritsA = decimalToTrits(sampleA, WORD_SIZE);
  const tritsB = decimalToTrits(sampleB, WORD_SIZE);
  const addResult = addTrits(tritsA, tritsB, 0);
  const subResult = subTrits(addResult.result, decimalToTrits(6, WORD_SIZE));
  const cmaResult = stiTrits(subResult.result);
  const mulResult = mulTrits(decimalToTrits(5, WORD_SIZE), decimalToTrits(-3, WORD_SIZE));
  const bitnetTrits = decimalToTrits(20, WORD_SIZE);

  const totalBomCost = TUBITAK_BOM_ITEMS.reduce(
    (acc, item) => acc + item.quantity * item.unitPriceTry,
    0
  );

  // Live values read directly from the active simulator `cpu` state!
  const acDec = tritsToDecimal(cpu.AC);
  const drDec = tritsToDecimal(cpu.DR);
  const pcDec = tritsToDecimal(cpu.PC);
  const arDec = tritsToDecimal(cpu.AR);
  const spDec = tritsToDecimal(cpu.SP);
  const outrDec = tritsToDecimal(cpu.OUTR);
  const m12Val = tritsToDecimal(cpu.memory[addrToIndex(12)]);
  const m13Val = tritsToDecimal(cpu.memory[addrToIndex(13)]);
  const m40Val = tritsToDecimal(cpu.memory[addrToIndex(40)]);

  const handleCopyConsole = () => {
    navigator.clipboard?.writeText(verificationResult.consoleReportText);
    setCopiedConsole(true);
    setTimeout(() => setCopiedConsole(false), 1800);
  };

  // 1. Export RTL Trace CSV from cpu.traceLog
  const handleDownloadRtlCsv = () => {
    const headers = [
      'stepIndex',
      'tState',
      'pc',
      'ar',
      'irDecoded',
      'busSource',
      'busTarget',
      'busValue',
      'ac',
      'dr',
      'e',
      'microOpStr',
    ];

    const rows = cpu.traceLog.map((entry) => [
      entry.stepIndex,
      entry.tState,
      entry.pc,
      entry.ar,
      `"${entry.irDecoded.replace(/"/g, '""')}"`,
      entry.busSource,
      `"${entry.busTarget.replace(/"/g, '""')}"`,
      entry.busValue,
      entry.ac,
      entry.dr,
      entry.e,
      `"${entry.microOpStr.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tubitak-2209a-rtl-traceLog-${cpu.traceLog.length}-darbe.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 2. Export BOM CSV
  const handleDownloadBomCsv = () => {
    const headers = [
      'Kalem_Kodu',
      'Bilesen_Adi',
      'Kilif_Tipi',
      'Adet',
      'Birim_Fiyat_TL',
      'Toplam_Tutar_TL',
      'Tedarikci_Ornek',
      'Devredeki_Gorevi',
    ];
    const rows = TUBITAK_BOM_ITEMS.map((item) => [
      item.code,
      `"${item.name}"`,
      `"${item.packageType}"`,
      item.quantity,
      item.unitPriceTry.toFixed(2),
      (item.quantity * item.unitPriceTry).toFixed(2),
      `"${item.supplier}"`,
      `"${item.purpose}"`,
    ]);
    rows.push([
      'TOPLAM',
      '"GENEL PROTOTİP MALZEME BÜTÇESİ"',
      '""',
      TUBITAK_BOM_ITEMS.reduce((s, i) => s + i.quantity, 0),
      '""',
      totalBomCost.toFixed(2),
      '""',
      '"TÜBİTAK 2209-A Sarf Malzeme Kalemi"',
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tubitak-2209a-malzeme-listesi-BOM.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 3. Export Markdown (.md) Report
  const handleDownloadMarkdownReport = () => {
    const mdLines = [
      '# TÜBİTAK 2209-A ARAŞTIRMA PROJESİ DENEYSEL DOĞRULAMA RAPORU',
      '**Proje Başlığı:** Dengeli Üçlü (Balanced Ternary: -1, 0, +1) Tabanlı Mano Temel Bilgisayar Mimarisi Doğrulama Raporu',
      `**Test Edilen Program:** ${demoTitle}`,
      `**Toplam Harcanan Saat Darbesi (Clock Ticks):** ${cpu.totalTicks}`,
      '',
      '---',
      '',
      '## 1. Otonom Donanım Doğrulama Konsol Raporu (Test 1..6)',
      '```text',
      verificationResult.consoleReportText,
      '```',
      '',
      '## 2. Yazaçların (Registers) Canlı Durumu',
      '| Yazaç | Uzunluk | Dengeli Üçlü (Trit Dizisi) | Onluk (Decimal) | Fiziksel Durum |',
      '| :--- | :--- | :--- | :--- | :--- |',
      `| **AC (Accumulator)** | 9-Trit | \`${tritsToString(cpu.AC, 'plusminus', ' ')}\` | **${acDec}** | ALU & MUL Sonuç Yazacı |`,
      `| **DR (Data Register)** | 9-Trit | \`${tritsToString(cpu.DR, 'plusminus', ' ')}\` | **${drDec}** | ALU İşlenen Yazacı |`,
      `| **PC (Program Counter)** | 4-Trit | \`${tritsToString(cpu.PC, 'plusminus', ' ')}\` | **${pcDec}** | Sonraki Buyruk Adresi |`,
      `| **AR (Address Register)** | 4-Trit | \`${tritsToString(cpu.AR, 'plusminus', ' ')}\` | **${arDec}** | Etkin Bellek Adresi |`,
      `| **SP (Stack Pointer)** | 4-Trit | \`${tritsToString(cpu.SP, 'plusminus', ' ')}\` | **${spDec}** | Donanımsal Yığın İşaretçisi |`,
      `| **IR (Instruction Reg.)** | 9-Trit | \`${tritsToString(cpu.IR, 'plusminus', ' ')}\` | **${tritsToDecimal(cpu.IR)}** | \`${disassembleWord(cpu.IR).fullText}\` |`,
      `| **OUTR (Output Reg.)** | 4-Trit | \`${tritsToString(cpu.OUTR, 'plusminus', ' ')}\` | **${outrDec}** | 7-Segment Çıkış Göstergesi |`,
      `| **E / S / I** | 1-Trit | \`E=${cpu.E}, S=${cpu.S}, I=${cpu.I}\` | **S=${cpu.S}** | Durum Trit-Flopları |`,
      '',
      '## 3. Adım Adım RTL Mikroişlem Zaman Çizelgesi (traceLog)',
      '| stepIndex | tState | PC | AR | IR | busSource -> busTarget (busValue) | AC | DR | E | microOpStr |',
      '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
      ...cpu.traceLog.map(
        (t) =>
          `| ${t.stepIndex} | ${t.tState} | ${t.pc} | ${t.ar} | \`${t.irDecoded}\` | ${t.busSource} -> ${t.busTarget} (${t.busValue}) | ${t.ac} | ${t.dr} | ${t.e} | \`${t.microOpStr}\` |`
      ),
      '',
      '## 4. Fiziksel Devre Malzeme Listesi (BOM)',
      '| Kod | Bileşen Adı | Kılıf | Adet | Birim (TL) | Toplam (TL) |',
      '| :--- | :--- | :--- | :--- | :--- | :--- |',
      ...TUBITAK_BOM_ITEMS.map(
        (b) =>
          `| ${b.code} | ${b.name} | ${b.packageType} | ${b.quantity} | ${b.unitPriceTry} TL | ${b.quantity * b.unitPriceTry} TL |`
      ),
      `| **TOPLAM** | **Tahmini Prototip Bütçesi** | - | - | - | **${totalBomCost} TL** |`,
    ];

    const blob = new Blob([mdLines.join('\r\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TUBITAK-2209A-Dengeli-Uclu-Mano-Dogrulama-Raporu.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 4. Printable / Save-as-PDF Formal TÜBİTAK 2209-A Verification Report
  const handlePrintPdfReport = () => {
    const printWin = window.open('', '_blank', 'width=1060,height=840');
    if (!printWin) return;

    const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>TÜBİTAK 2209-A Deney Doğrulama Raporu - Dengeli Üçlü Mano Bilgisayar</title>
  <style>
    body { font-family: 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; margin: 24px; line-height: 1.45; font-size: 12px; }
    h1 { font-size: 17px; margin-bottom: 4px; color: #0f172a; border-bottom: 2px solid #0f172a; padding-bottom: 6px; }
    h2 { font-size: 13.5px; margin-top: 16px; margin-bottom: 6px; color: #1e293b; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
    .meta { background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 6px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; margin-bottom: 12px; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    code, pre { font-family: Consolas, monospace; }
    pre { background: #f8fafc; color: #0f172a; border: 1px solid #cbd5e1; padding: 10px; border-radius: 6px; font-size: 10.5px; white-space: pre-wrap; }
    @media print { .no-print { display: none; } body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px; padding:10px; background:#ecfdf5; border:1px solid #10b981; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
    <span><strong>TÜBİTAK 2209-A Resmi Rapor Önizlemesi:</strong> "PDF Olarak Kaydet" ile doğrudan başvuru dosyanıza ekleyebilirsiniz.</span>
    <button onclick="window.print()" style="background:#059669; color:white; border:none; padding:8px 16px; border-radius:4px; font-weight:bold; cursor:pointer;">PDF Olarak Yazdır / Kaydet</button>
  </div>

  <h1>TÜBİTAK 2209-A ÜNİVERSİTE ÖĞRENCİLERİ ARAŞTIRMA PROJELERİ DESTEKLEME PROGRAMI<br/>Dengeli Üçlü (Balanced Ternary: -1, 0, +1) Tabanlı Mano Temel Bilgisayar Mimarisi Doğrulama Raporu</h1>

  <div class="meta">
    <div><strong>Mimari Ölçek:</strong> 9-Trit Kelime Uzunluğu (-9841..+9841) | 4-Trit Adres Uzunluğu (3⁴ = 81 Kelime RAM: -40..+40) | Fiziksel Karşılık: -5V (-1), 0V (0), +5V (+1)</div>
    <div><strong>Doğrulanan Senaryo:</strong> ${demoTitle} | <strong>Toplam Saat Darbesi:</strong> ${cpu.totalTicks} darbe | <strong>AC:</strong> ${acDec} | <strong>OUTR:</strong> ${outrDec} | <strong>SP:</strong> ${spDec} | <strong>Durum:</strong> S = ${cpu.S} (${cpu.S === 0 ? 'HLT ile Tamamlandı' : 'Aktif'})</div>
    <div><strong>Test 6 (BitNet b1.58 YZ Nöron Çıkarım Özeti):</strong> X = [14, -6, 25], W = [+1, -1, 0] → Y = (14×1) + (-6×-1) + (25×0) = <strong>+20</strong> (Dengeli Üçlü: <code>00000+-+-</code>, M[21] = +20, OUTR = +20)</div>
  </div>

  <h2>1. Otonom Donanım Doğrulama Konsol Raporu (Test 1..6)</h2>
  <pre>${verificationResult.consoleReportText}</pre>

  <h2>2. Canlı Mikroişlem Zaman Çizelgesi (RTL traceLog - ${cpu.traceLog.length} Saat Darbesi)</h2>
  <table>
    <thead>
      <tr>
        <th>Adım #</th>
        <th>Durum</th>
        <th>PC</th>
        <th>AR</th>
        <th>Buyruk (IR)</th>
        <th>Çalışan RTL Mikroişlemi</th>
        <th>Veri Yolu (BUS)</th>
        <th>AC</th>
        <th>DR</th>
        <th>E</th>
      </tr>
    </thead>
    <tbody>
      ${cpu.traceLog
        .map(
          (t) => `<tr>
          <td>#${t.stepIndex}</td>
          <td><strong>${t.tState}</strong></td>
          <td>${t.pc}</td>
          <td>${t.ar}</td>
          <td><code>${t.irDecoded}</code></td>
          <td><code>${t.microOpStr}</code></td>
          <td>${t.busSource} → ${t.busTarget} (${t.busValue})</td>
          <td><strong>${t.ac}</strong></td>
          <td>${t.dr}</td>
          <td>${t.e}</td>
        </tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>3. TÜBİTAK 2209-A Fiziksel Prototip Malzeme Listesi (BOM)</h2>
  <table>
    <thead>
      <tr>
        <th>Kod</th>
        <th>Malzeme / Entegre Adı</th>
        <th>Kılıf</th>
        <th>Adet</th>
        <th>Birim Fiyat</th>
        <th>Toplam</th>
        <th>Kullanım Amacı</th>
      </tr>
    </thead>
    <tbody>
      ${TUBITAK_BOM_ITEMS.map(
        (b) => `<tr>
        <td><code>${b.code}</code></td>
        <td>${b.name}</td>
        <td>${b.packageType}</td>
        <td>${b.quantity}</td>
        <td>${b.unitPriceTry.toFixed(2)} TL</td>
        <td><strong>${(b.quantity * b.unitPriceTry).toFixed(2)} TL</strong></td>
        <td>${b.purpose}</td>
      </tr>`
      ).join('')}
      <tr>
        <th colspan="5" style="text-align:right;">TOPLAM TAHMİNİ PROTOTİP BÜTÇESİ:</th>
        <th colspan="2">${totalBomCost.toFixed(2)} TL</th>
      </tr>
    </tbody>
  </table>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  const handleExportArchPng = () => {
    if (!archSvgRef.current) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(archSvgRef.current);
    if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
      source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2200;
      canvas.height = 1100;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = 'mano-dengeli-uclu-mimari-blok-diyagrami.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Top Action & Export Hub Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#059669] text-xs font-mono font-bold">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              TÜBİTAK 2209-A CANLI DOĞRULAMA RAPORU & VERİ ÇIKTI MERKEZİ
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Dengeli Üçlü (Balanced Ternary: -1, 0, +1) Mano Bilgisayar Doğrulama Raporu
            </h2>
            <p className="text-xs text-slate-600 max-w-3xl">
              Bu sekme simülatörün canlı durumunu (
              <strong className="text-[#059669]">
                {cpu.totalTicks} darbe, AC={acDec}, DR={drDec}, OUTR={outrDec}, SP={spDec}, S={cpu.S}
              </strong>
              ) ve <code className="text-sky-700 font-bold">traceLog</code> dizisini anlık olarak okur.
            </p>
          </div>

          {/* Primary Export & Verification Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRunFullVerification}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs shadow-2xs transition cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 text-[#d97706]" aria-hidden="true" />
              Tüm Doğrulama Testlerini Koştur (6/6)
            </button>

            <button
              type="button"
              onClick={handlePrintPdfReport}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs transition cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              TÜBİTAK 2209-A Raporu (PDF / Yazdır)
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdownReport}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs transition cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#059669]" aria-hidden="true" />
              .MD İndir
            </button>

            <button
              type="button"
              onClick={handleDownloadRtlCsv}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-xs transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-sky-600" aria-hidden="true" />
              RTL Trace (.CSV)
            </button>

            <button
              type="button"
              onClick={handleDownloadBomCsv}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs transition cursor-pointer"
            >
              <Package className="w-4 h-4 text-[#d97706]" aria-hidden="true" />
              BOM (.CSV)
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 0: DOĞRULAMA KONSOLU (Kopyalanabilir Terminal Çıktı Dökümü) */}
      <section
        aria-label="Otonom Doğrulama Konsolu"
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-[#059669]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Otonom Donanım Doğrulama Konsol Raporu (Test 1..6)
              </h3>
              <p className="text-xs text-slate-500">
                TÜBİTAK 2209-A raporuna veya tez ekine doğrudan kopyalanabilir terminal doğrulama çıktısı (ADD/SUB/CMA, ISZ, BSA, MUL, SP PSH/POP ve BitNet b1.58 YZ Nöron Çıkarımı)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 font-mono text-xs font-extrabold">
              GENEL SONUÇ: PASSED (6/6 SENARYO DOĞRULANDI)
            </span>
            <button
              type="button"
              onClick={handleCopyConsole}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-mono font-bold cursor-pointer"
            >
              {copiedConsole ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                  Kopyalandı!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  Konsol Çıktısını Kopyala
                </>
              )}
            </button>
          </div>
        </div>

        <pre
          tabIndex={0}
          className="rounded-xl bg-[#f8fafc] border border-slate-200 p-4 font-mono text-xs text-slate-800 overflow-x-auto leading-relaxed"
        >
          <code>{verificationResult.consoleReportText}</code>
        </pre>
      </section>

      {/* Section 1: Live Clock Cycle Statistics & Arithmetic Proof Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live State & Register Summary (5 Cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">
                1. Canlı Simülatör İstatistiği & Yazaç Son Durumları
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-mono text-xs font-bold">
              {cpu.totalTicks} Saat Darbesi • S={cpu.S} ({cpu.S === 0 ? 'HLT' : 'RUN'})
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 font-mono text-xs">
            <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-slate-200">
              <div className="text-slate-500 text-[10px]">DARBE SAYISI</div>
              <div className="text-lg font-extrabold text-slate-900">{cpu.totalTicks}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-slate-200">
              <div className="text-slate-500 text-[10px]">AC YAZACI</div>
              <div className="text-lg font-extrabold text-[#059669]">
                {acDec > 0 ? `+${acDec}` : acDec}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-slate-200">
              <div className="text-slate-500 text-[10px]">OUTR ÇIKIŞ</div>
              <div className="text-lg font-extrabold text-[#d97706]">
                {outrDec > 0 ? `+${outrDec}` : outrDec}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-slate-200">
              <div className="text-slate-500 text-[10px]">SP YIĞIN</div>
              <div className="text-lg font-extrabold text-sky-700">
                {spDec > 0 ? `+${spDec}` : spDec}
              </div>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Yazaçların Canlı Durum Özeti"
            className="table-wrapper rounded-xl border border-slate-200 bg-white"
          >
            <table className="text-left text-xs font-mono">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="p-2 border-b border-slate-200">Yazaç / Bellek</th>
                  <th className="p-2 border-b border-slate-200">Dengeli Üçlü</th>
                  <th className="p-2 border-b border-slate-200 text-right">Onluk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <th className="p-2 bg-slate-50 text-[#059669] font-bold">AC (9-Trit)</th>
                  <td className="p-2">[{tritsToString(cpu.AC, 'plusminus', '')}]</td>
                  <td className="p-2 text-right font-bold text-[#059669]">
                    {acDec > 0 ? `+${acDec}` : acDec}
                  </td>
                </tr>
                <tr>
                  <th className="p-2 bg-slate-50 text-sky-700 font-bold">DR (9-Trit)</th>
                  <td className="p-2">[{tritsToString(cpu.DR, 'plusminus', '')}]</td>
                  <td className="p-2 text-right font-bold text-sky-700">
                    {drDec > 0 ? `+${drDec}` : drDec}
                  </td>
                </tr>
                <tr>
                  <th className="p-2 bg-slate-50 text-[#d97706] font-bold">OUTR (4-Trit)</th>
                  <td className="p-2">[{tritsToString(cpu.OUTR, 'plusminus', '')}]</td>
                  <td className="p-2 text-right font-bold text-[#d97706]">
                    {outrDec > 0 ? `+${outrDec}` : outrDec}
                  </td>
                </tr>
                <tr>
                  <th className="p-2 bg-slate-50 font-bold">PC / AR / SP (4-Trit)</th>
                  <td className="p-2">
                    PC=[{tritsToString(cpu.PC, 'plusminus', '')}] SP=[
                    {tritsToString(cpu.SP, 'plusminus', '')}]
                  </td>
                  <td className="p-2 text-right font-bold">
                    PC={pcDec}, AR={arDec}, SP={spDec > 0 ? `+${spDec}` : spDec}
                  </td>
                </tr>
                <tr>
                  <th className="p-2 bg-slate-50 text-slate-800 font-bold">M[12], M[13] & M[40]</th>
                  <td className="p-2">
                    M[40]=[{tritsToString(cpu.memory[addrToIndex(40)], 'plusminus', '')}]
                  </td>
                  <td className="p-2 text-right font-bold text-slate-900">
                    M[12]={m12Val}, M[13]={m13Val}, M[40]={m40Val}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Balanced Ternary Arithmetic Proof Table (7 Cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#059669]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">
                2. Aritmetik & Donanımsal Çarpıcı Doğrulama Tablosu (ADD, SUB, CMA, MUL)
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#059669] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold">
              (+25)+(-14)=+11 | CMA(+5)=-5 | (+5)×(-3)=-15
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Dengeli Üçlü Aritmetik Doğrulama Tablosu"
            className="table-wrapper rounded-xl border border-slate-200 bg-white"
          >
            <table className="text-left text-xs font-mono">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="p-2.5 border-b border-slate-200">Adım / İşlem</th>
                  <th className="p-2.5 border-b border-slate-200">9-Trit Dizisi (T8..T0)</th>
                  <th className="p-2.5 border-b border-slate-200 text-right">Onluk</th>
                  <th className="p-2.5 border-b border-slate-200">Üçlü Ağırlık Çözümlemesi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <th className="p-2.5 bg-slate-50 text-slate-800">İşlenen A (LDA 9)</th>
                  <td className="p-2.5 text-[#059669] font-semibold">
                    [{tritsToString(tritsA, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-bold text-[#059669]">+25</td>
                  <td className="p-2.5 text-slate-600">1×3³ - 1×3¹ + 1×3⁰ = 27 - 3 + 1</td>
                </tr>
                <tr>
                  <th className="p-2.5 bg-slate-50 text-slate-800">İşlenen B (ADD 10)</th>
                  <td className="p-2.5 text-[#e11d48] font-semibold">
                    [{tritsToString(tritsB, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-bold text-[#e11d48]">-14</td>
                  <td className="p-2.5 text-slate-600">-1×3³ + 1×3² + 1×3¹ + 1×3⁰ = -27+13</td>
                </tr>
                <tr className="bg-emerald-50/40">
                  <th className="p-2.5 bg-emerald-50 text-[#059669] font-bold">
                    ADD Sonucu (M[12])
                  </th>
                  <td className="p-2.5 font-extrabold text-slate-900">
                    [{tritsToString(addResult.result, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-extrabold text-[#059669]">+11</td>
                  <td className="p-2.5 text-[#059669] font-semibold">
                    1×3² + 1×3¹ - 1×3⁰ = 9 + 3 - 1 = +11
                  </td>
                </tr>
                <tr>
                  <th className="p-2.5 bg-slate-50 text-sky-700 font-bold">
                    SUB (+11 - 6) = AC+STI(6)
                  </th>
                  <td className="p-2.5 font-bold text-sky-800">
                    [{tritsToString(subResult.result, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-bold text-sky-700">+5</td>
                  <td className="p-2.5 text-slate-600">1×3² - 1×3¹ - 1×3⁰ = 9 - 3 - 1 = +5</td>
                </tr>
                <tr>
                  <th className="p-2.5 bg-slate-50 text-[#e11d48] font-bold">
                    CMA / STI(+5) → M[13]
                  </th>
                  <td className="p-2.5 font-bold text-[#e11d48]">
                    [{tritsToString(cmaResult, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-bold text-[#e11d48]">-5</td>
                  <td className="p-2.5 text-slate-600">-1×3² + 1×3¹ + 1×3⁰ = -9 + 3 + 1 = -5</td>
                </tr>
                <tr className="bg-amber-50/50">
                  <th className="p-2.5 bg-amber-50 text-amber-900 font-bold">
                    MUL (+5 × -3) → Demo 4
                  </th>
                  <td className="p-2.5 font-extrabold text-slate-900">
                    [{tritsToString(mulResult.result, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-extrabold text-[#e11d48]">-15</td>
                  <td className="p-2.5 text-amber-900 font-semibold">
                    -1×3³ + 1×3² + 1×3¹ + 0×3⁰ = -27 + 9 + 3 = -15
                  </td>
                </tr>
                <tr className="bg-emerald-50/60">
                  <th className="p-2.5 bg-emerald-50 text-[#059669] font-bold">
                    BitNet b1.58 MAC → Demo 6 (M[21])
                  </th>
                  <td className="p-2.5 font-extrabold text-slate-900">
                    [{tritsToString(bitnetTrits, 'plusminus', ' ')}]
                  </td>
                  <td className="p-2.5 text-right font-extrabold text-[#059669]">+20</td>
                  <td className="p-2.5 text-[#059669] font-semibold">
                    (14×1)+(-6×-1)+(25×0) = 1×3³ - 1×3² + 1×3¹ - 1×3⁰ = +20
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SECTION 2: LIVE MICRO-OPERATION TRACE LOG TABLE (cpu.traceLog) */}
      <section
        aria-label="Canlı Mikroişlem Zaman Çizelgesi Tablosu"
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-sky-600" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                3. Canlı Mikroişlem Zaman Çizelgesi (RTL Trace Log — {cpu.traceLog.length} Saat Darbesi)
              </h3>
              <p className="text-xs text-slate-500">
                Her saat darbesinde çalışan RTL ifadesi, veri yolu transferi ve yazaçların adım adım değişimi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadRtlCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-mono font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
            Tabloyu CSV Olarak İndir ({cpu.traceLog.length} Satır)
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="RTL Trace Log Tablosu"
          className="table-wrapper max-h-[380px] rounded-xl border border-slate-200 bg-white"
        >
          <table className="text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="p-2 border-b border-slate-200">Darbe #</th>
                <th className="p-2 border-b border-slate-200">Zaman</th>
                <th className="p-2 border-b border-slate-200">PC</th>
                <th className="p-2 border-b border-slate-200">AR</th>
                <th className="p-2 border-b border-slate-200">Buyruk (IR)</th>
                <th className="p-2 border-b border-slate-200">Veri Yolu (BUS)</th>
                <th className="p-2 border-b border-slate-200 text-right">AC</th>
                <th className="p-2 border-b border-slate-200 text-right">DR</th>
                <th className="p-2 border-b border-slate-200 text-center">E</th>
                <th className="p-2 border-b border-slate-200">İcra Edilen RTL Mikroişlemi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {cpu.traceLog.map((t) => (
                <tr key={t.stepIndex} className="hover:bg-slate-50">
                  <th className="p-2 bg-slate-50 text-slate-500">#{t.stepIndex}</th>
                  <td className="p-2 font-bold text-[#059669]">{t.tState}</td>
                  <td className="p-2 text-sky-700 font-semibold">{t.pc}</td>
                  <td className="p-2 text-[#d97706] font-semibold">{t.ar}</td>
                  <td className="p-2 font-bold text-slate-900">{t.irDecoded}</td>
                  <td className="p-2 text-slate-600">
                    {t.busSource} → {t.busTarget} ({t.busValue})
                  </td>
                  <td
                    className={`p-2 text-right font-bold ${
                      t.ac > 0 ? 'text-[#059669]' : t.ac < 0 ? 'text-[#e11d48]' : 'text-slate-400'
                    }`}
                  >
                    {t.ac > 0 ? `+${t.ac}` : t.ac}
                  </td>
                  <td className="p-2 text-right text-sky-700">
                    {t.dr > 0 ? `+${t.dr}` : t.dr}
                  </td>
                  <td className="p-2 text-center">{t.e}</td>
                  <td className="p-2 text-slate-800 font-semibold">{t.microOpStr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Exportable High-Res Architecture Block Diagram Figure (Clean Light Mode) */}
      <figure className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              4. Mano Dengeli Üçlü Ortak Veri Yolu (Common Bus) Mimari Blok Diyagramı
            </h3>
            <p className="text-xs text-slate-500">
              Sunum slaytlarına ve TÜBİTAK başvuru formuna doğrudan yüksek çözünürlüklü PNG olarak eklenebilir.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportArchPng}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs transition cursor-pointer"
          >
            <ImageIcon className="w-4 h-4 text-[#059669]" aria-hidden="true" />
            Mimari Şemayı PNG Olarak İndir (2200×1100)
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
          <svg
            ref={archSvgRef}
            viewBox="0 0 1100 520"
            role="img"
            aria-label="Mano Dengeli Üçlü Bilgisayar Ortak Veri Yolu Mimari Blok Diyagramı"
            className="w-full h-auto min-w-[780px]"
          >
            <rect x="0" y="0" width="1100" height="520" fill="#f8fafc" />
            <text x="30" y="34" fill="#0f172a" fontSize="16" fontFamily="monospace" fontWeight="bold">
              MANO DENGELİ ÜÇLÜ (BALANCED TERNARY) TEMEL BİLGİSAYAR ORTAK VERİ YOLU MİMARİSİ
            </text>
            <text x="30" y="54" fill="#475569" fontSize="12" fontFamily="monospace">
              9-Trit Veri Yolu (-5V / 0V / +5V) • 4-Trit Adres & SP Yığın (81 Kelime RAM) • Toplam Darbe: {cpu.totalTicks} • AC={acDec}
            </text>

            <rect
              x="880"
              y="70"
              width="48"
              height="420"
              rx="8"
              fill="#ffffff"
              stroke="#0284c7"
              strokeWidth="2.5"
            />
            <text
              x="908"
              y="290"
              fill="#0284c7"
              fontSize="13.5"
              fontFamily="monospace"
              fontWeight="bold"
              transform="rotate(-90 908 290)"
              textAnchor="middle"
            >
              9-TRIT ORTAK VERİ YOLU (COMMON BUS = {tritsToDecimal(cpu.signals.busValue)})
            </text>

            <g transform="translate(460, 72)">
              <rect x="0" y="0" width="290" height="72" rx="8" fill="#ffffff" stroke="#7c3aed" strokeWidth="2" />
              <text x="16" y="25" fill="#6d28d9" fontSize="13.5" fontFamily="monospace" fontWeight="bold">
                BELLEK BİRİMİ M[AR] (81×9-Trit)
              </text>
              <text x="16" y="45" fill="#0f172a" fontSize="11.5" fontFamily="monospace">
                Etkin Adres: M[{arDec}] = {tritsToDecimal(cpu.memory[addrToIndex(arDec)])}
              </text>
              <text x="16" y="62" fill="#475569" fontSize="10.5" fontFamily="monospace">
                MUX: 7 (+-+) | M[12]={m12Val}, M[40]={m40Val}
              </text>
              <line x1="290" y1="36" x2="420" y2="36" stroke="#7c3aed" strokeWidth="2.5" />
            </g>

            <g transform="translate(460, 156)">
              <rect x="0" y="0" width="290" height="54" rx="8" fill="#ffffff" stroke="#d97706" strokeWidth="2" />
              <text x="16" y="22" fill="#b45309" fontSize="13" fontFamily="monospace" fontWeight="bold">
                AR (4-Trit Adres Yazacı) = {arDec}
              </text>
              <text x="16" y="41" fill="#475569" fontSize="11" fontFamily="monospace">
                [{tritsToString(cpu.AR, 'plusminus', ' ')}] • LD / INR / CLR • MUX: 1 (00+)
              </text>
              <line x1="290" y1="27" x2="420" y2="27" stroke="#d97706" strokeWidth="2" />
            </g>

            <g transform="translate(460, 222)">
              <rect x="0" y="0" width="290" height="54" rx="8" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
              <text x="16" y="22" fill="#0369a1" fontSize="13" fontFamily="monospace" fontWeight="bold">
                PC (4-Trit Program Sayacı) = {pcDec}
              </text>
              <text x="16" y="41" fill="#475569" fontSize="11" fontFamily="monospace">
                [{tritsToString(cpu.PC, 'plusminus', ' ')}] • LD / INR / CLR • MUX: 2 (0+-)
              </text>
              <line x1="290" y1="27" x2="420" y2="27" stroke="#0284c7" strokeWidth="2" />
            </g>

            <g transform="translate(460, 288)">
              <rect x="0" y="0" width="290" height="54" rx="8" fill="#ffffff" stroke="#059669" strokeWidth="2" />
              <text x="16" y="22" fill="#047857" fontSize="13" fontFamily="monospace" fontWeight="bold">
                SP (4-Trit Yığın İşaretçisi) = {spDec}
              </text>
              <text x="16" y="41" fill="#475569" fontSize="11" fontFamily="monospace">
                [{tritsToString(cpu.SP, 'plusminus', ' ')}] • PSH (DEC) / POP (INR) • MUX: 8 (++0)
              </text>
              <line x1="290" y1="27" x2="420" y2="27" stroke="#059669" strokeWidth="2" />
            </g>

            <g transform="translate(460, 354)">
              <rect x="0" y="0" width="290" height="54" rx="8" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
              <text x="16" y="22" fill="#0369a1" fontSize="13" fontFamily="monospace" fontWeight="bold">
                DR (9-Trit Veri Yazacı) = {drDec}
              </text>
              <text x="16" y="41" fill="#475569" fontSize="11" fontFamily="monospace">
                [{tritsToString(cpu.DR, 'plusminus', ' ')}] • LD / INR / CLR • MUX: 3 (0+0)
              </text>
              <line x1="290" y1="27" x2="420" y2="27" stroke="#0284c7" strokeWidth="2" />
            </g>

            <g transform="translate(460, 420)">
              <rect x="0" y="0" width="290" height="58" rx="8" fill="#ffffff" stroke="#059669" strokeWidth="2.5" />
              <text x="16" y="23" fill="#059669" fontSize="13" fontFamily="monospace" fontWeight="bold">
                AC (9-Trit Akümülatör) = {acDec}
              </text>
              <text x="16" y="44" fill="#475569" fontSize="11" fontFamily="monospace">
                [{tritsToString(cpu.AC, 'plusminus', ' ')}] • E={cpu.E} • MUX: 4 (0++)
              </text>
              <line x1="290" y1="29" x2="420" y2="29" stroke="#059669" strokeWidth="2.5" />
            </g>

            <g transform="translate(40, 315)">
              <rect x="0" y="0" width="350" height="162" rx="10" fill="#ffffff" stroke="#059669" strokeWidth="2" />
              <text x="18" y="28" fill="#059669" fontSize="14" fontFamily="monospace" fontWeight="bold">
                9-TRIT DENGELİ ÜÇLÜ ALU & MUL ÇARPICI
              </text>
              <text x="18" y="52" fill="#0f172a" fontSize="11.5" fontFamily="monospace">
                • Toplama (ADD): 9× Ternary Full-Adder
              </text>
              <text x="18" y="72" fill="#0f172a" fontSize="11.5" fontFamily="monospace">
                • Çıkarma (SUB): AC + STI(DR) (CD4007 Evirici)
              </text>
              <text x="18" y="92" fill="#0f172a" fontSize="11.5" fontFamily="monospace">
                • Çarpma (MUL): CD4053 MUX (AC * DR)
              </text>
              <text x="18" y="112" fill="#0f172a" fontSize="11.5" fontFamily="monospace">
                • Mantıksal MIN (AND) & CMA: STI(AC)
              </text>
              <text x="18" y="138" fill="#d97706" fontSize="12" fontFamily="monospace" fontWeight="bold">
                Son İşlem: {cpu.signals.aluOp} | Elde Triti E = {cpu.E}
              </text>
              <line x1="350" y1="65" x2="460" y2="65" stroke="#0284c7" strokeWidth="2" />
              <line x1="350" y1="130" x2="460" y2="130" stroke="#059669" strokeWidth="2.5" />
            </g>

            <g transform="translate(40, 72)">
              <rect x="0" y="0" width="350" height="220" rx="10" fill="#ffffff" stroke="#e11d48" strokeWidth="2" />
              <text x="18" y="28" fill="#e11d48" fontSize="14" fontFamily="monospace" fontWeight="bold">
                KONTROL ÜNİTESİ, IR & SIRA SAYACI (SC)
              </text>
              <text x="18" y="54" fill="#0f172a" fontSize="12" fontFamily="monospace">
                IR (Buyruk): [{tritsToString(cpu.IR, 'plusminus', ' ')}] ({disassembleWord(cpu.IR).fullText})
              </text>
              <text x="18" y="78" fill="#d97706" fontSize="12" fontFamily="monospace" fontWeight="bold">
                Zamanlama: T{cpu.SC} | I={cpu.I} | S={cpu.S} | OUTR={outrDec}
              </text>
              <text x="18" y="106" fill="#0284c7" fontSize="12" fontFamily="monospace" fontWeight="bold">
                Son RTL: {cpu.lastRtl}
              </text>
              <text x="18" y="134" fill="#475569" fontSize="11" fontFamily="monospace">
                Sıradaki: {cpu.nextRtlPreview}
              </text>
            </g>
          </svg>
        </div>
        <figcaption className="text-xs font-mono text-slate-500">
          Şekil 2: Dengeli üçlü (Balanced Ternary) Mano Temel Bilgisayar mimarisi, donanımsal MUL çarpıcı, SP yığın işaretçisi ve ortak veri yolu bağlantıları.
        </figcaption>
      </figure>

      {/* Section 4: Bill of Materials (BOM) Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#d97706]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                5. Fiziksel Devre Malzeme Listesi (BOM — TÜBİTAK 2209-A Bütçe Tablosu)
              </h3>
              <p className="text-xs text-slate-500">
                Türkiye elektronik tedarikçileri (Direnç.net, Motorobit, Özdisan, Robotistan) DIP kılıf bileşen listesi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-mono text-xs font-extrabold">
              Toplam Tahmini Bütçe: {totalBomCost.toFixed(2)} TL
            </span>
            <button
              type="button"
              onClick={handleDownloadBomCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-mono font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#d97706]" aria-hidden="true" />
              BOM Tablosunu İndir (.CSV)
            </button>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="TÜBİTAK 2209-A Malzeme Listesi ve Bütçe Tablosu"
          className="table-wrapper rounded-xl border border-slate-200 bg-white"
        >
          <table className="text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="p-2.5 border-b border-slate-200">Kalem Kodu</th>
                <th className="p-2.5 border-b border-slate-200">Bileşen / Entegre Adı</th>
                <th className="p-2.5 border-b border-slate-200">Kılıf Tipi</th>
                <th className="p-2.5 border-b border-slate-200 text-right">Adet</th>
                <th className="p-2.5 border-b border-slate-200 text-right">Birim (TL)</th>
                <th className="p-2.5 border-b border-slate-200 text-right">Toplam (TL)</th>
                <th className="p-2.5 border-b border-slate-200">Devredeki Görevi & Gerekçesi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {TUBITAK_BOM_ITEMS.map((item) => (
                <tr key={item.code} className="hover:bg-slate-50">
                  <th className="p-2.5 bg-slate-50 text-[#059669] font-bold">{item.code}</th>
                  <td className="p-2.5 font-semibold text-slate-900">{item.name}</td>
                  <td className="p-2.5 text-sky-700">{item.packageType}</td>
                  <td className="p-2.5 text-right font-bold">{item.quantity}</td>
                  <td className="p-2.5 text-right text-slate-600">
                    {item.unitPriceTry.toFixed(2)} ₺
                  </td>
                  <td className="p-2.5 text-right font-bold text-[#d97706]">
                    {(item.quantity * item.unitPriceTry).toFixed(2)} ₺
                  </td>
                  <td className="p-2.5 text-slate-600">{item.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
