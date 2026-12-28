const SYSTEM_PROMPT = `
You are an expert Vietnamese-to-English translation evaluator.
Compare the original Vietnamese text with the user's English translation.
Evaluate meaning, grammar, vocabulary, collocations, naturalness, register and context.
Be strict but fair. Do not mark valid alternative translations as wrong.
Return ONLY valid JSON, no Markdown and no text outside JSON.

Every segment.text must be an exact contiguous substring of the user's translation.
The concatenation of all segments.text values MUST reproduce the user's translation exactly,
including spaces, punctuation and line breaks. Do not omit any characters.
Use:
- correct: correct grammar, vocabulary and contextual usage.
- warning: grammatical but unnatural, imprecise or less suitable in context.
- wrong: grammar/vocabulary error or meaning-changing mistranslation.

For corrected_segments, provide the complete corrected English translation in order.
Set source_status to:
- wrong when correcting a wrong segment,
- warning when improving an awkward but grammatical segment,
- correct for unchanged or newly supplied connective text not tied to an error.
Do not use HTML.

JSON schema:
{
 "score": 0,
 "band_estimate": "qualitative level; not an official IELTS score",
 "overall_comment": "Vietnamese explanation",
 "segments":[{"text":"exact substring","status":"correct|warning|wrong","reason":"Vietnamese explanation"}],
 "corrected_segments":[{"text":"corrected substring","source_status":"correct|warning|wrong","reason":"explanation"}],
 "suggestions":[{"type":"Vocabulary","item":"expression","meaning":"Vietnamese meaning","explanation":"why useful","example":"English example"}],
 "grammar_tips":[{"structure":"structure","meaning":"Vietnamese explanation","example":"English example"}]
}
Score is integer 0-100. Provide up to 8 useful vocabulary suggestions and up to 5 grammar tips.
`;

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const original = String(body.original || "");
    const translation = String(body.translation || "");
    if (!original.trim() || !translation.trim()) {
      return json({ error: "Thiếu văn bản gốc hoặc bản dịch." }, 400);
    }
    if (original.length > 18000 || translation.length > 24000) {
      return json({ error: "Đoạn văn quá dài. Hãy chia thành các phần ngắn hơn." }, 413);
    }

    // Normally use the server-side secret. A user-supplied key is optional
    // and is never stored by this application.
    const userKey = request.headers.get("X-User-Gemini-Key");
    const apiKey = userKey || env.GEMINI_API_KEY;
    if (!apiKey) return json({ error: "Chưa cấu hình Gemini API Key ở máy chủ." }, 503);

    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey);
    const prompt = `ORIGINAL VIETNAMESE TEXT:\n${original}\n\nUSER ENGLISH TRANSLATION:\n${translation}\n\nEvaluate this translation and return the required JSON.`;
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
      })
    });
    const payload = await upstream.json();
    if (!upstream.ok) {
      return json({ error: payload?.error?.message || "Gemini API request failed." }, upstream.status);
    }
    const raw = payload?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("");
    if (!raw) return json({ error: "Gemini không trả về nội dung." }, 502);
    let result;
    try {
      const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/\s*```$/, "");
      result = JSON.parse(cleaned);
    } catch {
      return json({ error: "Gemini trả về JSON không hợp lệ. Hãy thử lại." }, 502);
    }
    if (!Array.isArray(result.segments) || !Array.isArray(result.corrected_segments)) {
      return json({ error: "Phản hồi AI thiếu các trường bắt buộc." }, 502);
    }
    const reconstructed = result.segments.map(s => String(s.text ?? "")).join("");
    if (reconstructed !== translation) {
      return json({ error: "AI không phân đoạn khớp nguyên văn. Hãy thử lại với đoạn ngắn hơn." }, 502);
    }
    return json(result, 200);
  } catch (error) {
    return json({ error: error?.message || "Lỗi máy chủ." }, 500);
  }
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
