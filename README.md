# Muhteşem Üçlü — Dengeli Üçlü (Balanced Ternary) Mano Temel Bilgisayar

M. Morris Mano'nun klasik Temel Bilgisayar mimarisinin **Dengeli Üçlü (`-1, 0, +1` / `-5V, 0V, +5V`)** mantığıyla çalışan interaktif görsel simülatörü, 4× MB-102 breadboard montaj tezgâhı ve RTL doğrulama aracı.

## Tek Tıkla Açılış

- **Doğrudan Tarayıcıda Aç (Sunucu Gerektirmez):** [`muhtesem-uclu.html`](./muhtesem-uclu.html) dosyasını indirip çift tıklayın.
- **Windows Tek Tık Başlatıcı:** [`baslat.bat`](./baslat.bat) dosyasına çift tıklayın. Otomatik olarak yerel sunucuyu (`http://127.0.0.1:5173/`) açıp tarayıcınızda gösterir. Node.js yüklü değilse otomatik olarak `muhtesem-uclu.html` dosyasını açar.

## Özellikler

- **9-Trit Kelime Uzunluğu** ve **4-Trit Adres Uzunluğu** (81 kelimelik RAM: `-40..+40`)
- **Canlı RTL Simülatörü:** `AR`, `PC`, `DR`, `AC`, `IR`, `TR`, `SP`, `INPR`, `OUTR`, `SC (T0..T6)` ve Ortak Veri Yolu
- **4× MB-102 Breadboard Tezgâhı:** Tam 9-Trit `AC[0..8]` & `DR[0..8]`, 3-delikli çift renkli LED'ler ve `BUS[0..8]` ortogonal veri yolu kanalı
- **6 Hazır Doğrulama Testi (`6/6 PASSED`):**
  1. Pozitif & Negatif Toplama / Çıkarma / `CMA`
  2. `ISZ` & `BUN` Döngü Testi
  3. `BSA` Alt Program & Dolaylı Adresleme (`I=+1`)
  4. Donanımsal Çarpıcı (`MUL`)
  5. Yığın Yazacı (`SP` / `PSH` & `POP`)
  6. **BitNet (`b1.58`) Yapay Zeka Nöron Çıkarımı** (`+20`)
- **TÜBİTAK 2209-A Raporu:** PDF yazdırma, Markdown/CSV dışa aktarma ve BOM malzeme listesi

## Geliştirici Komutları

```bash
npm install
npm run dev      # Geliştirme sunucusu
npm run build    # Production derleme (dist/)
npm test         # 6/6 birim ve RTL doğrulama testleri
```
