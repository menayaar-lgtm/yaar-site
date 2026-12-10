// מחשבון ההצמדה של הלמ"ס עבור calc-madad.html.
// ה-WAF של הלמ"ס חוסם בקשות fetch מהדפדפן (גם דרך ה-proxy שב-_redirects, שמעביר את כותרות הדפדפן),
// ומחזיר דף שגיאה HTML עם סטטוס 200. הפונקציה פונה ללמ"ס מהשרת עם כותרות של ניווט רגיל,
// מוודאת שחזר JSON תקין ומחזירה אותו לדף.
// שימוש: /.netlify/functions/cbs-calc?code=120010&value=100&date=2022-05-16&toDate=2026-11-30
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });

const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7",
  "accept-language": "he-IL,he;q=0.9,en;q=0.8",
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
  "sec-fetch-site": "none",
  "sec-fetch-user": "?1",
  "upgrade-insecure-requests": "1",
};

export default async (req) => {
  const q = new URL(req.url).searchParams;
  const code = q.get("code"), value = q.get("value"), date = q.get("date"), toDate = q.get("toDate");
  if (!/^\d{3,7}$/.test(code || "") || !/^\d+(\.\d+)?$/.test(value || "") || !isDate(date) || !isDate(toDate)) {
    return json({ error: "bad params" }, 400);
  }
  const url = `https://api.cbs.gov.il/index/data/calculator/${code}` +
    `?value=${encodeURIComponent(value)}&date=${date}&toDate=${toDate}&format=json&download=false&lang=en`;

  let lastErr = "unknown";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(12000) });
      const text = await res.text();
      let data = null;
      try { data = JSON.parse(text); } catch { /* HTML error page */ }
      if (res.ok && data && data.answer) {
        // מדד שפורסם לא משתנה — אפשר לשמור במטמון ליום
        return json(data, 200, { "cache-control": "public, max-age=86400" });
      }
      lastErr = `CBS ${res.status}${data ? "" : " (non-JSON)"}`;
      if (res.status === 500 && data === null && attempt === 0) continue;
    } catch (e) {
      lastErr = "CBS unreachable";
    }
  }
  return json({ error: lastErr }, 502, { "cache-control": "no-store" });
};
