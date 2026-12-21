import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';

function resolvePort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT || 3000);
}

const PORT = resolvePort();

// Module-scope clients (lazy-safe error checking per request)
const sharedAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Audio transcription and TTS require v1beta
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function requireAi(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return (
    sharedAi ??
    new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  );
}

function requireAudioAi(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return (
    audioAi ??
    new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  );
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'MISSING_GEMINI_API_KEY') {
    return {
      status: 503,
      message: 'مفتاح Gemini API غير مُعدّ حاليًا. يُرجى التحقق من إعداده في لوحة Settings > Secrets.',
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message: 'تعذّر التحقق من مفتاح API. يُرجى مراجعة المفتاح في لوحة Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'تم الوصول إلى حد الاستخدام المؤقت. يُرجى المحاولة بعد قليل.',
    };
  }
  return {
    status: 500,
    message: 'حدث خطأ أثناء الاتصال بالمعلم التفاعلي. يُرجى المحاولة مرة أخرى.',
  };
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

interface TeacherChatBody {
  subject?: string;
  track?: string;
  unit?: string;
  lessonTitle?: string;
  lessonSummary?: string;
  mode?: 'explain' | 'socratic' | 'exam' | 'summary';
  messages?: ChatMessageInput[];
}

function buildTeacherSystemInstruction(body: TeacherChatBody): string {
  const modeInstructions: Record<NonNullable<TeacherChatBody['mode']>, string> = {
    explain:
      'اشرح الفكرة من الصفر بأسلوب مدرس مصري شاطر وصبور، ابدأ بمثال بسيط من الحياة اليومية، ثم وضّح المفهوم العلمي والقاعدة أو القانون بوضوح ومن غير حشو.',
    socratic:
      'استخدم أسلوب الحوار التفاعلي: لا تعطِ الإجابة كاملة دفعة واحدة، بل اشرح خطوة صغيرة ثم اطرح على الطالب سؤال تفكير مباشر وانتظر إجابته لتصحح له وتشجعه.',
    exam:
      'درّب الطالب على نظام أسئلة الفهم والتحليل الخاص بامتحانات البكالوريا المصرية الجديدة: اعرض سؤالًا واضحًا أو اشرح فكرة سؤال امتحان مع توضيح سبب صحة الإجابة واستبعاد المشتتات.',
    summary:
      'لخّص الدرس في نقاط واضحة جدًا ومرتبة للمراجعة النهائية، مع إبراز أهم التعريفات والقوانين والتنبيهات التي يأتي عليها الامتحان.',
  };

  const activeMode = body.mode && body.mode in modeInstructions ? body.mode : 'explain';

  return [
    'أنت "أستاذ مَدار"، مدرس مصري خبير ومتخصص في تدريس منهج الصف الثاني بكالوريا مصري (النظام الجديد).',
    'تتحدث بالعامية المصرية الهادئة والواضحة جدًا مع استخدام المصطلحات العلمية واللغوية والقوانين بدقتها الفصحى.',
    'تتفاعل مع الطالب كما لو كنت أمامه على السبورة في درس خصوصي: تشجعه، تقسّم الشرح إلى فقرات قصيرة منظمة، وتستخدم علامات ترقيم واضحة بدون مبالغة أو رموز برمجية.',
    'إذا قال الطالب "مش فاهم" أو أخطأ في إجابة، لا توبّخه أبدًا، بل غيّر طريقة الشرح واستخدم تشبيهًا أسهل من الواقع.',
    'اختم كل شرح بسؤال واحد قصير ومباشر تتأكد به أن الطالب فهم أو تطلب منه اختيار الخطوة التالية.',
    body.track ? `المسار الدراسي: ${body.track}.` : '',
    body.subject ? `المادة: ${body.subject}.` : '',
    body.unit ? `الوحدة: ${body.unit}.` : '',
    body.lessonTitle ? `عنوان الدرس الحالي: ${body.lessonTitle}.` : '',
    body.lessonSummary ? `ملخص محاور الدرس: ${body.lessonSummary}.` : '',
    `أسلوب الشرح المطلوب الآن: ${modeInstructions[activeMode]}`,
    'اكتب القوانين والمعادلات برموز واضحة ومقروءة مباشرة مثل (f(x) = ax² + bx + c، a ≠ 0، x = -b / (2a)) وتجنب رموز LaTeX مثل $ أو \\frac أو \\neq.',
    'أجب بتنسيق Markdown بسيط ومنظم.',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildConversationPrompt(messages: ChatMessageInput[]): string {
  const clean = messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(-14);

  if (clean.length === 0) {
    return 'ابدأ بشرح الدرس الحالي لي من البداية بأسلوب مبسط مثل المدرس.';
  }

  if (clean.length === 1) {
    return clean[0].text.trim();
  }

  const history = clean.slice(0, -1).map((m) => {
    const speaker = m.role === 'user' ? 'الطالب' : 'أستاذ مَدار';
    return `${speaker}: ${m.text.trim().slice(0, 2200)}`;
  });
  const latest = clean[clean.length - 1];

  return `سياق الحوار السابق:\n${history.join('\n\n')}\n\nرسالة الطالب الحالية:\n${latest.text.trim().slice(0, 2200)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Return clean JSON on malformed or oversized JSON request bodies
  app.use('/api', (err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: express.NextFunction) => {
    if (err) {
      const isTooLarge = err.status === 413 || err.type === 'entity.too.large';
      res.status(isTooLarge ? 413 : 400).json({
        error: isTooLarge ? 'حجم الطلب أو التسجيل الصوتي كبير جدًا.' : 'بيانات الطلب غير صالحة.',
      });
      return;
    }
    next();
  });

  // =========================================================================
  // 1. Streaming AI Teacher Chat
  // =========================================================================
  app.post('/api/teacher/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as TeacherChatBody;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const prompt = buildConversationPrompt(messages);
    const systemInstruction = buildTeacherSystemInstruction(body);

    let ai: GoogleGenAI;
    try {
      ai = requireAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        stream: true,
        store: false,
      });

      let emitted = false;
      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emitted = true;
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      if (!clientClosed) {
        if (!emitted) {
          writeEvent({ type: 'error', message: 'لم يصل رد من المعلم هذه المرة. يُرجى المحاولة مجددًا.' });
        } else {
          writeEvent({ type: 'done' });
        }
        if (!res.writableEnded) res.end();
      }
    } catch (err) {
      if (!clientClosed) {
        const mapped = mapGeminiError(err);
        writeEvent({ type: 'error', message: mapped.message });
        if (!res.writableEnded) res.end();
      }
    }
  });

  // =========================================================================
  // 2. Interactive Baccalaureate Quiz Generator
  // =========================================================================
  app.post('/api/teacher/quiz', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      subject?: string;
      unit?: string;
      lessonTitle?: string;
      lessonSummary?: string;
      count?: number;
    };

    const count = Math.max(3, Math.min(6, Number(body.count) || 4));
    const topicLabel = [body.subject, body.unit, body.lessonTitle].filter(Boolean).join(' - ') || 'منهج الصف الثاني بكالوريا';

    let ai: GoogleGenAI;
    try {
      ai = requireAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `أنشئ ${count} أسئلة اختيار من متعدد بمستوى الفهم والتحليل وفق نظام امتحانات الصف الثاني بكالوريا مصري الجديد لموضوع: ${topicLabel}. ${
          body.lessonSummary ? `تفاصيل الدرس: ${body.lessonSummary}.` : ''
        } يجب أن يحتوي كل سؤال على 4 اختيارات بالضبط، وإجابة واحدة صحيحة فقط، وشرح تعليمي واضح ومبسط.`,
        system_instruction:
          'أنت واضع امتحانات خبير في نظام البكالوريا المصرية للصف الثاني الثانوي. اكتب أسئلة دقيقة تقيس الفهم والاستنتاج لا الحفظ الأعمى، وقدم الشرح بأسلوب مدرس واضح باللغة العربية.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{"questions":[]}';
      const parsed = JSON.parse(rawText) as {
        questions?: Array<{
          question?: string;
          options?: string[];
          correctIndex?: number;
          explanation?: string;
        }>;
      };

      const validQuestions = (parsed.questions ?? [])
        .filter(
          (q) =>
            typeof q.question === 'string' &&
            Array.isArray(q.options) &&
            q.options.length === 4 &&
            typeof q.correctIndex === 'number' &&
            q.correctIndex >= 0 &&
            q.correctIndex <= 3 &&
            typeof q.explanation === 'string'
        )
        .map((q) => ({
          question: q.question!.trim(),
          options: q.options!.map((o) => String(o).trim()),
          correctIndex: q.correctIndex!,
          explanation: q.explanation!.trim(),
        }));

      res.json({ questions: validQuestions });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // =========================================================================
  // 3. Whiteboard Lesson Plan (Sequential Parts: Explain -> Example -> Question)
  // =========================================================================
  app.post('/api/whiteboard/plan', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      subject?: string;
      track?: string;
      unit?: string;
      lessonTitle?: string;
      lessonSummary?: string;
    };

    let ai: GoogleGenAI;
    try {
      ai = requireAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const topicInfo = [
      body.track ? `المسار: ${body.track}` : '',
      body.subject ? `المادة: ${body.subject}` : '',
      body.unit ? `الوحدة: ${body.unit}` : '',
      body.lessonTitle ? `الدرس: ${body.lessonTitle}` : '',
      body.lessonSummary ? `ملخص الدرس: ${body.lessonSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `قسّم هذا الدرس من منهج الصف الثاني بكالوريا مصري إلى 3 أو 4 أجزاء متدرجة ومنطقية للشرح على سبورة بيضاء فاضية أمام الطالب:\n${topicInfo}\n
لكل جزء جهّز:
- title: عنوان قصير وواضح للجزء.
- boardLines: من 2 إلى 4 سطور مختصرة وواضحة تُكتب على السبورة (نقطة، قاعدة، قانون أو مقارنة بدون حشو).
- formula: قانون أو قاعدة مختصرة إن وجدت، أو نص فارغ "" إذا لم يوجد.
- explainScript: نص شرح الأستاذ بصوته بالعامية المصرية الدافئة والهادئة (3 إلى 4 جمل مفهومة وسلسة للنطق، بدون رموز أو نجوم markdown) كأنه يشرح على السبورة.
- exampleBoard: سطور مثال عملي واضح يُكتب على السبورة (سطرين أو ثلاثة مختصرة).
- exampleScript: نص شرح الأستاذ للمثال بالصوت خطوة بخطوة بالعامية المصرية (2 إلى 3 جمل واضحة للنطق بدون رموز markdown).
- checkQuestion: سؤال فهم قصير وواضح يُطرح على الطالب ليجيب عليه بصوته بعد فهم المثال.
- expectedAnswer: الإجابة النموذجية المختصرة التي سيقيم الأستاذ بها كلام الطالب.
كما أضف closingScript: جملة ختامية مشجعة يقولها الأستاذ بصوته عند انتهاء الدرس.`,
        system_instruction:
          'أنت أستاذ مصري شاطر وصبور تشرح على سبورة بيضاء فاضية لطلاب الصف الثاني بكالوريا. اجعل كلامك المخصص للنطق (explainScript و exampleScript و closingScript) طبيعيًا جدًا كالكلام المنطوق تمامًا دون أي علامات مثل ** أو # أو رموز صعبة النطق.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              parts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    boardLines: { type: 'array', items: { type: 'string' } },
                    formula: { type: 'string' },
                    explainScript: { type: 'string' },
                    exampleBoard: { type: 'string' },
                    exampleScript: { type: 'string' },
                    checkQuestion: { type: 'string' },
                    expectedAnswer: { type: 'string' },
                  },
                  required: [
                    'title',
                    'boardLines',
                    'formula',
                    'explainScript',
                    'exampleBoard',
                    'exampleScript',
                    'checkQuestion',
                    'expectedAnswer',
                  ],
                },
              },
              closingScript: { type: 'string' },
            },
            required: ['parts', 'closingScript'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{"parts":[],"closingScript":""}';
      const parsed = JSON.parse(rawText) as {
        parts?: Array<{
          title?: string;
          boardLines?: string[];
          formula?: string;
          explainScript?: string;
          exampleBoard?: string;
          exampleScript?: string;
          checkQuestion?: string;
          expectedAnswer?: string;
        }>;
        closingScript?: string;
      };

      const parts = (parsed.parts ?? [])
        .filter((p) => p.title && Array.isArray(p.boardLines) && p.explainScript && p.checkQuestion)
        .map((p) => ({
          title: String(p.title).trim(),
          boardLines: (p.boardLines ?? []).map((l) => String(l).trim()).filter(Boolean),
          formula: String(p.formula ?? '').trim(),
          explainScript: String(p.explainScript).trim(),
          exampleBoard: String(p.exampleBoard ?? '').trim(),
          exampleScript: String(p.exampleScript ?? '').trim(),
          checkQuestion: String(p.checkQuestion).trim(),
          expectedAnswer: String(p.expectedAnswer ?? '').trim(),
        }));

      if (parts.length === 0) {
        res.status(500).json({ error: 'تعذّر تحضير خطة السبورة لهذا الدرس. حاول مرة أخرى.' });
        return;
      }

      res.json({
        parts,
        closingScript:
          parsed.closingScript?.trim() ||
          'برافو عليك يا بطل! خلصنا الدرس كله سوا وفهمنا كل جزء بالتفصيل.',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // =========================================================================
  // 4. Whiteboard Voice Evaluator (checks student spoken answer or question)
  // =========================================================================
  app.post('/api/whiteboard/evaluate', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      subject?: string;
      lessonTitle?: string;
      partTitle?: string;
      question?: string;
      expectedAnswer?: string;
      studentAnswer?: string;
    };

    const studentAnswer = String(body.studentAnswer ?? '').trim().slice(0, 2000);
    if (!studentAnswer) {
      res.status(400).json({ error: 'لم يتم التقاط إجابة الطالب.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = requireAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `المادة: ${body.subject ?? ''}\nالدرس: ${body.lessonTitle ?? ''}\nالجزء الحالي: ${body.partTitle ?? ''}\nالسؤال المطروح على السبورة: ${body.question ?? ''}\nالإجابة النموذجية المرجعية: ${body.expectedAnswer ?? ''}\nرد الطالب (بالصوت أو الكتابة): ${studentAnswer}\n
قيّم رد الطالب وحدد:
- kind: إحدى القيم:
  * "correct" إذا كانت الإجابة صحيحة أو توصل المعنى الصحيح حتى لو بكلامه العادي.
  * "partial" إذا كانت الإجابة فيها جزء صح وتحتاج توضيح صغير.
  * "wrong" إذا كانت الإجابة خطأ أو بعيدة عن المطلوب.
  * "question" إذا كان الطالب لم يجب بل قال "مش فاهم" أو سأل سؤالًا توضيحيًا.
- verdict: عبارة قصيرة من كلمتين أو ثلاث (مثل: "إجابة ممتازة!"، "قريب جدًا!"، "خلينا نظبطها"، "سؤال حلو!").
- teacherReply: رد الأستاذ المنطوق بالصوت بالعامية المصرية المشجعة (2 إلى 4 جمل سلسة بدون أي رموز markdown). إذا كان الطالب مخطئًا أو غير فاهم اشرح له الفكرة بتشبيه أسهل ثم اطلب منه يحاول تاني أو يكمل للجزء التالي. إذا كان مصيبًا شجّعه وأكد السبب باختصار.
- boardNote: سطر مختصر جدًا وواضح يُكتب على السبورة كملخص للتصحيح أو المعلومة الصحيحة.`,
        system_instruction:
          'أنت أستاذ مصري صبور ومشجع تقيّم إجابات الطلاب الصوتية بالعامية المصرية الهادئة. قيّم الفهم وليس الحفظ الحرفي، واجعل teacherReply مهيأ تمامًا للنطق الطبيعي بالصوت بدون رموز markdown.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['correct', 'partial', 'wrong', 'question'] },
              verdict: { type: 'string' },
              teacherReply: { type: 'string' },
              boardNote: { type: 'string' },
            },
            required: ['kind', 'verdict', 'teacherReply', 'boardNote'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        kind?: 'correct' | 'partial' | 'wrong' | 'question';
        verdict?: string;
        teacherReply?: string;
        boardNote?: string;
      };

      res.json({
        kind: parsed.kind ?? 'partial',
        verdict: parsed.verdict?.trim() || 'ملاحظة الأستاذ',
        teacherReply: parsed.teacherReply?.trim() || 'شكرًا على محاولتك! راجع المعلومة المكتوبة على السبورة وجرّب مرة تانية.',
        boardNote: parsed.boardNote?.trim() || body.expectedAnswer || '',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // =========================================================================
  // 4b. Whiteboard Mid-Explanation Student Question (`POST /api/whiteboard/ask`)
  // =========================================================================
  app.post('/api/whiteboard/ask', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      subject?: string;
      track?: string;
      unit?: string;
      lessonTitle?: string;
      partTitle?: string;
      partBoardLines?: string[];
      studentQuestion?: string;
      recentQa?: Array<{ question: string; answer: string }>;
    };

    const studentQuestion = String(body.studentQuestion ?? '').trim().slice(0, 2000);
    if (!studentQuestion) {
      res.status(400).json({ error: 'اكتب أو سجّل سؤالك أولًا.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = requireAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const recentText = Array.isArray(body.recentQa) && body.recentQa.length > 0
      ? body.recentQa
          .slice(-4)
          .filter((item) => item && typeof item.question === 'string' && typeof item.answer === 'string')
          .map(
            (item) =>
              `سؤال الطالب السابق: ${item.question.slice(0, 800)}\nرد الأستاذ: ${item.answer.slice(0, 1000)}`
          )
          .join('\n\n')
      : '';

    const boardContext = Array.isArray(body.partBoardLines) && body.partBoardLines.length > 0
      ? body.partBoardLines
          .slice(0, 8)
          .map((line) => String(line ?? '').trim().slice(0, 400))
          .filter(Boolean)
          .join('\n- ')
      : '';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          body.track ? `المسار: ${body.track}` : '',
          body.subject ? `المادة: ${body.subject}` : '',
          body.unit ? `الوحدة: ${body.unit}` : '',
          body.lessonTitle ? `الدرس الحالي: ${body.lessonTitle}` : '',
          body.partTitle ? `الجزء المعروض الآن على السبورة: ${body.partTitle}` : '',
          boardContext ? `المكتوب حاليًا على السبورة:\n- ${boardContext}` : '',
          recentText ? `أسئلة سابقة في نفس الجزء:\n${recentText}` : '',
          `سؤال الطالب الذي قاطع به الشرح الآن: ${studentQuestion}`,
          'أجب عن سؤال الطالب بدقة ووضوح، وقدّم JSON يحتوي على:\n- answerScript: رد الأستاذ بالصوت بالعامية المصرية الدافئة والمبسطة (2 إلى 4 جمل مفهومة وسلسة للنطق بدون أي رموز markdown أو نجوم)، وفي آخره جملة صغيرة تدعوه لاستكمال الشرح لو الصورة وضحت.\n- boardNote: خلاصة قصيرة جدًا (سطر أو سطرين) تُكتب على السبورة كملحوظة لتوضيح سؤال الطالب.',
        ]
          .filter(Boolean)
          .join('\n\n'),
        system_instruction:
          'أنت أستاذ مصري صبور وودود تشرح على سبورة بيضاء لطالب في الصف الثاني بكالوريا. عندما يقاطعك الطالب ليسأل أي سؤال — سواء مرتبط مباشرة بالجزء الحالي أو بسؤال فرعي لفهم الفكرة — رحّب بسؤاله، وأجب بدقة وبمثال بسيط، واجعل answerScript جاهزًا تمامًا للنطق الطبيعي بالصوت دون أي رموز markdown.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answerScript: { type: 'string' },
              boardNote: { type: 'string' },
            },
            required: ['answerScript', 'boardNote'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as { answerScript?: string; boardNote?: string };

      res.json({
        answerScript:
          parsed.answerScript?.trim() ||
          'سؤال جميل جدًا! خلينا نراجع النقطة دي ببساطة مع الجزء اللي على السبورة، ولو لسه في حاجة مش واضحة اسألني تاني.',
        boardNote: parsed.boardNote?.trim() || '',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // =========================================================================
  // 5. Arabic Natural Voice TTS (`gemini-3.8-flash-lite-tts` on v1beta)
  // =========================================================================
  app.post('/api/whiteboard/tts', async (req: Request, res: Response) => {
    const rawText = String((req.body ?? {}).text ?? '').trim();
    if (!rawText) {
      res.status(400).json({ error: 'لا يوجد نص لتحويله إلى صوت.' });
      return;
    }

    const cleanText = rawText
      .replace(/[#*_`>~]/g, '')
      .replace(/\s+/g, ' ')
      .slice(0, 1200);

    let client: GoogleGenAI;
    try {
      client = requireAudioAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    try {
      const interaction = await client.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, patient, clear Egyptian Arabic school teacher explaining calmly on a whiteboard',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'ar-EG',
              voice: 'Charon',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(500).json({ error: 'تعذّر توليد صوت الأستاذ حاليًا.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // =========================================================================
  // 6. Arabic Student Voice Transcription (`gemini-3.5-transcribe` on v1beta)
  // =========================================================================
  app.post('/api/whiteboard/transcribe', async (req: Request, res: Response) => {
    const ALLOWED_AUDIO_MIMES = new Set([
      'audio/webm',
      'audio/mp4',
      'audio/ogg',
      'audio/wav',
      'audio/mpeg',
      'audio/x-m4a',
      'audio/mp3',
    ]);
    const body = (req.body ?? {}) as { audioBase64?: string; mimeType?: string };
    const base64Data = String(body.audioBase64 ?? '').trim();
    const mimeType = String(body.mimeType ?? 'audio/webm').split(';')[0].trim().toLowerCase();

    if (!base64Data) {
      res.status(400).json({ error: 'لا يوجد تسجيل صوتي لتفريغه.' });
      return;
    }
    if (!ALLOWED_AUDIO_MIMES.has(mimeType)) {
      res.status(400).json({ error: 'صيغة التسجيل الصوتي غير مدعومة.' });
      return;
    }
    if (base64Data.length > 6_000_000) {
      res.status(413).json({ error: 'التسجيل الصوتي أطول من المسموح به. سجّل مقطعًا أقصر.' });
      return;
    }

    let client: GoogleGenAI;
    try {
      client = requireAudioAi();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    try {
      const interaction = await client.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: base64Data,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'فرّغ الكلام العربي المصري أو الفصيح الموجود في التسجيل الصوتي بدقة وبدون أي إضافات أو شرح.',
          },
        ],
        store: false,
      });

      const text = interaction.output_text?.trim() || '';
      res.json({ text });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Return JSON 404 for unknown /api routes instead of SPA index.html
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'المسار المطلوب غير موجود على الخادم.' });
  });

  // Frontend serving
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Madar server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
