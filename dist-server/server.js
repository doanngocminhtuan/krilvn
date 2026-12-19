// server.ts
import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var isProd = process.env.NODE_ENV === "production";
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
function percentToDepth(percent) {
  const clamped = Math.max(0.1, Math.min(95, percent));
  const normalized = (Math.log10(95) - Math.log10(clamped)) / (Math.log10(95) - Math.log10(0.1));
  const raw = Math.round(50 + Math.pow(Math.max(0, Math.min(1, normalized)), 1.05) * 950);
  return Math.max(50, Math.min(1e3, raw));
}
function depthToTier(isValid, depth) {
  if (!isValid || depth <= 0) return "miss";
  if (depth >= 850) return "krillion";
  if (depth >= 650) return "deepcut";
  if (depth >= 400) return "rare";
  if (depth >= 200) return "schooler";
  return "plankton";
}
function extractGeminiError(err) {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|invalid api key|PERMISSION_DENIED|403/i.test(rawMessage)) {
    return {
      status: 500,
      message: "Ch\u01B0a c\u1EA5u h\xECnh ho\u1EB7c kh\xF3a API kh\xF4ng h\u1EE3p l\u1EC7. Vui l\xF2ng ki\u1EC3m tra m\u1EE5c Settings > Secrets."
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: "H\u1EC7 th\u1ED1ng \u0111ang qu\xE1 t\u1EA3i ho\u1EB7c h\u1EBFt h\u1EA1n m\u1EE9c g\u1ECDi. Vui l\xF2ng th\u1EED l\u1EA1i sau \xEDt gi\xE2y."
    };
  }
  return {
    status: 502,
    message: "Kh\xF4ng th\u1EC3 k\u1EBFt n\u1ED1i m\xE1y ch\u1EE7 ch\u1EA5m \u0111i\u1EC3m ngay l\xFAc n\xE0y. Vui l\xF2ng th\u1EED l\u1EA1i."
  };
}
var app = express();
app.use(express.json({ limit: "1mb" }));
app.post("/api/evaluate", async (req, res) => {
  try {
    const body = req.body || {};
    const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 300) : "";
    const hint = typeof body.hint === "string" ? body.hint.trim().slice(0, 200) : "";
    const answer = typeof body.answer === "string" ? body.answer.trim().slice(0, 140) : "";
    const category = typeof body.category === "string" ? body.category.trim().slice(0, 100) : "";
    if (!prompt || !answer) {
      res.status(400).json({ error: "Thi\u1EBFu c\xE2u h\u1ECFi ho\u1EB7c c\xE2u tr\u1EA3 l\u1EDDi." });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "M\xE1y ch\u1EE7 ch\u01B0a c\xF3 GEMINI_API_KEY. Vui l\xF2ng ki\u1EC3m tra m\u1EE5c Settings > Secrets."
      });
      return;
    }
    const systemInstruction = [
      'B\u1EA1n l\xE0 gi\xE1m kh\u1EA3o c\xF4ng t\xE2m, h\xF3m h\u1EC9nh v\xE0 am hi\u1EC3u s\xE2u r\u1ED9ng cho tr\xF2 ch\u01A1i \u0111\u1ED1 vui \u0111\u1ED9 hi\u1EBFm ti\u1EBFng Vi\u1EC7t "V\u1EF1c S\xE2u" (l\u1EA5y c\u1EA3m h\u1EE9ng t\u1EEB krillion.io / ch\u01B0\u01A1ng tr\xECnh Pointless).',
      "Nhi\u1EC7m v\u1EE5: \u0110\xE1nh gi\xE1 c\xE2u tr\u1EA3 l\u1EDDi c\u1EE7a ng\u01B0\u1EDDi ch\u01A1i cho c\xE2u h\u1ECFi \u0111\xE3 cho.",
      "Quy t\u1EAFc ch\u1EA5m:",
      '1. Khoan dung v\u1EDBi l\u1ED7i g\xF5 nh\u1ECF, vi\u1EBFt hoa/th\u01B0\u1EDDng, ho\u1EB7c thi\u1EBFu d\u1EA5u ti\u1EBFng Vi\u1EC7t (v\xED d\u1EE5: "ha noi" = "H\xE0 N\u1ED9i", "bun bo hue" = "B\xFAn b\xF2 Hu\u1EBF", "con co" n\u1EBFu r\xF5 ngh\u0129a).',
      "2. Ph\u1EA3i th\u1EF1c s\u1EF1 ch\xEDnh x\xE1c v\u1EC1 m\u1EB7t ki\u1EBFn th\u1EE9c v\xE0 th\u1ECFa m\xE3n M\u1ECCI \u0111i\u1EC1u ki\u1EC7n c\u1EE7a c\xE2u h\u1ECFi (v\xED d\u1EE5 ch\u1EEF c\xE1i b\u1EAFt \u0111\u1EA7u, s\u1ED1 l\u01B0\u1EE3ng, v\u1ECB tr\xED \u0111\u1ECBa l\xFD, th\u1EC3 lo\u1EA1i...). Kh\xF4ng ch\u1EA5p nh\u1EADn c\xE2u tr\u1EA3 l\u1EDDi m\u01A1 h\u1ED3 qu\xE1 m\u1EE9c, b\u1ECBa \u0111\u1EB7t, sai th\u1EF1c t\u1EBF ho\u1EB7c ch\u1EC9 l\u1EB7p l\u1EA1i c\xE2u h\u1ECFi.",
      "3. \u01AF\u1EDBc t\xEDnh estimatedPercent (t\u1EEB 0.1 \u0111\u1EBFn 90): ph\u1EA7n tr\u0103m ng\u01B0\u1EDDi ch\u01A1i Vi\u1EC7t Nam s\u1EBD ngh\u0129 ngay ra \u0111\xE1p \xE1n \u0111\xF3 khi ch\u01A1i nhanh trong 35 gi\xE2y.",
      "   - R\u1EA5t ph\u1ED5 bi\u1EBFn, \u0111\xE1p \xE1n \u0111\u1EA7u ti\xEAn hi\u1EC7n ra trong \u0111\u1EA7u: 25% \u0111\u1EBFn 75%",
      "   - Kh\xE1 quen thu\u1ED9c, top 10 th\u01B0\u1EDDng g\u1EB7p: 8% \u0111\u1EBFn 24%",
      "   - Kh\xE1 hi\u1EBFm, c\u1EA7n suy ngh\u0129 ch\xFAt: 2.5% \u0111\u1EBFn 7.9%",
      "   - R\u1EA5t hi\u1EBFm, ki\u1EBFn th\u1EE9c s\xE2u ho\u1EB7c \xEDt ai nh\u1EDB t\u1EDBi: 0.6% \u0111\u1EBFn 2.4%",
      "   - C\u1EF1c k\u1EF3 hi\u1EBFm nh\u01B0ng ho\xE0n to\xE0n \u0111\xFAng v\xE0 c\xF3 th\u1EADt: 0.1% \u0111\u1EBFn 0.5%",
      "   - N\u1EBFu sai (isValid = false), \u0111\u1EB7t estimatedPercent = 0.",
      "4. Lu\xF4n tr\u1EA3 l\u1EDDi b\u1EB1ng ti\u1EBFng Vi\u1EC7t t\u1EF1 nhi\xEAn, ng\u1EAFn g\u1ECDn, s\xFAc t\xEDch.",
      "5. reason: 1 c\xE2u ng\u1EAFn gi\u1EA3i th\xEDch v\xEC sao h\u1EE3p l\u1EC7/kh\xF4ng h\u1EE3p l\u1EC7 (ho\u1EB7c v\xEC sao hi\u1EBFm/ph\u1ED5 bi\u1EBFn).",
      "6. funFact: 1 c\xE2u th\xFA v\u1ECB/b\u1ED5 \xEDch li\xEAn quan \u0111\u1EBFn \u0111\xE1p \xE1n chu\u1EA9n (n\u1EBFu sai, g\u1EE3i \xFD 1 \u0111\xE1p \xE1n hay).",
      "7. samples: \u0110\u01B0a ra \u0111\xFAng 4 \u0111\xE1p \xE1n h\u1EE3p l\u1EC7 kh\xE1c (ho\u1EB7c ti\xEAu bi\u1EC3u) cho c\xE2u h\u1ECFi n\xE0y \u1EDF 4 m\u1EE9c: common (ph\u1ED5 bi\u1EBFn), mid (trung b\xECnh), rare (hi\u1EBFm), obscure (r\u1EA5t hi\u1EBFm), m\u1ED7i \u0111\xE1p \xE1n c\xF3 percent h\u1EE3p l\xFD."
    ].join("\n");
    const userInput = [
      `Ch\u1EE7 \u0111\u1EC1: ${category || "T\u1ED5ng h\u1EE3p"}`,
      `C\xE2u h\u1ECFi: ${prompt}`,
      hint ? `G\u1EE3i \xFD ph\u1EA1m vi: ${hint}` : "",
      `C\xE2u tr\u1EA3 l\u1EDDi c\u1EE7a ng\u01B0\u1EDDi ch\u01A1i: "${answer}"`
    ].filter(Boolean).join("\n");
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: userInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            isValid: {
              type: "boolean",
              description: "C\xE2u tr\u1EA3 l\u1EDDi c\xF3 \u0111\xFAng v\xE0 th\u1ECFa m\xE3n m\u1ECDi \u0111i\u1EC1u ki\u1EC7n kh\xF4ng."
            },
            canonicalAnswer: {
              type: "string",
              description: "T\xEAn chu\u1EA9n ti\u1EBFng Vi\u1EC7t c\xF3 d\u1EA5u c\u1EE7a \u0111\xE1p \xE1n (ho\u1EB7c chu\u1ED7i ng\u01B0\u1EDDi ch\u01A1i nh\u1EADp n\u1EBFu sai)."
            },
            estimatedPercent: {
              type: "number",
              description: "Ph\u1EA7n tr\u0103m ng\u01B0\u1EDDi ch\u01A1i Vi\u1EC7t Nam s\u1EBD ch\u1ECDn \u0111\xE1p \xE1n n\xE0y (0 n\u1EBFu sai, 0.1-90 n\u1EBFu \u0111\xFAng)."
            },
            reason: {
              type: "string",
              description: "1 c\xE2u ng\u1EAFn gi\u1EA3i th\xEDch k\u1EBFt qu\u1EA3 ch\u1EA5m b\u1EB1ng ti\u1EBFng Vi\u1EC7t."
            },
            funFact: {
              type: "string",
              description: "1 c\xE2u th\xF4ng tin th\xFA v\u1ECB b\u1EB1ng ti\u1EBFng Vi\u1EC7t."
            },
            samples: {
              type: "array",
              description: "\u0110\xFAng 4 \u0111\xE1p \xE1n m\u1EABu \u1EDF 4 m\u1EE9c \u0111\u1ED9 ph\u1ED5 bi\u1EBFn \u0111\u1EBFn c\u1EF1c hi\u1EBFm.",
              items: {
                type: "object",
                properties: {
                  text: { type: "string" },
                  percent: { type: "number" },
                  label: {
                    type: "string",
                    enum: ["common", "mid", "rare", "obscure"]
                  }
                },
                required: ["text", "percent", "label"]
              }
            }
          },
          required: ["isValid", "canonicalAnswer", "estimatedPercent", "reason", "funFact", "samples"]
        }
      }
    });
    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "Kh\xF4ng nh\u1EADn \u0111\u01B0\u1EE3c ph\u1EA3n h\u1ED3i ch\u1EA5m \u0111i\u1EC3m h\u1EE3p l\u1EC7. Vui l\xF2ng th\u1EED l\u1EA1i." });
      return;
    }
    const parsed = JSON.parse(rawText);
    const isValid = Boolean(parsed.isValid);
    const estimatedPercent = isValid ? Math.max(0.1, Math.min(95, Number(parsed.estimatedPercent) || 15)) : 0;
    const depth = isValid ? percentToDepth(estimatedPercent) : 0;
    const tier = depthToTier(isValid, depth);
    const samples = Array.isArray(parsed.samples) ? parsed.samples.slice(0, 4).map((s) => {
      const pct = Math.max(0.1, Math.min(95, Number(s.percent) || 10));
      return {
        text: String(s.text || "").trim(),
        percent: Math.round(pct * 10) / 10,
        depth: percentToDepth(pct)
      };
    }) : [];
    res.json({
      isValid,
      canonicalAnswer: String(parsed.canonicalAnswer || answer).trim(),
      estimatedPercent: Math.round(estimatedPercent * 10) / 10,
      depth,
      tier,
      reason: String(parsed.reason || "").trim(),
      funFact: String(parsed.funFact || "").trim(),
      samples: samples.sort((a, b) => a.depth - b.depth)
    });
  } catch (err) {
    console.error("[evaluate] error:", err);
    const mapped = extractGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});
