/* El-Khair DZ — Chrome Extension service worker (MV3)
 * Periodically pulls the public ACTIVE-only feed from /api/extension/feed,
 * updates the toolbar badge with the number of 24h urgent verified cases,
 * and raises a desktop notification when a case crosses 90% funding.
 */

const DEFAULT_BASE = "http://localhost:3000";
const ALARM_NAME = "ek-feed-refresh";
const ALERT_THRESHOLD = 90;

function normalizeBase(raw) {
  let url = String(raw || "").trim();
  if (!url) return DEFAULT_BASE;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  return url.replace(/\/+$/, "");
}

async function getBase() {
  const { baseUrl } = await chrome.storage.local.get("baseUrl");
  return normalizeBase(baseUrl);
}

function fmtNumber(n) {
  const num = Math.round(Number(n) || 0);
  return num.toLocaleString("en-US");
}

function fmtDZD(n) {
  return fmtNumber(n) + " دج";
}

async function updateBadge(stats) {
  const urgent = Number(stats && stats.urgent) || 0;
  try {
    await chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
    await chrome.action.setBadgeTextColor({ color: "#ffffff" }).catch(() => undefined);
    await chrome.action.setBadgeText({ text: urgent > 0 ? (urgent > 99 ? "99+" : String(urgent)) : "" });
    await chrome.action.setTitle({
      title:
        urgent > 0
          ? `El-Khair DZ — ${urgent} cas urgent(s) vérifié(s) à financer sous 24h · ${urgent} حالة عاجلة`
          : "El-Khair DZ — Dossiers médicaux vérifiés · منصة الخير",
    });
  } catch {
    /* badge APIs are best-effort */
  }
}

async function checkAlmostFunded(items) {
  const list = Array.isArray(items) ? items : [];
  const { alerted = [] } = await chrome.storage.local.get("alerted");
  const known = new Set(alerted);
  const hot = list.filter((i) => Number(i.percent) >= ALERT_THRESHOLD);

  for (const item of hot) {
    if (known.has(item.id)) continue;
    known.add(item.id);
    const title =
      item.percent >= 100
        ? `✅ ${item.patientName} — objectif atteint ! · تم بلوغ الهدف`
        : `🔥 ${item.percent}% financer — ${item.patientName}`;
    const message =
      item.percent >= 100
        ? `${item.code} · ${fmtDZD(item.raisedAmount)} collectés. Merci aux donateurs !`
        : `${item.code} · Il ne manque que ${fmtDZD(item.remaining)} pour atteindre l'objectif. Il reste ${fmtDZD(Math.max(0, item.goal - item.raisedAmount))} à financer.`;
    try {
      await chrome.notifications.create(`ek-almost-${item.id}`, {
        type: "basic",
        iconUrl: chrome.runtime.getURL("icons/icon128.png"),
        title,
        message: `${message}\nمنصة الخير — El-Khair DZ`,
        priority: 2,
        requireInteraction: false,
        buttons: [{ title: "تبرع الآن · Donate (CIB / Edahabia)" }],
      });
    } catch {
      /* notifications can be disabled by the OS */
    }
  }

  const pruned = [...known].filter((id) => hot.some((i) => i.id === id));
  if (pruned.length !== alerted.length || pruned.some((id, i) => alerted[i] !== id)) {
    await chrome.storage.local.set({ alerted: pruned });
  }
}

async function refreshFeed() {
  const base = await getBase();
  try {
    const res = await fetch(`${base}/api/extension/feed`, { cache: "no-store", credentials: "omit" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const feed = {
      ok: true,
      baseUrl: base,
      generatedAt: data.generatedAt || new Date().toISOString(),
      stats: data.stats || { active: 0, urgent: 0, almostFunded: 0 },
      items: Array.isArray(data.items) ? data.items : [],
    };
    await chrome.storage.local.set({ feed, lastError: null });
    await updateBadge(feed.stats);
    await checkAlmostFunded(feed.items);
    return feed;
  } catch (err) {
    const { feed: previous } = await chrome.storage.local.get("feed");
    const error = `Serveur injoignable : ${base}`;
    await chrome.storage.local.set({ lastError: error });
    return {
      ...(previous || { items: [], stats: { active: 0, urgent: 0, almostFunded: 0 } }),
      ok: false,
      baseUrl: base,
      error,
    };
  }
}

async function ensureAlarm() {
  try {
    const existing = await chrome.alarms.get(ALARM_NAME);
    if (!existing) {
      await chrome.alarms.create(ALARM_NAME, { delayInMinutes: 0.5, periodInMinutes: 1 });
    }
  } catch {
    /* ignore */
  }
}

function openDonateFromNotification(notificationId) {
  const prefix = "ek-almost-";
  if (!notificationId || !notificationId.startsWith(prefix)) return;
  const id = notificationId.slice(prefix.length);
  chrome.storage.local.get("feed").then(({ feed }) => {
    const item = feed && Array.isArray(feed.items) ? feed.items.find((i) => i.id === id) : null;
    const base = (feed && feed.baseUrl) || DEFAULT_BASE;
    const url = item && item.url ? `${item.url}?donate=1#donate` : base;
    chrome.tabs.create({ url });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  ensureAlarm();
  refreshFeed();
});

chrome.runtime.onStartup.addListener(() => {
  ensureAlarm();
  refreshFeed();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm && alarm.name === ALARM_NAME) refreshFeed();
});

chrome.notifications.onClicked.addListener((id) => {
  chrome.notifications.clear(id);
  openDonateFromNotification(id);
});

chrome.notifications.onButtonClicked.addListener((id) => {
  chrome.notifications.clear(id);
  openDonateFromNotification(id);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return undefined;

  if (msg.type === "EK_REFRESH") {
    refreshFeed().then(sendResponse);
    return true;
  }

  if (msg.type === "EK_SET_BASE") {
    (async () => {
      const base = normalizeBase(msg.baseUrl);
      await chrome.storage.local.set({ baseUrl: base, alerted: [] });
      const feed = await refreshFeed();
      sendResponse({ ...feed, baseUrl: base });
    })();
    return true;
  }

  return undefined;
});
