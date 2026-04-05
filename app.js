const STORAGE_KEY = "cashflow-notes-records-v3";

const state = {
  records: [],
  selectedId: null,
  mode: "create",
  filterDate: "",
  search: "",
  autoTime: true,
};

const els = {
  liveDate: document.getElementById("liveDate"),
  liveTime: document.getElementById("liveTime"),

  itemInput: document.getElementById("itemInput"),
  qtyInput: document.getElementById("qtyInput"),
  priceInput: document.getElementById("priceInput"),
  totalPreview: document.getElementById("totalPreview"),
  dateInput: document.getElementById("dateInput"),
  timeInput: document.getElementById("timeInput"),
  noteInput: document.getElementById("noteInput"),

  saveBtn: document.getElementById("saveBtn"),
  deleteBtn: document.getElementById("deleteBtn"),
  clearFormBtn: document.getElementById("clearFormBtn"),

  shiftTotal: document.getElementById("shiftTotal"),
  shiftHint: document.getElementById("shiftHint"),
  recordCount: document.getElementById("recordCount"),
  avgCheck: document.getElementById("avgCheck"),

  filterDateInput: document.getElementById("filterDateInput"),
  todayBtn: document.getElementById("todayBtn"),
  allBtn: document.getElementById("allBtn"),
  searchInput: document.getElementById("searchInput"),

  exportBtn: document.getElementById("exportBtn"),
  importFile: document.getElementById("importFile"),

  recordsTable: document.getElementById("recordsTable"),
  tableMeta: document.getElementById("tableMeta"),
  toast: document.getElementById("toast"),
};

function pad(n) {
  return String(n).padStart(2, "0");
}

