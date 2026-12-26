/* El-Khair DZ — Popup (MV3, vanilla JS, RTL-first) */

const DEFAULT_BASE = "http://localhost:3000";

const WILAYAS_FR = [
  "Adrar", "Chlef", "Laghouat", "Oum El Bouaghi", "Batna", "Béjaïa", "Biskra", "Béchar", "Blida", "Bouira",
  "Tamanrasset", "Tébessa", "Tlemcen", "Tiaret", "Tizi Ouzou", "Alger", "Djelfa", "Jijel", "Sétif", "Saïda",
  "Skikda", "Sidi Bel Abbès", "Annaba", "Guelma", "Constantine", "Médéa", "Mostaganem", "M'Sila", "Mascara", "Ouargla",
  "Oran", "El Bayadh", "Illizi", "Bordj Bou Arreridj", "Boumerdès", "El Tarf", "Tindouf", "Tissemsilt", "El Oued", "Khenchela",
  "Souk Ahras", "Tipaza", "Mila", "Aïn Defla", "Naâma", "Aïn Témouchent", "Ghardaïa", "Relizane", "Timimoun", "Bordj Badji Mokhtar",
  "Ouled Djellal", "Béni Abbès", "In Salah", "In Guezzam", "Touggourt", "Djanet", "El M'Ghair", "El Meniaa",
];

const URGENCY = {
  URGENT_24H: { label: "عاجل 24س", cls: "urgent" },
  HIGH: { label: "مرتفع", cls: "high" },
  NORMAL: { label: "عادي", cls: "normal" },
};

const state = {
  base: DEFAULT_BASE,
  feed: null,
  filter: "urgent",
  loading: true,
  error: null,
};

const $ = (id) => document.getElementById(id);

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function fmtNumber(n) {
  const num = Math.round(Number(n) || 0);
  return num.toLocaleString("en-US");
}

function dzd(n) {
  return `${fmtNumber(n)} دج`;
}

function wilayaName(code) {
  const label = WILAYAS_FR[Number(code) - 1];
  return label || `ولاية ${code}`;
}

function cleanBase(raw) {
  let url = String(raw || "").trim();
  if (!url) return DEFAULT_BASE;
  if (!/^https?:\/\//i.test(url)) url = url.startsWith("localhost") || url.startsWith("127.") ? "http://" + url : "https://" + url;
  return url.replace(/\/+$/, "");
}

function sendMessage(msg) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(msg, (response) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message, items: [], stats: {} });
          return;
        }
        resolve(response || { ok: false, error: "no response", items: [], stats: {} });
      });
    } catch (err) {
      resolve({ ok: false, error: String(err), items: [], stats: {} });
    }
  });
}

let toastTimer = null;
function toast(text) {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2200);
}

function shareText(item) {
  const url = item.url || `${state.base}/patients/${item.id}`;
  const pct = Math.min(100, Math.round(Number(item.percent) || 0));
  return (
    `🩺 ${item.patientName} (${item.code}) — ${pct}% من الهدف\n` +
    `المتبقي: ${dzd(item.remaining || 0)} من أصل ${dzd(item.goal || 0)}\n` +
    `تبرّع الآن عبر منصة الخير — El-Khair DZ:\n${url}`
  );
}

function donateUrl(item) {
  const url = item.url || `${state.base}/patients/${item.id}`;
  return `${url}?donate=1#donate`;
}

