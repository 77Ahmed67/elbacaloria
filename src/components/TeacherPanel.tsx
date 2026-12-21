import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TeacherMode } from '../types/lesson';
import { TeacherMarkdown } from './TeacherMarkdown';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface TeacherPanelProps {
  contextKey: string;
  subjectName: string;
  trackName?: string;
  unitTitle?: string;
  lessonTitle: string;
  lessonSummary: string;
  autoStart?: boolean;
  onAutoStartConsumed?: () => void;
}

const MODE_OPTIONS: { id: TeacherMode; label: string }[] = [
  { id: 'explain', label: 'اشرحلي من الصفر' },
  { id: 'socratic', label: 'حوار وأسئلة فهم' },
  { id: 'exam', label: 'أسئلة امتحان' },
  { id: 'summary', label: 'تلخيص مركز' },
];

const QUICK_PROMPTS: { label: string; prompt: string; mode?: TeacherMode }[] = [
  {
    label: 'ابدأ شرح الدرس',
    prompt: 'يا أستاذ، ابدأ اشرحلي الدرس ده من البداية بأسلوب بسيط ومنظم مع مثال من الحياة.',
    mode: 'explain',
  },
  {
    label: 'مش فاهم، بسّطها بمثال',
    prompt: 'مش فاهم النقطة الأخيرة كويس، ممكن تعيد شرحها بطريقة أسهل وتشبيه من الواقع؟',
    mode: 'explain',
  },
  {
    label: 'اسألني سؤال فهم',
    prompt: 'اسألني سؤال واحد يقيس فهمي للدرس ده، واستنى إجابتي علشان تصححلي.',
    mode: 'socratic',
  },
  {
    label: 'سؤال امتحان بكالوريا',
    prompt: 'هاتلي سؤال امتحان بنظام البكالوريا الجديدة على الدرس ده وبلاش تقولي الإجابة إلا لما أحاول.',
    mode: 'exam',
  },
  {
    label: 'لخّصلي أهم النقاط',
    prompt: 'لخّصلي الدرس كله في نقاط مركزة وأهم القوانين أو التركات اللي بتيجي في الامتحان.',
    mode: 'summary',
  },
];

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/[#*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadHistory(key: string): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(`madar_chat_${key}`);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function TeacherPanel({
  contextKey,
  subjectName,
  trackName,
  unitTitle,
  lessonTitle,
  lessonSummary,
  autoStart = false,
  onAutoStartConsumed,
}: TeacherPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory(contextKey));
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<TeacherMode>('explain');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const autoStartRanRef = useRef<string | null>(null);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  // Sync messages and stop active streams/dictation when context changes
  useEffect(() => {
    stopSpeech();
    abortRef.current?.abort();
    abortRef.current = null;
    recognitionRef.current?.stop();
    setIsStreaming(false);
    setIsListening(false);
    setMessages(loadHistory(contextKey));
    setError('');
    setInput('');
  }, [contextKey]);

  // Persist history
  useEffect(() => {
    try {
      window.localStorage.setItem(`madar_chat_${contextKey}`, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore storage quota
    }
  }, [contextKey, messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopSpeech();
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setError('متصفحك لا يدعم قراءة النص بالصوت.');
      return;
    }

    if (speakingId === msg.id) {
      stopSpeech();
      return;
    }

    stopSpeech();
    const clean = stripMarkdownForSpeech(msg.text);
    if (!clean) return;

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'ar-EG';
    utterance.rate = 0.96;

    const voices = window.speechSynthesis.getVoices();
    const arabicVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const toggleListening = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('التحدث بالمايك غير مدعوم في هذا المتصفح، يمكنك الكتابة مباشرة للأستاذ.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      setError('');
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const sendMessage = async (textOverride?: string, modeOverride?: TeacherMode) => {
    const text = (textOverride ?? input).trim();
    if (!text || isStreaming) return;

    const activeMode = modeOverride ?? mode;
    if (modeOverride) setMode(modeOverride);

    setError('');
    setInput('');
    stopSpeech();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
    };

    const historyForRequest = [...messages, userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/teacher/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          subject: subjectName,
          track: trackName,
          unit: unitTitle,
          lessonTitle,
          lessonSummary,
          mode: activeMode,
          messages: historyForRequest,
        }),
      });

      if (!res.ok) {
        let serverErr = 'تعذّر الاتصال بالمعلم التفاعلي حاليًا.';
        try {
          const json = (await res.json()) as { error?: string };
          if (json.error) serverErr = json.error;
        } catch {
          // ignore parse error
        }
        setError(serverErr);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        setIsStreaming(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        setError('تعذّر قراءة رد المعلم.');
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        setIsStreaming(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let streamError = '';

      const processChunk = (chunk: string) => {
        const line = chunk.trim();
        if (!line.startsWith('data:')) return;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) return;
        try {
          const payload = JSON.parse(jsonStr) as {
            type: 'delta' | 'done' | 'error';
            text?: string;
            message?: string;
          };
          if (payload.type === 'delta' && payload.text) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + payload.text } : m))
            );
          } else if (payload.type === 'error' && payload.message) {
            streamError = payload.message;
          }
        } catch {
          // Skip malformed SSE line
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const chunk of parts) {
          processChunk(chunk);
        }
      }
      if (buffer.trim()) {
        processChunk(buffer);
      }

      if (streamError) {
        setError(streamError);
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantId && !m.text.trim()))
        );
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('انقطع الاتصال بالمعلم. تأكد من اتصالك وحاول مرة أخرى.');
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantId && !m.text.trim()))
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (autoStart && autoStartRanRef.current !== contextKey && messages.length === 0) {
      autoStartRanRef.current = contextKey;
      onAutoStartConsumed?.();
      void sendMessage(
        `يا أستاذ، اشرحلي درس "${lessonTitle}" من الأول كأنك بتشرحهولي في الحصة، وبعدها اسألني سؤال بسيط تتأكد بيه إني فهمت.`,
        'explain'
      );
    }
  }, [autoStart, contextKey, lessonTitle, messages.length]);

  const stopGenerating = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const resetChat = () => {
    stopSpeech();
    abortRef.current?.abort();
    setMessages([]);
    setError('');
    try {
      window.localStorage.removeItem(`madar_chat_${contextKey}`);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex h-full min-h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Classroom Tutor Header */}
      <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">أستاذ مَدار التفاعلي</h3>
            <p className="text-xs text-slate-500">
              {subjectName} · {lessonTitle}
            </p>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={resetChat}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              حصة جديدة
            </button>
          )}
        </div>

        {/* Teaching Mode Segmented Buttons */}
        <div className="mt-3 flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/60 p-1">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === opt.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-lg py-6 text-center">
            <h4 className="font-display text-lg font-bold text-slate-900">
              أهلًا بيك في حصة "{lessonTitle}"
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              اسألني أي سؤال في الدرس، أو اختار طريقة الشرح اللي تريحك عشان نبدأ سوا خطوة بخطوة وتقدر تقاطعني في أي وقت لو فيه نقطة مش واضحة.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => void sendMessage(q.prompt, q.mode)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800 whitespace-nowrap"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-stretch'}`}
            >
              <div
                className={`rounded-xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'max-w-[85%] bg-sky-600 text-sm leading-relaxed text-white'
                    : 'border border-slate-200 bg-slate-50/70 text-slate-900'
                }`}
              >
                {msg.role === 'user' ? (
                  <p>{msg.text}</p>
                ) : (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-sky-800">أستاذ مَدار</span>
                      {msg.text && (
                        <button
                          type="button"
                          onClick={() => toggleSpeak(msg)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 whitespace-nowrap"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5 text-sky-700" />
                              إيقاف الصوت
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              استمع للشرح
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {msg.text ? (
                      <TeacherMarkdown content={msg.text} />
                    ) : (
                      <p className="py-1 text-sm text-slate-500">الأستاذ بيكتب الشرح على السبورة...</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mx-5 mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* Quick follow-up bar during active lesson */}
      {messages.length > 0 && !isStreaming && (
        <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 px-5 py-2.5">
          {QUICK_PROMPTS.slice(1).map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => void sendMessage(q.prompt, q.mode)}
              className="cursor-pointer rounded-md bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-sky-50 hover:text-sky-800 whitespace-nowrap shrink-0"
            >
              {q.label}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-end gap-2 border-t border-slate-200 bg-white px-4 py-3"
      >
        <button
          type="button"
          onClick={toggleListening}
          aria-label={isListening ? 'إيقاف المايك' : 'التحدث بالصوت'}
          className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
            isListening
              ? 'border-red-300 bg-red-50 text-red-700'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void sendMessage();
            }
          }}
          placeholder="اسأل الأستاذ أي سؤال، أو اكتب إجابتك هنا..."
          className="max-h-28 min-h-[40px] flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={stopGenerating}
            aria-label="إيقاف الشرح"
            className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            إيقاف
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" />
            إرسال
          </button>
        )}
      </form>
    </div>
  );
}