function nowParts() {
  const now = new Date();
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  const hours = pad(now.getHours());
  const minutes = pad(now.getMinutes());
  const seconds = pad(now.getSeconds());

  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}:${seconds}`,
    liveDate: now.toLocaleDateString("ru-RU", { day: "2-digit", month: "long", year: "numeric" }),
    liveTime: now.toLocaleTimeString("ru-RU"),
  };
}

function setLiveClock() {
  const data = nowParts();
  els.liveDate.textContent = data.liveDate;
  els.liveTime.textContent = data.liveTime;

  if (state.autoTime && state.mode === "create") {
    els.dateInput.value = data.date;
    els.timeInput.value = data.time;
  }
}

function migrateRecord(r) {
  const date = r.date || (r.datetime ? String(r.datetime).slice(0, 10) : nowParts().date);
  const time = r.time || (r.datetime ? String(r.datetime).slice(11, 19) : nowParts().time);
  const qty = Number(r.qty ?? r.quantity ?? 1) || 1;
  const price = Number(r.price ?? 0) || 0;
  const total = Number(r.total ?? qty * price) || qty * price;

  return {
    id: String(r.id || crypto.randomUUID()),
    item: String(r.item || "").trim(),
    qty,
    price,
    total,
    date,
    time,
    note: String(r.note || "").trim(),
    createdAt: r.createdAt || new Date().toISOString(),
  };
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.records = raw ? JSON.parse(raw).map(migrateRecord).filter(r => r.item) : [];
  } catch (e) {
    state.records = [];
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.records));
}

function money(value) {
  const n = Number(value) || 0;
  return `${n.toFixed(2)} ₽`;
}

function getCalculatedTotal() {
  const qty = Number(els.qtyInput.value) || 0;
  const price = Number(els.priceInput.value) || 0;
  return qty * price;
}

function refreshTotalPreview() {
  els.totalPreview.textContent = money(getCalculatedTotal());
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.add("hidden"), 2200);
}

function getFilteredRecords() {
  let list = [...state.records].sort((a, b) => {
    const ad = `${a.date}T${a.time}`;
    const bd = `${b.date}T${b.time}`;
    return bd.localeCompare(ad);
  });

  if (state.filterDate) {
    list = list.filter(r => r.date === state.filterDate);
  }

  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter(r =>
      (r.item || "").toLowerCase().includes(q) ||
      (r.note || "").toLowerCase().includes(q)
    );
  }

  return list;
}

function renderStats(records) {
  const total = records.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
  const count = records.length;
  const avg = count ? total / count : 0;

  els.shiftTotal.textContent = money(total);
  els.recordCount.textContent = String(count);
  els.avgCheck.textContent = money(avg);
  els.shiftHint.textContent = state.filterDate ? `за ${state.filterDate}` : "по текущему фильтру";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderTable() {
  const records = getFilteredRecords();

  els.recordsTable.innerHTML = records.length ? records.map(r => `
    <tr data-id="${r.id}" class="${r.id === state.selectedId ? "active" : ""}">
      <td>${escapeHtml(r.date)}</td>
      <td>${escapeHtml(r.time)}</td>
      <td>${escapeHtml(r.item)}</td>
      <td>${escapeHtml(r.qty)}</td>
      <td>${money(r.price)}</td>
      <td class="amount">${money(r.total)}</td>
      <td>${escapeHtml(r.note || "")}</td>
    </tr>
  `).join("") : `
    <tr><td colspan="7" class="muted">Пока нет записей. Добавь первую продажу.</td></tr>
  `;

  els.tableMeta.textContent = `${records.length} записей`;
  renderStats(records);

  [...els.recordsTable.querySelectorAll("tr[data-id]")].forEach(row => {
    row.addEventListener("click", () => selectRecord(row.dataset.id));
  });
}

function resetForm() {
  state.selectedId = null;
  state.mode = "create";
  state.autoTime = true;

  els.itemInput.value = "";
  els.qtyInput.value = "1";
  els.priceInput.value = "";
  els.noteInput.value = "";
  els.deleteBtn.classList.add("hidden");
  els.saveBtn.textContent = "Сохранить запись";

  setLiveClock();
  refreshTotalPreview();
  els.itemInput.focus();
  renderTable();
}

function selectRecord(id) {
  const record = state.records.find(r => r.id === id);
  if (!record) return;

  state.selectedId = id;
  state.mode = "edit";
  state.autoTime = false;

  els.itemInput.value = record.item;
  els.qtyInput.value = record.qty;
  els.priceInput.value = record.price;
  els.dateInput.value = record.date;
  els.timeInput.value = record.time;
  els.noteInput.value = record.note || "";

  els.deleteBtn.classList.remove("hidden");
  els.saveBtn.textContent = "Сохранить изменения";
  refreshTotalPreview();
  renderTable();
}

function validateForm() {
  const item = els.itemInput.value.trim();
  const qty = Number(els.qtyInput.value);
  const price = Number(els.priceInput.value);
  const date = els.dateInput.value;
  const time = els.timeInput.value;

  if (!item) return "Укажи, что было продано";
  if (!Number.isFinite(qty) || qty <= 0) return "Количество должно быть больше нуля";
  if (!Number.isFinite(price) || price < 0) return "Цена указана неверно";
  if (!date) return "Укажи дату";
  if (!time) return "Укажи время";
  return "";
}

function upsertRecord() {
  const error = validateForm();
  if (error) {
    showToast(error);
    return;
  }

  const payload = {
    id: state.selectedId || crypto.randomUUID(),
    item: els.itemInput.value.trim(),
    qty: Number(els.qtyInput.value),
    price: Number(els.priceInput.value),
    total: getCalculatedTotal(),
    date: els.dateInput.value,
    time: els.timeInput.value,
    note: els.noteInput.value.trim(),
    createdAt: new Date().toISOString(),
  };

  if (state.mode === "edit" && state.selectedId) {
    state.records = state.records.map(r => r.id === state.selectedId ? payload : r);
    showToast("Запись обновлена");
  } else {
    state.records.push(payload);
    showToast("Запись сохранена");
  }

  saveRecords();
  resetForm();
}

function deleteSelected() {
  if (!state.selectedId) return;
  state.records = state.records.filter(r => r.id !== state.selectedId);
  saveRecords();
  showToast("Запись удалена");
  resetForm();
}

function recordsToCSV(records) {
  const headers = ["ID", "Дата", "Что продано", "Количество", "Цена за 1 шт.", "Итого", "Заметка"];
  const escapeCSV = (value) => {
    const text = String(value ?? "");
    if (/["\n;]/.test(text)) {
      return `"${text.replaceAll('"', '""')}"`;
    }
    return text;
  };

  const lines = ["\uFEFF" + headers.join(";")];
  for (const r of records) {
    lines.push([
      r.id,
      `${r.date} ${r.time}`,
      r.item,
      r.qty,
      Number(r.price).toFixed(2),
      Number(r.total).toFixed(2),
      r.note || ""
    ].map(escapeCSV).join(";"));
  }
  return lines.join("\n");
}

