export interface DemoProgram {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  source: string;
}

export const DEMO_PROGRAMS: DemoProgram[] = [
  {
    id: 'balanced-arith',
    title: '1. Pozitif & Negatif Sayı Toplama / Çıkarma',
    subtitle: 'İşaret bitsiz Dengeli Üçlü aritmetik, SUB ve CMA (STI) doğrulaması',
    badge: 'ALU & STI',
    description:
      "Dengeli üçlü sistemde ayrı bir işaret biti yoktur! En yüksek anlamlı sıfır olmayan trit sayının işaretini belirler ve CMA (STI) kapısı tüm tritleri ters çevirerek (+1 ↔ -1) 2'ye tümleme gerektirmeden anında simetrik negatifini üretir.",
    source: `; DEMO 1: İşaret Bitsiz Dengeli Üçlü Aritmetik & STI Testi
; Amaç: (+25) + (-14) = +11, ardından SUB ile +11 - (+6) = +5,
; ve CMA (STI) ile +5 -> -5 dönüşümünü doğrula.

ORG 0
      LDA SAYI_A     ; AC <- +25 (000+--0+-)
      ADD SAYI_B     ; AC <- +25 + (-14) = +11
      STA ARA_TOP    ; M[12] <- +11
      SUB SAYI_C     ; AC <- +11 - (+6) = +5 (DR'yi STI ile tersleyip toplar!)
      CMA            ; AC <- STI(AC) => +5 anında -5 olur!
      STA SONUC      ; M[13] <- -5
      OUT            ; AC alt 4 tritini (-5) OUTR çıkış yazacına gönder
      HLT            ; S <- 0 (Durdur)

ORG 9
SAYI_A,  DEC 25      ; +25 (Dengeli Üçlü: 000+--0+-)
SAYI_B,  DEC -14     ; -14 (Dengeli Üçlü: 0000--+-+)
SAYI_C,  DEC 6       ; +6  (Dengeli Üçlü: 000000+-0)
ARA_TOP, DEC 0       ; M[12]: Ara toplam (+11) buraya yazılır
SONUC,   DEC 0       ; M[13]: Nihai sonuç (-5) buraya yazılır
END`,
  },
  {
    id: 'isz-loop',
    title: '2. Döngü ile Sayma (ISZ & BUN)',
    subtitle: 'Negatif sayaçtan (-3) sıfıra yaklaşma ve kümülatif toplama',
    badge: 'ISZ & BUN',
    description:
      'Mano mimarisinde ISZ (Increment and Skip if Zero) buyruğu bellekteki negatif sayacı (-3 -> -2 -> -1 -> 0) her adımda 1 arttırır. Sayaç 0 olduğunda BUN buyruğunu atlayarak döngüyü sonlandırır.',
    source: `; DEMO 2: ISZ ve BUN ile Döngüsel Çarpma / Toplama Testi
; Amaç: SAYAC = -3'ten 0'a ulaşana kadar her turda AC'ye +7 ekle (3 * 7 = +21)

ORG 0
      CLA            ; AC <- 0
LOOP, ADD ADIM       ; AC <- AC + 7
      STA TOPLAM     ; Güncel toplamı M[10] adresine kaydet
      ISZ SAYAC      ; M[9] <- M[9] + 1; eğer 0 olduysa sonraki buyruğu atla!
      BUN LOOP       ; Sıfır değilse LOOP (Adres 1) etiketine dallan
      OUT            ; Sonucu OUTR yazacına çıkar
      HLT            ; Döngü bitti, bilgisayarı durdur (AC = +21)

ORG 8
ADIM,   DEC 7        ; Her döngüde eklenecek sabit (+7)
SAYAC,  DEC -3       ; Döngü sayacı (-3 -> -2 -> -1 -> 0)
TOPLAM, DEC 0        ; Sonuç (+21) buraya yazılır
END`,
  },
  {
    id: 'bsa-subroutine',
    title: '3. Alt Program Çağrısı (BSA & Indirect I=+1)',
    subtitle: 'BSA ile dönüş adresi kaydı ve BUN I ile dolaylı geri dönüş',
    badge: 'BSA & I=+1',
    description:
      'BSA (Branch and Save Return Address) buyruğu PC dönüş adresini alt programın ilk adresine (SUBR) yazar ve bir sonraki adrese (SUBR+1) dallanır. Alt program sonunda "BUN SUBR I" (I=+1 Dolaylı Adresleme) ile ana programa geri dönülür.',
    source: `; DEMO 3: BSA Alt Program Çağrısı ve Dolaylı Adresleme (I = +1)
; Amaç: İki sayının mutlak farkını/iki katını alt program ile hesapla

ORG 0
      LDA VERI_1     ; AC <- +8
      BSA IKIKAT     ; Alt programı çağır (Dönüş adresi M[10]'a yazılır, PC <- 11)
      ADD VERI_2     ; Alt programdan döndü! AC (+16) + (-5) = +11
      STA SONUC_M    ; M[8] <- +11
      HLT            ; Bilgisayarı durdur

ORG 6
VERI_1,  DEC 8       ; +8
VERI_2,  DEC -5      ; -5
SONUC_M, DEC 0       ; Ana program sonucu (+11)
TEMP_X,  DEC 0       ; Alt program geçici değişkeni

; --- Alt Program: AC değerini 2 ile çarpar (AC <- AC + AC) ---
ORG 10
IKIKAT,  DEC 0       ; BSA buraya dönüş adresini (PC=2) yazar!
         STA TEMP_X  ; AC'yi yedekle
         ADD TEMP_X  ; AC <- AC + TEMP_X (2 * AC)
         BUN IKIKAT I ; Dolaylı Dallanma (I=+1): M[10] içindeki adrese (2) dön!
END`,
  },
  {
    id: 'mul-hardware',
    title: '4. Donanımsal Üçlü Çarpıcı Testi (MUL)',
    subtitle: 'CD4053 Kısmi Çarpım Çoklayıcısı ile (+5) * (-3) = -15',
    badge: 'MUL (D8)',
    description:
      'Dengeli üçlüde çarpma işlemi CD4053 analog çoklayıcı ile tek saat darbesinde (T5) gerçekleşir: DR triti +1 ise AC olduğu gibi geçer, -1 ise STI(AC) eviricisinden geçer, 0 ise 0V GND olur. (+5) * (-3) = -15 sonucunu doğrular.',
    source: `; DEMO 4: Donanımsal Dengeli Üçlü Çarpıcı (MUL) Testi
; Amaç: SAYI_A (+5) ile SAYI_B (-3) değerlerini MUL buyruğu ile çarp,
; sonucun M[SONUC] == -15 ve OUTR == -15 olduğunu doğrula.

ORG 0
      LDA SAYI_A     ; AC <- +5 (000000+--)
      MUL SAYI_B     ; AC <- AC * DR = (+5) * (-3) = -15 (000000-+-0)
      STA SONUC      ; M[8] <- -15
      OUT            ; OUTR <- -15
      HLT            ; S <- 0 (Durdur)

ORG 6
SAYI_A, DEC 5        ; +5 (Çarpılan)
SAYI_B, DEC -3       ; -3 (Çarpan)
SONUC,  DEC 0        ; M[8]: Çarpım sonucu (-15) buraya yazılır
END`,
  },
  {
    id: 'stack-push-pop',
    title: '5. Donanımsal Yığın (SP / PSH & POP) Testi',
    subtitle: '4-Trit SP ([++++] = +40) ile Yığına İtme (PSH) ve Çekme (POP)',
    badge: 'SP / PSH-POP',
    description:
      'SP (Stack Pointer) yazacı belleğin son hücresinden (Adres +40 / Fiziksel İndeks 80) başlar. PSH buyruğu AC içeriğini M[SP] hücresine yazıp SP\'yi 1 azaltır (+39). POP buyruğu SP\'yi 1 arttırıp (+40) veriyi tekrar AC yazacına çeker.',
    source: `; DEMO 5: Donanımsal Yığın Yazacı (SP) ve PSH / POP Testi
; Amaç: AC <- +25 yükle, PSH ile yığına (M[40]) at, CLA ile AC'yi sıfırla,
; ardından POP ile yığından geri çekip AC == +25 olduğunu doğrula.

ORG 0
      LDA SAYI_A     ; AC <- +25
      PSH            ; T3: AR <- SP (+40), M[40] <- +25 | T4: SP <- +39
      CLA            ; AC <- 0 (Akümülatörü tamamen temizle)
      POP            ; T3: SP <- +40 | T4: AR <- +40, DR <- M[40] | T5: AC <- +25
      OUT            ; OUTR <- +25
      HLT            ; S <- 0 (Durdur, AC tekrar +25!)

ORG 8
SAYI_A, DEC 25       ; Yığına atılacak test verisi (+25)
END`,
  },
  {
    id: 'bitnet-b158-ai',
    title: '6. BitNet (b1.58) YZ Nöron Çıkarımı',
    subtitle: 'Ağırlıklar {-1, 0, +1}: Çarpmasız yapay zeka nöron çıkarımı ve enerji verimli MAC doğrulaması',
    badge: 'BitNet GEMM & PE',
    description:
      'Ağırlıklar {-1, 0, +1}: Çarpmasız yapay zeka nöron çıkarımı ve enerji verimli MAC doğrulaması',
    source: `ORG 0
      LDA X0         ; AC <- 14
      MUL W0         ; AC <- 14 * (+1) = 14
      STA Y          ; Y <- 14
      LDA X1         ; AC <- -6
      MUL W1         ; AC <- -6 * (-1) = +6 (STI ile donanımsal tersleme)
      ADD Y          ; AC <- 14 + 6 = 20
      STA Y          ; Y <- 20
      LDA X2         ; AC <- 25
      MUL W2         ; AC <- 25 * 0 = 0 (Giriş atlandı/sıfırlandı)
      ADD Y          ; AC <- 20 + 0 = 20
      STA Y          ; Nihai Nöron Çıkışı: Y = +20
      OUT            ; Çıkışa gönder (+20)
      HLT            ; Durdur

ORG 15
X0,   DEC 14         ; 1. Girdi (+14)
W0,   DEC 1          ; 1. BitNet Ağırlığı (+1)
X1,   DEC -6         ; 2. Girdi (-6)
W1,   DEC -1         ; 2. BitNet Ağırlığı (-1)
X2,   DEC 25         ; 3. Girdi (+25)
W2,   DEC 0          ; 3. BitNet Ağırlığı (0)
Y,    DEC 0          ; Nöron Çıkış Hücresi (Beklenen: +20)
END`,
  },
];
