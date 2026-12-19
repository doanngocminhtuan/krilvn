import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export type RarityTier = 'miss' | 'plankton' | 'schooler' | 'rare' | 'deepcut' | 'krillion';

interface EvaluateRequestBody {
  prompt?: string;
  hint?: string;
  answer?: string;
  category?: string;
}

interface SampleAnswer {
  text: string;
  percent: number;
  depth: number;
}

interface ModelEvaluation {
  isValid: boolean;
  canonicalAnswer: string;
  estimatedPercent: number;
  reason: string;
  funFact: string;
  samples: Array<{
    text: string;
    percent: number;
    label: 'common' | 'mid' | 'rare' | 'obscure';
  }>;
}

function percentToDepth(percent: number): number {
  const clamped = Math.max(0.1, Math.min(95, percent));
  // Logarithmic curve so rare answers sink dramatically deeper (like krillion.io)
  // 50% -> ~150m, 20% -> ~310m, 8% -> ~500m, 3% -> ~700m, 0.5% -> ~940m, 0.1% -> 1000m
  const normalized = (Math.log10(95) - Math.log10(clamped)) / (Math.log10(95) - Math.log10(0.1));
  const raw = Math.round(50 + Math.pow(Math.max(0, Math.min(1, normalized)), 1.05) * 950);
  return Math.max(50, Math.min(1000, raw));
}