function downloadCSV() {
  const records = getFilteredRecords();
  const csv = recordsToCSV(records);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = nowParts().date;
  a.href = url;
  a.download = `cash_tracker_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("CSV экспортирован");
}

function parseCSV(text) {
  const cleanText = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let i = 0;
  let inQuotes = false;

  while (i < cleanText.length) {
    const char = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        cell += '"';
        i += 2;
        continue;
      }
      if (char === '"') {
        inQuotes = false;
        i++;
        continue;
      }
      cell += char;
      i++;
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      i++;
      continue;
    }

    if (char === ';') {
      row.push(cell);
      cell = "";
      i++;
      continue;
    }

    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
      continue;
    }

    if (char === "\r") {
      i++;
      continue;
    }

    cell += char;
    i++;
  }

  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function normalizeHeader(value) {
  return String(value || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/ё/g, "е");
}

function findHeaderIndex(headers, aliases) {
  const normalized = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = normalized.indexOf(normalizeHeader(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

function splitDateTime(value) {
  const raw = String(value || "").trim();
  if (!raw) return { date: "", time: "" };

  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$/);
  if (isoMatch) {
    return {
      date: isoMatch[1],
      time: isoMatch[2] || "00:00:00",
    };
  }

  const ruMatch = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$/);
  if (ruMatch) {
    return {
      date: `${ruMatch[3]}-${ruMatch[2]}-${ruMatch[1]}`,
      time: ruMatch[4] || "00:00:00",
    };
  }

  return { date: "", time: "" };
}

function toNumber(value) {
  const text = String(value ?? "").trim().replace(/\s+/g, "").replace(",", ".");
  const num = Number(text);
  return Number.isFinite(num) ? num : NaN;
}

function importCSV(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const rows = parseCSV(String(reader.result || ""));
      if (rows.length < 2) {
        showToast("CSV пустой или слишком короткий");
        return;
      }

      const headers = rows[0].map(h => String(h).trim());

      const idx = {
        id: findHeaderIndex(headers, ["id", "ID"]),
        date: findHeaderIndex(headers, ["date"]),
        time: findHeaderIndex(headers, ["time", "время"]),
        datetime: findHeaderIndex(headers, ["Дата", "datetime", "date time", "дата и время"]),
        item: findHeaderIndex(headers, ["item", "Что продано", "товар", "наименование"]),
        qty: findHeaderIndex(headers, ["qty", "quantity", "Количество", "кол-во"]),
        price: findHeaderIndex(headers, ["price", "Цена за 1 шт.", "цена"]),
        total: findHeaderIndex(headers, ["total", "Итого", "сумма"]),
        note: findHeaderIndex(headers, ["note", "Заметка", "комментарий"]),
        createdAt: findHeaderIndex(headers, ["createdAt", "created_at"]),
      };

      if (idx.item === -1 || idx.qty === -1 || idx.price === -1 || idx.total === -1 || (idx.datetime === -1 && idx.date === -1)) {
        showToast("Формат CSV не распознан");
        return;
      }

      let added = 0;
      const existingIds = new Set(state.records.map(r => r.id));

      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i];
        if (!cols || cols.every(c => !String(c).trim())) continue;

        const item = String(cols[idx.item] ?? "").trim();
        const qty = toNumber(cols[idx.qty]);
        const price = toNumber(cols[idx.price]);
        const totalCandidate = idx.total !== -1 ? toNumber(cols[idx.total]) : NaN;
        const total = Number.isFinite(totalCandidate) ? totalCandidate : qty * price;

        let date = "";
        let time = "";

        if (idx.datetime !== -1) {
          const parts = splitDateTime(cols[idx.datetime]);
          date = parts.date;
          time = parts.time;
        }

        if (!date && idx.date !== -1) date = String(cols[idx.date] ?? "").trim();
        if (!time && idx.time !== -1) time = String(cols[idx.time] ?? "").trim();
        if (time && /^\d{2}:\d{2}$/.test(time)) time += ":00";

        let id = idx.id !== -1 ? String(cols[idx.id] ?? "").trim() : "";
        if (!id || existingIds.has(id)) id = crypto.randomUUID();

        if (!item || !date || !time || !Number.isFinite(qty) || !Number.isFinite(price)) {
          continue;
        }

        state.records.push({
          id,
          date,
          time,
          item,
          qty,
          price,
          total,
          note: idx.note !== -1 ? String(cols[idx.note] ?? "").trim() : "",
          createdAt: idx.createdAt !== -1 ? String(cols[idx.createdAt] ?? "").trim() : new Date().toISOString(),
        });
        existingIds.add(id);
        added++;
      }

      saveRecords();
      renderTable();
      showToast(`Импортировано записей: ${added}`);
    } catch (e) {
      console.error(e);
      showToast("Не удалось импортировать CSV");
    } finally {
      els.importFile.value = "";
    }
  };

  reader.readAsText(file, "utf-8");
}

function bindEvents() {
  [els.qtyInput, els.priceInput].forEach(el => {
    el.addEventListener("input", refreshTotalPreview);
  });

  els.saveBtn.addEventListener("click", upsertRecord);
  els.deleteBtn.addEventListener("click", deleteSelected);
  els.clearFormBtn.addEventListener("click", resetForm);

  els.todayBtn.addEventListener("click", () => {
    state.filterDate = nowParts().date;
    els.filterDateInput.value = state.filterDate;
    renderTable();
  });

  els.allBtn.addEventListener("click", () => {
    state.filterDate = "";
    els.filterDateInput.value = "";
    renderTable();
  });

  els.filterDateInput.addEventListener("change", () => {
    state.filterDate = els.filterDateInput.value;
    renderTable();
  });

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    renderTable();
  });

  els.exportBtn.addEventListener("click", downloadCSV);

  els.importFile.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) importCSV(file);
  });

  els.dateInput.addEventListener("input", () => {
    state.autoTime = false;
  });

  els.timeInput.addEventListener("input", () => {
    state.autoTime = false;
  });
}

function init() {
  loadRecords();
  bindEvents();
  resetForm();
  state.filterDate = nowParts().date;
  els.filterDateInput.value = state.filterDate;
  renderTable();
  setLiveClock();
  setInterval(setLiveClock, 1000);
}

init();
