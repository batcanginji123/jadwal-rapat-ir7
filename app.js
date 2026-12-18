/**
 * Dashboard Jadwal Ruang Rapat
 * Mendukung input pengguna melalui Google Form -> Google Sheets / Apps Script.
 */

const ROOM_CONFIG = [
  { id: 'body-rr-governance', name: 'R.R. GOVERNANCE', aliases: ['GOVERNANCE', 'R.R GOVERNANCE', 'RR GOVERNANCE', 'RUANG GOVERNANCE'] },
  { id: 'body-risk-room', name: 'RISK ROOM', aliases: ['RISK', 'R.R. RISK', 'RR RISK', 'RUANG RISK'] },
  { id: 'body-transformasi-room', name: 'TRANSFORMASI ROOM', aliases: ['TRANSFORMASI', 'R.R. TRANSFORMASI', 'RR TRANSFORMASI', 'RUANG TRANSFORMASI'] },
  { id: 'body-cobit-room', name: 'COBIT ROOM', aliases: ['COBIT', 'R.R. COBIT', 'RR COBIT', 'RUANG COBIT'] },
  { id: 'body-optimus-room', name: 'OPTIMUS ROOM', aliases: ['OPTIMUS', 'R.R. OPTIMUS', 'RR OPTIMUS', 'RUANG OPTIMUS'] },
];

const DEFAULT_SETTINGS = {
  dataMode: 'empty', // 'empty' | 'demo' | 'apps_script' | 'google_sheet_csv' | 'google_sheet_id'
  sourceUrl: '',
  sheetName: 'Form Responses 1',
  refreshInterval: 30,
  googleFormUrl: '',
};

const STORAGE_KEY = 'jadwal_ruang_rapat_settings_v1';

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

let currentSettings = loadSettings();
let selectedDateStr = getTodayISO();
let cachedRows = [];
let refreshTimerId = null;
let activeFetchController = null;
let requestSequence = 0;
let observedTodayISO = getTodayISO();

// DOM Elements
const displayDateEl = document.getElementById('displayDate');
const datePickerEl = document.getElementById('datePicker');
const prevDayBtn = document.getElementById('prevDayBtn');
const nextDayBtn = document.getElementById('nextDayBtn');
const todayBtn = document.getElementById('todayBtn');
const refreshBtn = document.getElementById('refreshBtn');
const kioskBtn = document.getElementById('kioskBtn');
const settingsBtn = document.getElementById('settingsBtn');
const formLinkBtn = document.getElementById('formLinkBtn');
const roomFilterEl = document.getElementById('roomFilter');
const scheduleSummaryEl = document.getElementById('scheduleSummary');
const statusDotEl = document.getElementById('statusDot');
const statusTextEl = document.getElementById('statusText');

const settingsModal = document.getElementById('settingsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const settingsForm = document.getElementById('settingsForm');
const dataModeSelect = document.getElementById('dataModeSelect');
const sourceUrlGroup = document.getElementById('sourceUrlGroup');
const sourceUrlLabel = document.getElementById('sourceUrlLabel');
const sourceUrlInput = document.getElementById('sourceUrlInput');
const sourceUrlHint = document.getElementById('sourceUrlHint');
const sheetNameInput = document.getElementById('sheetNameInput');
const refreshIntervalInput = document.getElementById('refreshIntervalInput');
const googleFormUrlInput = document.getElementById('googleFormUrlInput');
const resetSettingsBtn = document.getElementById('resetSettingsBtn');

function init() {
  applyUrlQueryOverrides();
  datePickerEl.value = selectedDateStr;
  updateDateHeader();
  updateFormLinkButton();
  bindEvents();
  fetchAndRender();
  startAutoRefresh();
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  currentSettings = { ...DEFAULT_SETTINGS, ...settings };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSettings));
}

