import { GoogleGenAI } from '@google/genai';

type RarityTier = 'miss' | 'plankton' | 'schooler' | 'rare' | 'deepcut' | 'krillion';

interface EvaluateRequestBody {
  prompt?: string;
  hint?: string;
  answer?: string;
  category?: string;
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
      message: 'Chưa cấu hình hoặc GEMINI_API_KEY không hợp lệ. Vui lòng kiểm tra biến môi trường.',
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

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const body = rawBody as EvaluateRequestBody;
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
        error: 'Máy chủ chưa có biến môi trường GEMINI_API_KEY trên Vercel.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const systemInstruction = [
      'Bạn là giám khảo công tâm, hóm hỉnh và am hiểu sâu rộng cho trò chơi đố vui độ hiếm tiếng Việt "Vực Sâu" (lấy cảm hứng từ krillion.io / chương trình Pointless).',
      'Nhiệm vụ: Đánh giá câu trả lời của người chơi cho câu hỏi đã cho.',
      'Quy tắc chấm:',
      '1. Khoan dung với lỗi gõ nhỏ, viết hoa/thường, hoặc thiếu dấu tiếng Việt (ví dụ: "ha noi" = "Hà Nội", "bun bo hue" = "Bún bò Huế").',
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
            isValid: { type: 'boolean' },
            canonicalAnswer: { type: 'string' },
            estimatedPercent: { type: 'number' },
            reason: { type: 'string' },
            funFact: { type: 'string' },
            samples: {
              type: 'array',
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

    const samples = Array.isArray(parsed.samples)
      ? parsed.samples.slice(0, 4).map((s) => {
          const pct = Math.max(0.1, Math.min(95, Number(s.percent) || 10));
          return {
            text: String(s.text || '').trim(),
            percent: Math.round(pct * 10) / 10,
            depth: percentToDepth(pct),
          };
        })
      : [];

    res.status(200).json({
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
    console.error('[api/evaluate] error:', err);
    const mapped = extractGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
}