function cardHtml(item) {
  const pctRaw = Math.round(Number(item.percent) || 0);
  const pct = Math.max(0, Math.min(100, pctRaw));
  const urg = URGENCY[item.urgency] || URGENCY.NORMAL;
  const almost = pctRaw >= 90 && pctRaw < 100;
  const full = pctRaw >= 100;
  const initial = esc(String(item.patientName || "؟").trim().charAt(0));
  const name = esc(item.patientName);
  const url = esc(item.url || `${state.base}/patients/${item.id}`);
  const dLink = esc(donateUrl(item));
  const almostClass = almost ? " u-almost" : "";
  const barClass = full ? "is-full" : almost ? "is-hot" : "";

  return `
  <article class="card u-${urg.cls}${almostClass}" data-id="${esc(item.id)}">
    <div class="card-top">
      <div class="who">
        <div class="avatar" aria-hidden="true">${initial}</div>
        <div>
          <p class="name">${name}</p>
          <p class="meta">${esc(item.code)} · ${esc(item.age)} سنة · ${esc(wilayaName(item.wilayaCode))}</p>
        </div>
      </div>
      <span class="badge badge-${urg.cls}">${urg.label}</span>
    </div>

    <div class="prog-row">
      <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        <div class="prog-bar ${barClass}" style="width:${pct}%"></div>
      </div>
      <span class="pct">${pctRaw}%</span>
    </div>

    <div class="amounts">
      <span class="raised">${dzd(item.raisedAmount)}</span>
      <span class="goal">من ${dzd(item.goal)}</span>
    </div>
    <p class="remain">
      ${
        full
          ? "تم جمع المبلغ كاملاً — بانتظار التحديثات"
          : `المتبقي: <strong>${dzd(item.remaining)}</strong>`
      }
      ${almost ? '<span class="hot-chip">+90% قارب على الاكتمال</span>' : ""}
    </p>

    <div class="actions">
      ${
        full
          ? `<a class="btn btn-ghost" href="${url}" target="_blank" rel="noreferrer">عرض الملف · Voir le dossier</a>`
          : `<a class="btn btn-gold" href="${dLink}" target="_blank" rel="noreferrer">تبرع الآن · CIB / Edahabia</a>`
      }
    </div>

    <div class="share-row">
      <button class="btn-share wa" type="button" data-act="wa" data-id="${esc(item.id)}">واتساب</button>
      <button class="btn-share fb" type="button" data-act="fb" data-id="${esc(item.id)}">فيسبوك</button>
      <button class="btn-share cp" type="button" data-act="copy" data-id="${esc(item.id)}">نسخ النص</button>
      <button class="btn-share view" type="button" data-act="open" data-id="${esc(item.id)}">التفاصيل</button>
    </div>
  </article>`;
}

function filteredItems() {
  const items = state.feed && Array.isArray(state.feed.items) ? state.feed.items : [];
  if (state.filter === "urgent") return items.filter((i) => i.urgency === "URGENT_24H");
  if (state.filter === "almost") return items.filter((i) => Number(i.percent) >= 90);
  return items;
}

function render() {
  const feed = state.feed;
  const base = state.base;
  const list = $("list");

  // Header live status
  const badge = $("liveBadge");
  const liveText = $("liveText");
  badge.classList.remove("is-error");
  if (state.loading && !feed) {
    liveText.textContent = "جارٍ التحديث…";
  } else if (feed && feed.ok === false) {
    badge.classList.add("is-error");
    liveText.textContent = "الخادم غير متاح — عرض آخر بيانات";
  } else if (feed && feed.generatedAt) {
    const t = new Date(feed.generatedAt);
    const hh = String(t.getHours()).padStart(2, "0");
    const mm = String(t.getMinutes()).padStart(2, "0");
    liveText.textContent = `تحديث مباشر · آخر تحديث ${hh}:${mm}`;
  } else {
    liveText.textContent = "تحديث مباشر";
  }

  // Stats
  const stats = (feed && feed.stats) || null;
  $("statUrgent").textContent = stats ? String(stats.urgent ?? 0) : "–";
  $("statActive").textContent = stats ? String(stats.active ?? 0) : "–";
  $("statAlmost").textContent = stats ? String(stats.almostFunded ?? 0) : "–";

  // Tabs
  document.querySelectorAll("#tabs .tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.filter === state.filter);
    tab.setAttribute("aria-selected", tab.dataset.filter === state.filter ? "true" : "false");
  });

  // List
  if (!feed && state.loading) {
    list.innerHTML = `<div class="empty"><div class="spinner"></div><p>جارٍ تحميل المرضى الموثّقين…</p></div>`;
  } else if (!feed || feed.ok === false) {
    const msg = feed && feed.error ? esc(feed.error) : "تعذّر الاتصال بالخادم";
    list.innerHTML = `<div class="empty error"><div class="big">⚠️</div><p>${msg}</p><p>تأكد من تشغيل الخادم أو صحّح العنوان من الإعدادات ⚙</p></div>`;
  } else {
    const items = filteredItems();
    if (items.length === 0) {
      const msg =
        state.filter === "urgent"
          ? "لا توجد حالات عاجلة (24 ساعة) موثّقة حالياً — اطّلع على كل المرضى."
          : state.filter === "almost"
            ? "لا توجد حالات بلغت 90% من هدفها بعد."
            : "لا توجد ملفات موثّقة منشورة حالياً.";
      list.innerHTML = `<div class="empty"><div class="big">🤲</div><p>${msg}</p></div>`;
    } else {
      list.innerHTML = items.map(cardHtml).join("");
    }
  }

  // Footer links
  $("linkStore").href = `${base}/?quick=urgent`;
  $("linkPool").href = `${base}/?pool=1`;
  $("linkDownload").href = `${base}/download`;
}

