/**
 * Google Apps Script untuk Dashboard Jadwal Ruang Rapat
 *
 * Cara pakai singkat:
 * 1. Buka Google Sheet yang terhubung dengan Google Form peminjaman ruang rapat.
 * 2. Klik menu Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus isi default, lalu tempel seluruh kode ini dan simpan (Ctrl+S).
 * 4. (Opsional) Jika belum membuat Google Form, jalankan fungsi `buatGoogleFormOtomatis` sekali saja
 *    dari editor Apps Script untuk otomatis membuat Form dengan 5 ruangan & kolom yang sesuai!
 * 5. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me (Saya)
 *    - Who has access: Anyone (Siapa saja) atau Anyone within Kemenkeu
 * 6. Salin URL Web App (/exec) dan masukkan ke tombol Pengaturan di Dashboard.
 */

const SHEET_NAME = 'Form Responses 1'; // Sesuaikan jika nama tab sheet berbeda (misal: 'Form Responses 1' atau 'Responses')

function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  const timeZone = ss.getSpreadsheetTimeZone();

  if (!values || values.length < 2) {
    return jsonOutput({ ok: true, data: [] });
  }

  const headers = values[0].map((h) => String(h).trim());
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every((cell) => cell === '' || cell === null)) continue;

    const record = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c] || 'Kolom_' + c;
      record[key] = formatCellValue(row[c], key, timeZone);
    }
    rows.push(record);
  }

  return jsonOutput({
    ok: true,
    updatedAt: new Date().toISOString(),
    data: rows,
  });
}

function formatCellValue(val, headerName, timeZone) {
  if (val instanceof Date) {
    const lower = headerName.toLowerCase();
    // Jika kolom waktu/jam, kirim format HH:mm
    if (lower.includes('waktu') || lower.includes('jam') || lower.includes('mulai') || lower.includes('selesai')) {
      return Utilities.formatDate(val, timeZone, 'HH:mm');
    }
    // Jika kolom tanggal, kirim format YYYY-MM-DD
    return Utilities.formatDate(val, timeZone, 'yyyy-MM-dd');
  }
  return val === null || val === undefined ? '' : String(val).trim();
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * OPSIONAL: Jalankan fungsi ini SEKALI saja di editor Apps Script
 * jika Anda ingin membuat Google Form baru secara otomatis dan langsung
 * menautkannya ke Spreadsheet ini.
 */
function buatGoogleFormOtomatis() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const form = FormApp.create('Form Peminjaman Ruang Rapat');
  form.setDescription('Silakan isi formulir ini untuk mendaftarkan jadwal penggunaan ruang rapat. Data akan langsung tampil di Dashboard.');

  form.addListItem()
    .setTitle('Ruang Rapat')
    .setChoiceValues([
      'R.R. GOVERNANCE',
      'RISK ROOM',
      'TRANSFORMASI ROOM',
      'COBIT ROOM',
      'OPTIMUS ROOM',
    ])
    .setRequired(true);

  form.addDateItem()
    .setTitle('Tanggal Rapat')
    .setRequired(true);

  form.addTimeItem()
    .setTitle('Waktu Mulai')
    .setRequired(true);

  form.addTimeItem()
    .setTitle('Waktu Selesai')
    .setRequired(true);

  form.addTextItem()
    .setTitle('Kegiatan')
    .setHelpText('Contoh: Rapat Evaluasi Triwulan IV')
    .setRequired(true);

  form.addTextItem()
    .setTitle('Unit')
    .setHelpText('Contoh: IR 7 / Bagian Tata Kelola')
    .setRequired(true);

  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  Logger.log('Form berhasil dibuat!');
  Logger.log('Link Isi Form (untuk pengguna): ' + form.getPublishedUrl());
  Logger.log('Link Edit Form: ' + form.getEditUrl());
}