function depthToTier(isValid: boolean, depth: number): RarityTier {
  if (!isValid || depth <= 0) return 'miss';
  if (depth >= 850) return 'krillion';
  if (depth >= 650) return 'deepcut';
  if (depth >= 400) return 'rare';
  if (depth >= 200) return 'schooler';
  return 'plankton';
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|invalid api key|PERMISSION_DENIED|403/i.test(rawMessage)) {
    return {
      status: 500,
      message:
        'Chưa cấu hình hoặc khóa API không hợp lệ. Vui lòng kiểm tra mục Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Hệ thống đang quá tải hoặc hết hạn mức gọi. Vui lòng thử lại sau ít giây.',
    };
  }
  return {
    status: 502,
    message: 'Không thể kết nối máy chủ chấm điểm ngay lúc này. Vui lòng thử lại.',
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/evaluate', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as EvaluateRequestBody;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 300) : '';
    const hint = typeof body.hint === 'string' ? body.hint.trim().slice(0, 200) : '';
    const answer = typeof body.answer === 'string' ? body.answer.trim().slice(0, 140) : '';
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 100) : '';

    if (!prompt || !answer) {
      res.status(400).json({ error: 'Thiếu câu hỏi hoặc câu trả lời.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Máy chủ chưa có GEMINI_API_KEY. Vui lòng kiểm tra mục Settings > Secrets.',
      });
      return;
    }

    const systemInstruction = [
      'Bạn là giám khảo công tâm, hóm hỉnh và am hiểu sâu rộng cho trò chơi đố vui độ hiếm tiếng Việt "Vực Sâu" (lấy cảm hứng từ krillion.io / chương trình Pointless).',
      'Nhiệm vụ: Đánh giá câu trả lời của người chơi cho câu hỏi đã cho.',
      'Quy tắc chấm:',
      '1. Khoan dung với lỗi gõ nhỏ, viết hoa/thường, hoặc thiếu dấu tiếng Việt (ví dụ: "ha noi" = "Hà Nội", "bun bo hue" = "Bún bò Huế", "con co" nếu rõ nghĩa).',
      '2. Phải thực sự chính xác về mặt kiến thức và thỏa mãn MỌI điều kiện của câu hỏi (ví dụ chữ cái bắt đầu, số lượng, vị trí địa lý, thể loại...). Không chấp nhận câu trả lời mơ hồ quá mức, bịa đặt, sai thực tế hoặc chỉ lặp lại câu hỏi.',
      '3. Ước tính estimatedPercent (từ 0.1 đến 90): phần trăm người chơi Việt Nam sẽ nghĩ ngay ra đáp án đó khi chơi nhanh trong 35 giây.',
      '   - Rất phổ biến, đáp án đầu tiên hiện ra trong đầu: 25% đến 75%',
      '   - Khá quen thuộc, top 10 thường gặp: 8% đến 24%',
      '   - Khá hiếm, cần suy nghĩ chút: 2.5% đến 7.9%',
      '   - Rất hiếm, kiến thức sâu hoặc ít ai nhớ tới: 0.6% đến 2.4%',
      '   - Cực kỳ hiếm nhưng hoàn toàn đúng và có thật: 0.1% đến 0.5%',
      '   - Nếu sai (isValid = false), đặt estimatedPercent = 0.',
      '4. Luôn trả lời bằng tiếng Việt tự nhiên, ngắn gọn, súc tích.',
      '5. reason: 1 câu ngắn giải thích vì sao hợp lệ/không hợp lệ (hoặc vì sao hiếm/phổ biến).',
      '6. funFact: 1 câu thú vị/bổ ích liên quan đến đáp án chuẩn (nếu sai, gợi ý 1 đáp án hay).',
      '7. samples: Đưa ra đúng 4 đáp án hợp lệ khác (hoặc tiêu biểu) cho câu hỏi này ở 4 mức: common (phổ biến), mid (trung bình), rare (hiếm), obscure (rất hiếm), mỗi đáp án có percent hợp lý.',
    ].join('\n');

    const userInput = [
      `Chủ đề: ${category || 'Tổng hợp'}`,
      `Câu hỏi: ${prompt}`,
      hint ? `Gợi ý phạm vi: ${hint}` : '',
      `Câu trả lời của người chơi: "${answer}"`,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: userInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            isValid: {
              type: 'boolean',
              description: 'Câu trả lời có đúng và thỏa mãn mọi điều kiện không.',
            },
            canonicalAnswer: {
              type: 'string',
              description: 'Tên chuẩn tiếng Việt có dấu của đáp án (hoặc chuỗi người chơi nhập nếu sai).',
            },
            estimatedPercent: {
              type: 'number',
              description: 'Phần trăm người chơi Việt Nam sẽ chọn đáp án này (0 nếu sai, 0.1-90 nếu đúng).',
            },
            reason: {
              type: 'string',
              description: '1 câu ngắn giải thích kết quả chấm bằng tiếng Việt.',
            },
            funFact: {
              type: 'string',
              description: '1 câu thông tin thú vị bằng tiếng Việt.',
            },
            samples: {
              type: 'array',
              description: 'Đúng 4 đáp án mẫu ở 4 mức độ phổ biến đến cực hiếm.',
              items: {
                type: 'object',
                properties: {
                  text: { type: 'string' },
                  percent: { type: 'number' },
                  label: {
                    type: 'string',
                    enum: ['common', 'mid', 'rare', 'obscure'],
                  },
                },
                required: ['text', 'percent', 'label'],
              },
            },
          },
          required: ['isValid', 'canonicalAnswer', 'estimatedPercent', 'reason', 'funFact', 'samples'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Không nhận được phản hồi chấm điểm hợp lệ. Vui lòng thử lại.' });
      return;
    }

    const parsed = JSON.parse(rawText) as ModelEvaluation;
    const isValid = Boolean(parsed.isValid);
    const estimatedPercent = isValid
      ? Math.max(0.1, Math.min(95, Number(parsed.estimatedPercent) || 15))
      : 0;
    const depth = isValid ? percentToDepth(estimatedPercent) : 0;
    const tier = depthToTier(isValid, depth);

    const samples: SampleAnswer[] = Array.isArray(parsed.samples)
      ? parsed.samples.slice(0, 4).map((s) => {
          const pct = Math.max(0.1, Math.min(95, Number(s.percent) || 10));
          return {
            text: String(s.text || '').trim(),
            percent: Math.round(pct * 10) / 10,
            depth: percentToDepth(pct),
          };
        })
      : [];

    res.json({
      isValid,
      canonicalAnswer: String(parsed.canonicalAnswer || answer).trim(),
      estimatedPercent: Math.round(estimatedPercent * 10) / 10,
      depth,
      tier,
      reason: String(parsed.reason || '').trim(),
      funFact: String(parsed.funFact || '').trim(),
      samples: samples.sort((a, b) => a.depth - b.depth),
    });
  } catch (err) {
    console.error('[evaluate] error:', err);
    const mapped = extractGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/generate-pack', async (req: Request, res: Response) => {
  try {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 100) : '';
    if (!topic || topic.length < 2) {
      res.status(400).json({ error: 'Vui lòng nhập chủ đề dài ít nhất 2 ký tự.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Máy chủ chưa có GEMINI_API_KEY. Vui lòng kiểm tra mục Settings > Secrets.',
      });
      return;
    }

    const systemInstruction = [
      'Bạn là biên tập viên câu hỏi cho trò chơi đố vui độ hiếm tiếng Việt "Vực Sâu" (tương tự krillion.io).',
      'Hãy tạo ra đúng 7 câu hỏi MỞ (có ít nhất 15 đến hàng trăm đáp án đúng khác nhau) xoay quanh chủ đề người dùng yêu cầu.',
      'Quy tắc:',
      '- Câu hỏi phải ngắn gọn, rõ ràng, vui vẻ, phù hợp với người Việt.',
      '- MỖI câu phải có nhiều đáp án hợp lệ từ siêu phổ biến đến cực kỳ hiếm.',
      '- Không ra câu hỏi chỉ có 1 đáp án đúng duy nhất.',
      '- Tránh lặp lại kiểu hỏi giống nhau; hãy đa dạng hóa góc nhìn (địa lý, đặc điểm, chữ cái, thời gian, cảm giác, v.v.).',
      '- Kèm 1 dòng hint (gợi ý ngắn gọn phạm vi chấp nhận) cho mỗi câu.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `Tạo bộ 7 câu hỏi Vực Sâu bằng tiếng Việt cho chủ đề: "${topic}".`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Tên ngắn gọn hấp dẫn cho bộ câu hỏi.' },
            subtitle: { type: 'string', description: 'Mô tả 1 câu ngắn.' },
            prompts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  prompt: { type: 'string' },
                  hint: { type: 'string' },
                  category: { type: 'string' },
                },
                required: ['prompt', 'hint', 'category'],
              },
            },
          },
          required: ['title', 'subtitle', 'prompts'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Không tạo được bộ câu hỏi. Vui lòng thử lại.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      title?: string;
      subtitle?: string;
      prompts?: Array<{ prompt: string; hint: string; category: string }>;
    };

    const prompts = (parsed.prompts || []).slice(0, 7).map((p, idx) => ({
      id: `custom-${Date.now()}-${idx}`,
      prompt: String(p.prompt || '').trim(),
      hint: String(p.hint || '').trim(),
      category: String(p.category || topic).trim(),
    }));

    if (prompts.length < 5) {
      res.status(502).json({ error: 'Chủ đề chưa tạo đủ câu hỏi hợp lệ. Hãy thử chủ đề khác.' });
      return;
    }

    res.json({
      id: `custom-${Date.now()}`,
      title: String(parsed.title || topic).trim(),
      subtitle: String(parsed.subtitle || `Chuyến lặn tự do chủ đề ${topic}`).trim(),
      prompts,
    });
  } catch (err) {
    console.error('[generate-pack] error:', err);
    const mapped = extractGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '../dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vực Sâu server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
