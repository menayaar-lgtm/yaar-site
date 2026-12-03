// שערים יציגים של בנק ישראל עבור מחשבון הנסיעות לחו"ל.
// בנק ישראל לא מאפשר פנייה ישירה מהדפדפן, ולכן הדף פונה לכאן והפונקציה מביאה את הנתונים מהשרת.
// שימוש: /.netlify/functions/boi-rates?start=2026-09-04&end=2026-09-18
const SERIES = ["USD", "EUR", "GBP", "CHF"].map(c => `RER_${c}_ILS`).join(",");
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");

export default async (req) => {
  const q = new URL(req.url).searchParams;
  const start = q.get("start"), end = q.get("end");
  if (!isDate(start) || !isDate(end) || start > end) {
    return new Response("start/end must be YYYY-MM-DD", { status: 400 });
  }
  const url = `https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/${SERIES}` +
    `?startperiod=${start}&endperiod=${end}&format=csv`;
  try {
    const res = await fetch(url, { headers: { accept: "text/csv" }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return new Response(`BOI ${res.status}`, { status: 502 });
    const body = await res.text();
    // שער שפורסם לא משתנה: עבר — שמירה ליום; כולל היום — לשעה
    const today = new Date().toISOString().slice(0, 10);
    return new Response(body, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "cache-control": end < today ? "public, max-age=86400" : "public, max-age=3600",
      },
    });
  } catch (e) {
    return new Response("BOI unreachable", { status: 502 });
  }
};
