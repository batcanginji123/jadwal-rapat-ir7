# Dashboard Jadwal Ruang Rapat Inspektorat VII

Dashboard web untuk menampilkan jadwal ruang rapat. Situs dipublikasikan melalui GitHub Pages:

`https://batcanginji123.github.io/jadwal-rapat-ir7/`

## Menghubungkan data rapat

Situs dapat dibuka tanpa konfigurasi, tetapi jadwal baru tampil setelah sumber data dihubungkan. Untuk penggunaan internal, ikuti panduan [PANDUAN_SETUP.md](PANDUAN_SETUP.md) dan masukkan URL Google Apps Script Web App melalui menu **Pengaturan**. URL tersebut disimpan di browser masing-masing.

Untuk pratinjau dengan data contoh, tambahkan `?demo=1` pada URL. Untuk tampilan TV, tambahkan `?tv=1`.

## Deployment

Workflow GitHub Actions menerbitkan `index.html`, `app.js`, dan `styles.css` ke GitHub Pages setiap kali ada push ke branch `main` atau branch kerja website.

## Pengujian

```powershell
node --test tests\app.test.js
```