async function refresh() {
  state.loading = true;
  const btn = $("btnRefresh");
  btn.classList.add("is-spinning");
  render();
  const res = await sendMessage({ type: "EK_REFRESH" });
  state.loading = false;
  btn.classList.remove("is-spinning");
  state.feed = { ...res, baseUrl: res.baseUrl || state.base };
  state.error = res.ok === false ? res.error || "error" : null;
  render();
}

function findItem(id) {
  const items = state.feed && Array.isArray(state.feed.items) ? state.feed.items : [];
  return items.find((i) => i.id === id) || null;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function openSettings(open) {
  const panel = $("settingsPanel");
  panel.hidden = !open;
  if (open) {
    $("baseInput").value = state.base;
    $("baseInput").focus();
  }
}

async function saveBase() {
  const raw = $("baseInput").value;
  const next = cleanBase(raw);
  const origin = (() => {
    try {
      return new URL(next).origin;
    } catch {
      return null;
    }
  })();
  if (!origin) {
    toast("عنوان غير صالح · URL invalide");
    return;
  }

  try {
    const already = await chrome.permissions.contains({ origins: [`${origin}/*`] });
    if (!already) {
      const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
      if (!granted) {
        toast("الوصول إلى هذا النطاق مرفوض — Autorisation refusée");
        return;
      }
    }
  } catch {
    /* permission API can fail on some managed browsers — continue */
  }

  state.loading = true;
  const res = await sendMessage({ type: "EK_SET_BASE", baseUrl: next });
  state.loading = false;
  state.base = cleanBase(res.baseUrl || next);
  state.feed = { ...res, baseUrl: state.base };
  state.error = res.ok === false ? res.error || "error" : null;
  openSettings(false);
  render();
  if (res.ok) toast("تم الاتصال بنجاح · Connecté ✓");
  else toast("تعذّر الاتصال بالعنوان الجديد");
}

function wireEvents() {
  $("btnRefresh").addEventListener("click", () => refresh());
  $("btnSettings").addEventListener("click", () => openSettings($("settingsPanel").hidden));
  $("btnSaveBase").addEventListener("click", () => saveBase());
  $("btnCancelBase").addEventListener("click", () => openSettings(false));

  $("baseInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveBase();
    }
  });

  $("tabs").addEventListener("click", (e) => {
    const tab = e.target.closest(".tab");
    if (!tab) return;
    state.filter = tab.dataset.filter || "urgent";
    render();
  });

  $("list").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const item = findItem(btn.dataset.id);
    if (!item) return;
    const act = btn.dataset.act;
    const url = item.url || `${state.base}/patients/${item.id}`;
    const text = shareText(item);

    if (act === "wa") {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    } else if (act === "fb") {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "_blank", "noopener");
    } else if (act === "copy") {
      const ok = await copyText(text);
      toast(ok ? "تم نسخ نص المشاركة ✓" : "تعذّر النسخ — انسخ الرابط يدوياً");
    } else if (act === "open") {
      window.open(url, "_blank", "noopener");
    }
  });

  // Live updates pushed by the background service worker
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.feed && changes.feed.newValue) {
      const next = changes.feed.newValue;
      if (next.baseUrl && next.baseUrl !== state.base) return;
      state.feed = next;
      render();
    }
  });
}

async function init() {
  wireEvents();
  try {
    const stored = await chrome.storage.local.get(["baseUrl", "feed"]);
    state.base = cleanBase(stored.baseUrl || DEFAULT_BASE);
    if (stored.feed && Array.isArray(stored.feed.items)) state.feed = stored.feed;
  } catch {
    /* ignore */
  }
  render();
  await refresh();
  // Keep the ticker fresh while the popup stays open
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 30000);
}

document.addEventListener("DOMContentLoaded", init);
