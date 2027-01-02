/**
 * RihlahQu — Backend Database Google Sheets (Google Apps Script)
 * -------------------------------------------------------------
 * Cara pakai:
 * 1. Buat Google Sheets baru.
 * 2. Buka menu Extensions -> Apps Script, hapus isi default, tempel seluruh kode ini.
 * 3. Ubah PIN_GURU dan APP_TOKEN di bawah sesuai kebutuhan sekolah.
 * 4. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin URL Web App (/exec) lalu masukkan ke .env (VITE_APPS_SCRIPT_URL)
 *    atau tempel langsung di Pengaturan Dashboard Guru pada aplikasi RihlahQu.
 */

var PIN_GURU = 'guru2026';
var APP_TOKEN = 'rihlahqu-smp-2026';
var SPREADSHEET_ID = ''; // Opsional: isi ID spreadsheet jika Apps Script dibuat terpisah

function getTargetSpreadsheet() {
  var ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'Spreadsheet tidak ditemukan. Buka Apps Script dari Google Sheets (Extensions -> Apps Script) atau isi SPREADSHEET_ID.'
    );
  }
  return ss;
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = params.action || '';
  var ss = getTargetSpreadsheet();

  if (action === 'restore') {
    var key = String(params.key || '').trim().toUpperCase();
    if (!key) return jsonResponse({ ok: false, error: 'Key kosong' });

    var summarySheet = getOrCreateSheet(ss, 'Ringkasan Siswa', [
      'Key',
      'Nama',
      'Kelas',
      'NoAbsen',
      'TotalPoin',
      'StarsJSON',
      'HariAktif',
      'LastSync',
    ]);
    var rows = summarySheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toUpperCase() === key) {
        var stars = {};
        try {
          stars = JSON.parse(rows[i][5] || '{}');
        } catch (err) {
          stars = {};
        }
        return jsonResponse({
          ok: true,
          found: true,
          data: {
            key: rows[i][0],
            nama: rows[i][1],
            kelas: rows[i][2],
            noAbsen: String(rows[i][3]),
            totalPoin: Number(rows[i][4]) || 0,
            stars: stars,
            hariAktif: Number(rows[i][6]) || 0,
            lastSync: rows[i][7],
          },
        });
      }
    }
    return jsonResponse({ ok: true, found: false });
  }

  if (action === 'dashboard') {
    if (String(params.pin || '') !== PIN_GURU) {
      return jsonResponse({ ok: false, error: 'PIN Guru salah' });
    }

    var kelasFilter = String(params.kelas || 'Semua').trim();
    var summarySheet = getOrCreateSheet(ss, 'Ringkasan Siswa', [
      'Key',
      'Nama',
      'Kelas',
      'NoAbsen',
      'TotalPoin',
      'StarsJSON',
      'HariAktif',
      'LastSync',
    ]);
    var rihlahSheet = getOrCreateSheet(ss, 'Data Rihlah', [
      'Timestamp',
      'Key',
      'Nama',
      'Kelas',
      'NoAbsen',
      'Semester',
      'Ayat',
      'Skor',
      'Bintang',
      'Salah',
      'JenisSesi',
      'KodeSesi',
    ]);
    var tajwidSheet = getOrCreateSheet(ss, 'Data Tajwid', [
      'Timestamp',
      'Key',
      'Nama',
      'Kelas',
      'NoAbsen',
      'Semester',
      'Topik',
      'Benar',
      'TotalSoal',
      'Skor',
      'Bintang',
      'JenisSesi',
      'KodeSesi',
    ]);
    var setorSheet = getOrCreateSheet(ss, 'Data Setoran', [
      'Timestamp',
      'Key',
      'Nama',
      'Kelas',
      'NoAbsen',
      'Halaman',
      'Surah',
      'Mode',
      'KataTerbuka',
      'TotalKata',
      'Dibantu',
      'Status',
    ]);

    var students = [];
    var sRows = summarySheet.getDataRange().getValues();
    for (var i = 1; i < sRows.length; i++) {
      var kls = String(sRows[i][2]);
      if (kelasFilter !== 'Semua' && kls !== kelasFilter) continue;
      students.push({
        key: sRows[i][0],
        nama: sRows[i][1],
        kelas: kls,
        noAbsen: String(sRows[i][3]),
        totalPoin: Number(sRows[i][4]) || 0,
        hariAktif: Number(sRows[i][6]) || 0,
        lastSync: sRows[i][7],
      });
    }

    var logs = [];
    var rRows = rihlahSheet.getDataRange().getValues();
    for (var r = Math.max(1, rRows.length - 100); r < rRows.length; r++) {
      var rk = String(rRows[r][3]);
      if (kelasFilter !== 'Semua' && rk !== kelasFilter) continue;
      logs.push({
        kategori: 'Susun Ayat',
        timestamp: rRows[r][0],
        nama: rRows[r][2],
        kelas: rk,
        noAbsen: String(rRows[r][4]),
        materi: rRows[r][6],
        skor: Number(rRows[r][7]) || 0,
        bintang: Number(rRows[r][8]) || 0,
        jenisSesi: rRows[r][10] || 'Latihan',
        kodeSesi: rRows[r][11] || '-',
      });
    }

    var tRows = tajwidSheet.getDataRange().getValues();
    for (var t = Math.max(1, tRows.length - 100); t < tRows.length; t++) {
      var tk = String(tRows[t][3]);
      if (kelasFilter !== 'Semua' && tk !== kelasFilter) continue;
      logs.push({
        kategori: 'Detektif Tajwid',
        timestamp: tRows[t][0],
        nama: tRows[t][2],
        kelas: tk,
        noAbsen: String(tRows[t][4]),
        materi: tRows[t][6],
        skor: Number(tRows[t][9]) || 0,
        bintang: Number(tRows[t][10]) || 0,
        jenisSesi: tRows[t][11] || 'Latihan',
        kodeSesi: tRows[t][12] || '-',
      });
    }

    var stRows = setorSheet.getDataRange().getValues();
    for (var st = Math.max(1, stRows.length - 100); st < stRows.length; st++) {
      var stk = String(stRows[st][3]);
      if (kelasFilter !== 'Semua' && stk !== kelasFilter) continue;
      logs.push({
        kategori: 'Setoran Mushaf',
        timestamp: stRows[st][0],
        nama: stRows[st][2],
        kelas: stk,
        noAbsen: String(stRows[st][4]),
        materi: stRows[st][6] + ' (Hal. ' + stRows[st][5] + ')',
        skor: Number(stRows[st][8]) || 0,
        bintang: 0,
        jenisSesi: stRows[st][11] || 'Latihan',
        kodeSesi: stRows[st][7] || '-',
      });
    }

    logs.reverse();
    return jsonResponse({ ok: true, students: students, logs: logs });
  }

  return jsonResponse({ ok: true, service: 'RihlahQu Apps Script DB' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var raw = (e && e.postData && e.postData.contents) || '{}';
    var data = JSON.parse(raw);

    if (data.token && data.token !== APP_TOKEN) {
      return jsonResponse({ ok: false, error: 'Token tidak valid' });
    }

    var ss = getTargetSpreadsheet();
    var ts = data.timestamp || new Date().toISOString();
    var key = String(data.key || data.kelas + '|' + data.noAbsen).trim().toUpperCase();

    if (data.jenis === 'rihlah') {
      var rSheet = getOrCreateSheet(ss, 'Data Rihlah', [
        'Timestamp',
        'Key',
        'Nama',
        'Kelas',
        'NoAbsen',
        'Semester',
        'Ayat',
        'Skor',
        'Bintang',
        'Salah',
        'JenisSesi',
        'KodeSesi',
      ]);
      rSheet.appendRow([
        ts,
        key,
        data.nama || '',
        data.kelas || '',
        data.noAbsen || '',
        data.semester || 'Genap',
        data.ayat || '',
        Number(data.skor) || 0,
        Number(data.bintang) || 0,
        Number(data.salah) || 0,
        data.jenisSesi || 'Latihan',
        data.kodeSesi || '',
      ]);
    } else if (data.jenis === 'tajwid') {
      var tSheet = getOrCreateSheet(ss, 'Data Tajwid', [
        'Timestamp',
        'Key',
        'Nama',
        'Kelas',
        'NoAbsen',
        'Semester',
        'Topik',
        'Benar',
        'TotalSoal',
        'Skor',
        'Bintang',
        'JenisSesi',
        'KodeSesi',
      ]);
      tSheet.appendRow([
        ts,
        key,
        data.nama || '',
        data.kelas || '',
        data.noAbsen || '',
        data.semester || 'Genap',
        data.topik || '',
        Number(data.benar) || 0,
        Number(data.totalSoal) || 0,
        Number(data.skor) || 0,
        Number(data.bintang) || 0,
        data.jenisSesi || 'Latihan',
        data.kodeSesi || '',
      ]);
    } else if (data.jenis === 'setoran') {
      var stSheet = getOrCreateSheet(ss, 'Data Setoran', [
        'Timestamp',
        'Key',
        'Nama',
        'Kelas',
        'NoAbsen',
        'Halaman',
        'Surah',
        'Mode',
        'KataTerbuka',
        'TotalKata',
        'Dibantu',
        'Status',
      ]);
      stSheet.appendRow([
        ts,
        key,
        data.nama || '',
        data.kelas || '',
        data.noAbsen || '',
        Number(data.halaman) || 1,
        data.surah || '',
        data.modeSetoran || '',
        Number(data.kataTerbuka) || 0,
        Number(data.totalKata) || 0,
        Number(data.dibantu) || 0,
        data.status || 'Latihan',
      ]);
    }

    // Upsert ke Ringkasan Siswa
    if (key) {
      var summarySheet = getOrCreateSheet(ss, 'Ringkasan Siswa', [
        'Key',
        'Nama',
        'Kelas',
        'NoAbsen',
        'TotalPoin',
        'StarsJSON',
        'HariAktif',
        'LastSync',
      ]);
      var rows = summarySheet.getDataRange().getValues();
      var foundRow = -1;
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).trim().toUpperCase() === key) {
          foundRow = i + 1;
          break;
        }
      }
      var starsStr = JSON.stringify(data.stars || {});
      var totalPoin = Number(data.totalPoin) || 0;
      var hariAktif = Number(data.hariAktif) || 1;
      if (foundRow > 0) {
        summarySheet
          .getRange(foundRow, 1, 1, 8)
          .setValues([[key, data.nama || '', data.kelas || '', data.noAbsen || '', totalPoin, starsStr, hariAktif, ts]]);
      } else {
        summarySheet.appendRow([key, data.nama || '', data.kelas || '', data.noAbsen || '', totalPoin, starsStr, hariAktif, ts]);
      }
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function setupSheets() {
  var ss = getTargetSpreadsheet();
  getOrCreateSheet(ss, 'Ringkasan Siswa', [
    'Key',
    'Nama',
    'Kelas',
    'NoAbsen',
    'TotalPoin',
    'StarsJSON',
    'HariAktif',
    'LastSync',
  ]);
  getOrCreateSheet(ss, 'Data Rihlah', [
    'Timestamp',
    'Key',
    'Nama',
    'Kelas',
    'NoAbsen',
    'Semester',
    'Ayat',
    'Skor',
    'Bintang',
    'Salah',
    'JenisSesi',
    'KodeSesi',
  ]);
  getOrCreateSheet(ss, 'Data Tajwid', [
    'Timestamp',
    'Key',
    'Nama',
    'Kelas',
    'NoAbsen',
    'Semester',
    'Topik',
    'Benar',
    'TotalSoal',
    'Skor',
    'Bintang',
    'JenisSesi',
    'KodeSesi',
  ]);
  getOrCreateSheet(ss, 'Data Setoran', [
    'Timestamp',
    'Key',
    'Nama',
    'Kelas',
    'NoAbsen',
    'Halaman',
    'Surah',
    'Mode',
    'KataTerbuka',
    'TotalKata',
    'Dibantu',
    'Status',
  ]);
}
