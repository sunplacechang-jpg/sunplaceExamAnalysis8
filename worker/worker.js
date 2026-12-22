// 選用的雲端辨識後端（Cloudflare Workers）。API 金鑰只存在 Worker 的 Secret。
// 需要設定：ANTHROPIC_API_KEY（Secret）、ACCESS_CODE（Secret）、
// ALLOWED_ORIGIN（例如 https://你的帳號.github.io）、MODEL（選填）
const PROMPT = '這是台灣國中模擬考成績單。抄錄每位學生資料，只回傳 JSON 陣列：[{"no":"1","name":"王小明","g":["A","B++","B+","A+","C"],"w":4}]。' +
  "g 依序為國文、數學、英語、社會、自然的整科等級，只能是 A++,A+,A,B++,B+,B,C；w 是寫作級分 0-6。看不清楚或沒有列出就填空字串（w 填 null），不可猜測或由分數換算。";

export default {
  async fetch(request, env) {
    const cors = {
      "access-control-allow-origin": env.ALLOWED_ORIGIN || "",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type, x-access-code",
    };
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return reply({ error: "method" }, 405);
    if (!env.ALLOWED_ORIGIN || request.headers.get("origin") !== env.ALLOWED_ORIGIN) return reply({ error: "origin" }, 403);
    if (!env.ACCESS_CODE || request.headers.get("x-access-code") !== env.ACCESS_CODE) return reply({ error: "code" }, 401);
    let image;
    try { ({ image } = await request.json()); } catch { return reply({ error: "json" }, 400); }
    if (typeof image !== "string" || image.length > 7_000_000) return reply({ error: "image" }, 400);

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: env.MODEL || "claude-sonnet-5-6",
        max_tokens: 8000,
        messages: [{ role: "user", content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
          { type: "text", text: PROMPT },
        ] }],
      }),
    });
    if (!res.ok) return reply({ error: "upstream" }, res.status === 429 ? 429 : 502);
    const data = await res.json();
    const text = data.content.filter((c) => c.type === "text").map((c) => c.text).join("");
    try { return reply({ students: JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1)) }); }
    catch { return reply({ error: "parse" }, 502); }
  },
};