app.post("/api/generate-pack", async (req, res) => {
  try {
    const topic = typeof req.body?.topic === "string" ? req.body.topic.trim().slice(0, 100) : "";
    if (!topic || topic.length < 2) {
      res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp ch\u1EE7 \u0111\u1EC1 d\xE0i \xEDt nh\u1EA5t 2 k\xFD t\u1EF1." });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "M\xE1y ch\u1EE7 ch\u01B0a c\xF3 GEMINI_API_KEY. Vui l\xF2ng ki\u1EC3m tra m\u1EE5c Settings > Secrets."
      });
      return;
    }
    const systemInstruction = [
      'B\u1EA1n l\xE0 bi\xEAn t\u1EADp vi\xEAn c\xE2u h\u1ECFi cho tr\xF2 ch\u01A1i \u0111\u1ED1 vui \u0111\u1ED9 hi\u1EBFm ti\u1EBFng Vi\u1EC7t "V\u1EF1c S\xE2u" (t\u01B0\u01A1ng t\u1EF1 krillion.io).',
      "H\xE3y t\u1EA1o ra \u0111\xFAng 7 c\xE2u h\u1ECFi M\u1EDE (c\xF3 \xEDt nh\u1EA5t 15 \u0111\u1EBFn h\xE0ng tr\u0103m \u0111\xE1p \xE1n \u0111\xFAng kh\xE1c nhau) xoay quanh ch\u1EE7 \u0111\u1EC1 ng\u01B0\u1EDDi d\xF9ng y\xEAu c\u1EA7u.",
      "Quy t\u1EAFc:",
      "- C\xE2u h\u1ECFi ph\u1EA3i ng\u1EAFn g\u1ECDn, r\xF5 r\xE0ng, vui v\u1EBB, ph\xF9 h\u1EE3p v\u1EDBi ng\u01B0\u1EDDi Vi\u1EC7t.",
      "- M\u1ED6I c\xE2u ph\u1EA3i c\xF3 nhi\u1EC1u \u0111\xE1p \xE1n h\u1EE3p l\u1EC7 t\u1EEB si\xEAu ph\u1ED5 bi\u1EBFn \u0111\u1EBFn c\u1EF1c k\u1EF3 hi\u1EBFm.",
      "- Kh\xF4ng ra c\xE2u h\u1ECFi ch\u1EC9 c\xF3 1 \u0111\xE1p \xE1n \u0111\xFAng duy nh\u1EA5t.",
      "- Tr\xE1nh l\u1EB7p l\u1EA1i ki\u1EC3u h\u1ECFi gi\u1ED1ng nhau; h\xE3y \u0111a d\u1EA1ng h\xF3a g\xF3c nh\xECn (\u0111\u1ECBa l\xFD, \u0111\u1EB7c \u0111i\u1EC3m, ch\u1EEF c\xE1i, th\u1EDDi gian, c\u1EA3m gi\xE1c, v.v.).",
      "- K\xE8m 1 d\xF2ng hint (g\u1EE3i \xFD ng\u1EAFn g\u1ECDn ph\u1EA1m vi ch\u1EA5p nh\u1EADn) cho m\u1ED7i c\xE2u."
    ].join("\n");
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: `T\u1EA1o b\u1ED9 7 c\xE2u h\u1ECFi V\u1EF1c S\xE2u b\u1EB1ng ti\u1EBFng Vi\u1EC7t cho ch\u1EE7 \u0111\u1EC1: "${topic}".`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string", description: "T\xEAn ng\u1EAFn g\u1ECDn h\u1EA5p d\u1EABn cho b\u1ED9 c\xE2u h\u1ECFi." },
            subtitle: { type: "string", description: "M\xF4 t\u1EA3 1 c\xE2u ng\u1EAFn." },
            prompts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  prompt: { type: "string" },
                  hint: { type: "string" },
                  category: { type: "string" }
                },
                required: ["prompt", "hint", "category"]
              }
            }
          },
          required: ["title", "subtitle", "prompts"]
        }
      }
    });
    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "Kh\xF4ng t\u1EA1o \u0111\u01B0\u1EE3c b\u1ED9 c\xE2u h\u1ECFi. Vui l\xF2ng th\u1EED l\u1EA1i." });
      return;
    }
    const parsed = JSON.parse(rawText);
    const prompts = (parsed.prompts || []).slice(0, 7).map((p, idx) => ({
      id: `custom-${Date.now()}-${idx}`,
      prompt: String(p.prompt || "").trim(),
      hint: String(p.hint || "").trim(),
      category: String(p.category || topic).trim()
    }));
    if (prompts.length < 5) {
      res.status(502).json({ error: "Ch\u1EE7 \u0111\u1EC1 ch\u01B0a t\u1EA1o \u0111\u1EE7 c\xE2u h\u1ECFi h\u1EE3p l\u1EC7. H\xE3y th\u1EED ch\u1EE7 \u0111\u1EC1 kh\xE1c." });
      return;
    }
    res.json({
      id: `custom-${Date.now()}`,
      title: String(parsed.title || topic).trim(),
      subtitle: String(parsed.subtitle || `Chuy\u1EBFn l\u1EB7n t\u1EF1 do ch\u1EE7 \u0111\u1EC1 ${topic}`).trim(),
      prompts
    });
  } catch (err) {
    console.error("[generate-pack] error:", err);
    const mapped = extractGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});
async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "../dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`V\u1EF1c S\xE2u server listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