function applyUrlQueryOverrides() {
  const params = new URLSearchParams(window.location.search);
  if (params.has('date')) {
    const d = normalizeDateString(params.get('date'));
    if (d) selectedDateStr = d;
  }
  if (params.get('kiosk') === '1' || params.get('tv') === '1') {
    document.body.classList.add('kiosk-mode');
  }
  if (params.get('demo') === '1') {
    currentSettings.dataMode = 'demo';
  }
  if (params.has('api')) {
    currentSettings.dataMode = 'apps_script';
    currentSettings.sourceUrl = params.get('api');
  }
  if (params.has('csv')) {
    currentSettings.dataMode = 'google_sheet_csv';
    currentSettings.sourceUrl = params.get('csv');
  }
  if (params.has('form')) {
    currentSettings.googleFormUrl = params.get('form');
  }
}

function bindEvents() {
  datePickerEl.addEventListener('change', (e) => {
    if (e.target.value) {
      selectedDateStr = e.target.value;
      updateDateHeader();
      renderSelectedDate();
    }
  });
  roomFilterEl.addEventListener('change', () => renderSchedules(cachedRows));

  prevDayBtn.addEventListener('click', () => shiftDate(-1));
  nextDayBtn.addEventListener('click', () => shiftDate(1));
  todayBtn.addEventListener('click', () => {
    selectedDateStr = getTodayISO();
    datePickerEl.value = selectedDateStr;
    updateDateHeader();
    renderSelectedDate();
  });

  refreshBtn.addEventListener('click', () => fetchAndRender());

  kioskBtn.addEventListener('click', toggleKioskMode);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('kiosk-mode')) {
      exitKioskMode();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      document.body.classList.remove('kiosk-mode');
    }
  });

  settingsBtn.addEventListener('click', openSettingsModal);
  closeModalBtn.addEventListener('click', closeSettingsModal);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  });

  dataModeSelect.addEventListener('change', updateModalFieldLabels);

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings({
      dataMode: dataModeSelect.value,
      sourceUrl: sourceUrlInput.value.trim(),
      sheetName: sheetNameInput.value.trim() || 'Form Responses 1',
      refreshInterval: Math.max(10, parseInt(refreshIntervalInput.value, 10) || 30),
      googleFormUrl: googleFormUrlInput.value.trim(),
    });
    updateFormLinkButton();
    closeSettingsModal();
    startAutoRefresh();
    fetchAndRender();
  });

  resetSettingsBtn.addEventListener('click', () => {
    saveSettings(DEFAULT_SETTINGS);
    populateModalFields();
    updateFormLinkButton();
    startAutoRefresh();
    fetchAndRender();
  });
}

function shiftDate(days) {
  const [y, m, d] = selectedDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  selectedDateStr = formatDateISO(dt);
  datePickerEl.value = selectedDateStr;
  updateDateHeader();
  renderSelectedDate();
}

function renderSelectedDate() {
  if (currentSettings.dataMode === 'demo') cachedRows = getDemoData(selectedDateStr);
  renderSchedules(cachedRows);
}

function getTodayISO() {
  return formatDateISO(new Date());
}

