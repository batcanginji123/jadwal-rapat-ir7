# Panduan Menghubungkan Dashboard ke Google Form

Dashboard mengambil data dari Google Sheet yang menampung hasil input Google Form.

## Struktur Google Form

Gunakan pertanyaan berikut:

1. **Ruang Rapat**: R.R. GOVERNANCE, RISK ROOM, TRANSFORMASI ROOM, COBIT ROOM, atau OPTIMUS ROOM.
2. **Tanggal Rapat**
3. **Waktu Mulai**
4. **Waktu Selesai**
5. **Kegiatan**
6. **Unit**

Jika kolom **Status** diisi `Batal` atau `Ditolak`, baris tersebut tidak ditampilkan.

## Menghubungkan Google Sheet

### Google Apps Script Web App (direkomendasikan)

1. Buka Google Form, pilih tab **Responses** lalu **Link to Sheets**.
2. Dari Google Sheet, buka **Extensions** > **Apps Script**.
3. Salin kode dari [google-apps-script/Code.gs](google-apps-script/Code.gs), lalu simpan.
4. Pilih **Deploy** > **New deployment** > **Web app**.
5. Atur **Execute as** ke `Me`, dan akses sesuai kebijakan organisasi.
6. Salin URL Web App yang berakhiran `/exec`.
7. Pada dashboard, buka **Pengaturan**, pilih **Google Apps Script Web App URL**, masukkan URL, lalu pilih **Simpan & Terapkan**.

### Google Sheet Published CSV

1. Dari Google Sheet pilih **File** > **Share** > **Publish to web**.
2. Pilih tab respons dan format **Comma-separated values (.csv)**.
3. Salin URL CSV.
4. Pada dashboard, buka **Pengaturan**, pilih **Google Sheet Published CSV URL**, masukkan URL, lalu pilih **Simpan & Terapkan**.

Jangan publikasikan data rapat ke publik kecuali kebijakan organisasi mengizinkannya. GitHub Pages hanya meng-host tampilan dashboard; akses ke sumber data ditentukan oleh pengaturan Google.

## Opsi URL

- `?demo=1`: pratinjau dengan jadwal contoh.
- `?tv=1`: tampilan mode TV.
- `?api=URL_APPS_SCRIPT`: sambungkan ke Apps Script lewat URL.
- `?csv=URL_CSV`: sambungkan ke CSV publik.
- `?form=URL_GOOGLE_FORM`: tampilkan tombol menuju Google Form.

## Menjalankan dan menguji secara lokal

```powershell
python -m http.server 8000
```

Buka `http://localhost:8000` atau `http://localhost:8000/?demo=1`. Jalankan pengujian dengan:

```powershell
node --test tests\app.test.js
```
