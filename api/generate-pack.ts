import { GoogleGenAI } from '@google/genai';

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
    message: 'Không thể kết nối máy chủ tạo câu hỏi ngay lúc này. Vui lòng thử lại.',
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const topic = typeof rawBody.topic === 'string' ? rawBody.topic.trim().slice(0, 100) : '';
    if (!topic || topic.length < 2) {
      res.status(400).json({ error: 'Vui lòng nhập chủ đề dài ít nhất 2 ký tự.' });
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
            title: { type: 'string' },
            subtitle: { type: 'string' },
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

    res.status(200).json({
      id: `custom-${Date.now()}`,
      title: String(parsed.title || topic).trim(),
      subtitle: String(parsed.subtitle || `Chuyến lặn tự do chủ đề ${topic}`).trim(),
      prompts,
    });
  } catch (err) {
    console.error('[api/generate-pack] error:', err);
    const mapped = extractGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
}