function formatDateISO(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function updateDateHeader() {
  const [y, m, d] = selectedDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = DAY_NAMES_ID[dt.getDay()];
  const monthName = MONTH_NAMES_ID[dt.getMonth()];
  displayDateEl.textContent = `${dayName}, ${d} ${monthName} ${y}`;
}

function updateFormLinkButton() {
  if (currentSettings.googleFormUrl) {
    formLinkBtn.href = currentSettings.googleFormUrl;
    formLinkBtn.style.display = 'inline-flex';
  } else {
    formLinkBtn.style.display = 'none';
  }
}

function toggleKioskMode() {
  document.body.classList.add('kiosk-mode');
  if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function exitKioskMode() {
  document.body.classList.remove('kiosk-mode');
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

function openSettingsModal() {
  populateModalFields();
  settingsModal.hidden = false;
}

function closeSettingsModal() {
  settingsModal.hidden = true;
}

function populateModalFields() {
  dataModeSelect.value = currentSettings.dataMode;
  sourceUrlInput.value = currentSettings.sourceUrl;
  sheetNameInput.value = currentSettings.sheetName;
  refreshIntervalInput.value = currentSettings.refreshInterval;
  googleFormUrlInput.value = currentSettings.googleFormUrl;
  updateModalFieldLabels();
}

function updateModalFieldLabels() {
  const mode = dataModeSelect.value;
  const needsUrl = ['apps_script', 'google_sheet_csv', 'google_sheet_id'].includes(mode);
  sourceUrlGroup.style.display = needsUrl ? 'flex' : 'none';

  if (mode === 'apps_script') {
    sourceUrlLabel.textContent = 'URL Web App Google Apps Script';
    sourceUrlInput.placeholder = 'https://script.google.com/macros/s/.../exec';
    sourceUrlHint.textContent = 'Tempel URL /exec dari Deployment Google Apps Script.';
  } else if (mode === 'google_sheet_csv') {
    sourceUrlLabel.textContent = 'URL CSV Publish to Web Google Sheet';
    sourceUrlInput.placeholder = 'https://docs.google.com/spreadsheets/d/e/.../pub?output=csv';
    sourceUrlHint.textContent = 'Didapat dari File -> Bagikan -> Publikasikan ke web (pilih format CSV).';
  } else if (mode === 'google_sheet_id') {
    sourceUrlLabel.textContent = 'URL atau ID Google Sheet';
    sourceUrlInput.placeholder = 'https://docs.google.com/spreadsheets/d/1AbC.../edit';
    sourceUrlHint.textContent = 'Pastikan akses spreadsheet diatur ke "Siapa saja yang memiliki link dapat melihat".';
  }
}

function startAutoRefresh() {
  if (refreshTimerId) clearInterval(refreshTimerId);
  const ms = (currentSettings.refreshInterval || 30) * 1000;
  refreshTimerId = setInterval(() => {
    // Auto-rollover to new date at midnight if viewing today
    if (currentSettings.dataMode !== 'empty') {
      const todayISO = getTodayISO();
      if (selectedDateStr === observedTodayISO && todayISO !== observedTodayISO) {
        selectedDateStr = todayISO;
        datePickerEl.value = todayISO;
        updateDateHeader();
      }
      observedTodayISO = todayISO;
      fetchAndRender(true);
    }
  }, ms);
}

function setStatus(state, text) {
  statusDotEl.className = 'status-dot';
  if (state) statusDotEl.classList.add(state);
  statusTextEl.textContent = text;
}

async function fetchAndRender(silent = false) {
  const mode = currentSettings.dataMode;
  const sequence = ++requestSequence;
  if (activeFetchController) activeFetchController.abort();

  if (mode === 'empty') {
    activeFetchController = null;
    cachedRows = [];
    setStatus('', 'Tampilan Awal (Belum Terhubung)');
    renderSchedules([]);
    return;
  }

  if (mode === 'demo') {
    activeFetchController = null;
    cachedRows = getDemoData(selectedDateStr);
    setStatus('demo', 'Data Simulasi');
    renderSchedules(cachedRows);
    return;
  }

  if (!currentSettings.sourceUrl) {
    activeFetchController = null;
    setStatus('error', 'URL sumber data belum diisi');
    renderSchedules([]);
    return;
  }

  if (!silent) setStatus('', 'Menyinkronkan...');

  const controller = new AbortController();
  activeFetchController = controller;
  try {
    let rawRecords = [];
    if (mode === 'apps_script') {
      rawRecords = await fetchFromAppsScript(currentSettings.sourceUrl, controller.signal);
    } else if (mode === 'google_sheet_csv') {
      rawRecords = await fetchFromPublishedCsv(currentSettings.sourceUrl, controller.signal);
    } else if (mode === 'google_sheet_id') {
      rawRecords = await fetchFromGvizSheet(currentSettings.sourceUrl, currentSettings.sheetName, controller.signal);
    }

    if (sequence !== requestSequence) return;
    cachedRows = rawRecords.map(normalizeRecord).filter(Boolean);
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    setStatus('connected', `Terhubung • Update ${nowTime}`);
    renderSchedules(cachedRows);
  } catch (err) {
    if (err.name === 'AbortError' || sequence !== requestSequence) return;
    console.error('Gagal mengambil data:', err);
    setStatus('error', 'Gagal sinkronisasi');
  } finally {
    if (sequence === requestSequence) activeFetchController = null;
  }
}

async function fetchFromAppsScript(url, signal) {
  const separator = url.includes('?') ? '&' : '?';
  const fetchUrl = `${url}${separator}_t=${Date.now()}`;
  const res = await fetch(fetchUrl, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = await res.json();
  if (payload && payload.ok === false) throw new Error(payload.error || 'Apps Script melaporkan kegagalan');
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.schedules)) return payload.schedules;
  throw new Error(payload.error || 'Respons Apps Script tidak berisi daftar jadwal');
}

async function fetchFromPublishedCsv(url, signal) {
  const separator = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${separator}_t=${Date.now()}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const csvText = await res.text();
  return parseCsvToObjects(csvText);
}

async function fetchFromGvizSheet(urlOrId, sheetName, signal) {
  const match = urlOrId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const sheetId = match ? match[1] : urlOrId.trim();
  const sheetParam = sheetName ? `&sheet=${encodeURIComponent(sheetName)}` : '';
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json${sheetParam}`;

  const res = await fetch(gvizUrl, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const jsonStart = text.indexOf('{');
  const jsonEnd = text.lastIndexOf('}');
  if (jsonStart === -1 || jsonEnd === -1) throw new Error('Format gviz tidak valid');
  const gviz = JSON.parse(text.slice(jsonStart, jsonEnd + 1));

  const cols = (gviz.table?.cols || []).map((c, idx) => c.label || `col_${idx}`);
  const rows = gviz.table?.rows || [];

  return rows.map((row) => {
    const obj = {};
    (row.c || []).forEach((cell, idx) => {
      const key = cols[idx] || `col_${idx}`;
      obj[key] = cell ? (cell.f ?? cell.v ?? '') : '';
    });
    return obj;
  });
}

function parseCsvToObjects(csv) {
  csv = csv.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    const next = csv[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

function pickField(record, patterns) {
  const keys = Object.keys(record);
  for (const pattern of patterns) {
    const matchedKey = keys.find((k) => k.toLowerCase().includes(pattern));
    if (matchedKey && record[matchedKey] !== undefined && String(record[matchedKey]).trim() !== '') {
      return String(record[matchedKey]).trim();
    }
  }
  return '';
}

function normalizeRecord(record) {
  if (!record || typeof record !== 'object') return null;

  const statusVal = pickField(record, ['status', 'persetujuan', 'approval']).toLowerCase();
  if (statusVal.includes('batal') || statusVal.includes('tolak') || statusVal.includes('cancel')) {
    return null;
  }

  const rawRoom = pickField(record, ['ruang', 'room', 'lokasi', 'tempat']);
  const roomName = resolveRoomName(rawRoom);
  if (!roomName) return null;

  const rawDate = pickField(record, ['tanggal rapat', 'tanggal penggunaan', 'tanggal', 'date', 'tgl']);
  const dateISO = normalizeDateString(rawDate);
  if (!dateISO) return null;

  let startTime = pickField(record, ['waktu mulai', 'jam mulai', 'mulai', 'start']);
  let endTime = pickField(record, ['waktu selesai', 'jam selesai', 'selesai', 'end']);
  const combinedTime = pickField(record, ['waktu', 'jam', 'pukul']);

  if (!startTime && combinedTime) {
    const parts = combinedTime.split(/\s*(?:-|–|—|s\s*\/\s*d|s\.d\.)\s*/i);
    startTime = parts[0] || '';
    endTime = parts[1] || endTime;
  }

  const rawStartTime = startTime;
  const rawEndTime = endTime;
  startTime = normalizeTimeString(startTime);
  endTime = normalizeTimeString(endTime);
  if ((rawStartTime && !startTime) || (rawEndTime && !endTime)) return null;
  if (startTime && endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) return null;

  const activity = pickField(record, ['kegiatan', 'agenda', 'rapat', 'perihal', 'acara', 'judul', 'activity']);
  const unit = pickField(record, ['unit', 'bidang', 'bagian', 'divisi', 'pemohon', 'instansi']);

  if (!activity && !startTime) return null;

  return {
    room: roomName,
    date: dateISO,
    startTime: startTime || '00:00',
    endTime: endTime || '',
    startMinutes: timeToMinutes(startTime),
    endMinutes: endTime ? timeToMinutes(endTime) : timeToMinutes(startTime) + 60,
    activity: activity || '-',
    unit: unit || '-',
  };
}

function resolveRoomName(raw) {
  if (!raw) return null;
  const upper = raw.toUpperCase().replace(/\s+/g, ' ').trim();
  for (const room of ROOM_CONFIG) {
    if (upper === room.name) return room.name;
    if (room.aliases.some((alias) => upper.includes(alias))) return room.name;
  }
  return null;
}

function normalizeDateString(raw) {
  if (!raw) return null;
  const s = String(raw).trim();

  // Google Sheets gviz Date(YYYY,M,D)
  const gvizDate = s.match(/^Date\((\d{4}),(\d{1,2}),(\d{1,2})/);
  if (gvizDate) {
    const y = Number(gvizDate[1]);
    const m = Number(gvizDate[2]) + 1;
    const d = Number(gvizDate[3]);
    if (!isValidCalendarDate(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // DD/MM/YYYY is the default in Indonesia; accept MM/DD/YYYY when unambiguous.
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const day = first > 12 ? first : second > 12 ? second : first;
    const month = first > 12 ? second : second > 12 ? first : second;
    const year = Number(dmyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const result = formatDateISO(parsed);
    const [year, month, day] = result.split('-').map(Number);
    return isValidCalendarDate(year, month, day) ? result : null;
  }
  return null;
}

function isValidCalendarDate(year, month, day) {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function normalizeTimeString(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  const gvizTime = s.match(/Date\(\d+,\d+,\d+,(\d+),(\d+)/);
  if (gvizTime) {
    const hour = Number(gvizTime[1]);
    const minute = Number(gvizTime[2]);
    if (hour > 23 || minute > 59) return '';
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  const match = s.match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return '';
  let hh = Number(match[1]);
  const mm = Number(match[2]);
  if (/pm/i.test(s) && hh < 12) hh += 12;
  if (/am/i.test(s) && hh === 12) hh = 0;
  if (hh > 23 || mm > 59) return '';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function timeToMinutes(hhmm) {
  const m = String(hhmm || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

function renderSchedules(records) {
  const dayRecords = records.filter((r) => r.date === selectedDateStr);
  const visibleRooms = ROOM_CONFIG.filter((room) => roomFilterEl.value === 'all' || room.name === roomFilterEl.value);
  const visibleRoomNames = new Set(visibleRooms.map((room) => room.name));
  const visibleDayRecords = dayRecords.filter((record) => visibleRoomNames.has(record.room));
  const usedRooms = new Set(visibleDayRecords.map((record) => record.room)).size;
  scheduleSummaryEl.textContent = `${visibleDayRecords.length} agenda · ${usedRooms} dari ${visibleRooms.length} ruangan terpakai`;
  const now = new Date();
  const isViewingToday = selectedDateStr === getTodayISO();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  ROOM_CONFIG.forEach((room) => {
    const card = document.querySelector(`[data-room="${room.name}"]`);
    if (card) card.hidden = !visibleRoomNames.has(room.name);
    const container = document.getElementById(room.id);
    if (!container) return;

    const items = dayRecords
      .filter((r) => r.room === room.name)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    if (items.length === 0) {
      container.innerHTML = '<p class="empty-state">Tidak Ada Jadwal</p>';
      return;
    }

    // Mark overlapping conflicts within the same room
    const conflictFlags = new Array(items.length).fill(false);
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        if (items[i].endMinutes > items[j].startMinutes && items[j].endMinutes > items[i].startMinutes) {
          conflictFlags[i] = true;
          conflictFlags[j] = true;
        }
      }
    }

    container.innerHTML = '';
    items.forEach((item, idx) => {
      const isOngoing =
        isViewingToday && nowMinutes >= item.startMinutes && nowMinutes < item.endMinutes;
      const isConflict = conflictFlags[idx];

      const rowEl = document.createElement('div');
      rowEl.className = 'schedule-row';
      if (isOngoing) rowEl.classList.add('is-ongoing');
      if (isConflict) rowEl.classList.add('is-conflict');

      const timeDisplay = item.endTime ? `${item.startTime} - ${item.endTime}` : item.startTime;

      const timeCol = document.createElement('div');
      timeCol.className = 'col-time';
      timeCol.textContent = timeDisplay;

      const actCol = document.createElement('div');
      actCol.className = 'col-activity';
      actCol.textContent = item.activity;

      if (isOngoing) {
        const badge = document.createElement('span');
        badge.className = 'live-badge';
        badge.textContent = 'Berlangsung';
        actCol.appendChild(badge);
      }
      if (isConflict) {
        const badge = document.createElement('span');
        badge.className = 'conflict-badge';
        badge.textContent = 'Bentrok';
        actCol.appendChild(badge);
      }

      const unitCol = document.createElement('div');
      unitCol.className = 'col-unit';
      unitCol.textContent = item.unit;

      rowEl.appendChild(timeCol);
      rowEl.appendChild(actCol);
      rowEl.appendChild(unitCol);
      container.appendChild(rowEl);
    });
  });
}

function getDemoData(dateStr) {
  return [
    {
      room: 'R.R. GOVERNANCE',
      date: dateStr,
      startTime: '08:30',
      endTime: '10:30',
      startMinutes: 510,
      endMinutes: 630,
      activity: 'Rapat Evaluasi Tata Kelola & SPIP',
      unit: 'Bagian Tata Kelola',
    },
    {
      room: 'R.R. GOVERNANCE',
      date: dateStr,
      startTime: '13:30',
      endTime: '15:30',
      startMinutes: 810,
      endMinutes: 930,
      activity: 'Pembahasan Reviu SAKIP Triwulan IV',
      unit: 'IR 7',
    },
    {
      room: 'RISK ROOM',
      date: dateStr,
      startTime: '09:00',
      endTime: '11:30',
      startMinutes: 540,
      endMinutes: 690,
      activity: 'Asesmen Profil Risiko Tahun 2027',
      unit: 'Subbag MR',
    },
    {
      room: 'TRANSFORMASI ROOM',
      date: dateStr,
      startTime: '10:00',
      endTime: '12:00',
      startMinutes: 600,
      endMinutes: 720,
      activity: 'Workshop Digitalisasi Audit Berbasis Data',
      unit: 'Tim Transformasi',
    },
    {
      room: 'COBIT ROOM',
      date: dateStr,
      startTime: '14:00',
      endTime: '16:00',
      startMinutes: 840,
      endMinutes: 960,
      activity: 'Audit Kepatuhan Sistem Informasi',
      unit: 'Tim TI & COBIT',
    },
    {
      room: 'OPTIMUS ROOM',
      date: dateStr,
      startTime: '08:00',
      endTime: '09:30',
      startMinutes: 480,
      endMinutes: 570,
      activity: 'Briefing Pagi Persiapan Entry Meeting',
      unit: 'IR 7',
    },
  ];
}

init();
