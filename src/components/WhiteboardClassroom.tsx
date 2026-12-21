import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { postJsonWithRetry } from '../utils/api';

interface WhiteboardPart {
  title: string;
  boardLines: string[];
  formula: string;
  explainScript: string;
  exampleBoard: string;
  exampleScript: string;
  checkQuestion: string;
  expectedAnswer: string;
}

interface EvaluationResult {
  kind: 'correct' | 'partial' | 'wrong' | 'question';
  verdict: string;
  teacherReply: string;
  boardNote: string;
}

interface MidLessonQa {
  id: string;
  question: string;
  answerScript: string;
  boardNote: string;
}

type Stage = 'idle' | 'loading' | 'explain' | 'example' | 'question' | 'evaluating' | 'feedback' | 'complete';

interface WhiteboardClassroomProps {
  lessonKey: string;
  subjectName: string;
  trackName?: string;
  unitTitle?: string;
  lessonTitle: string;
  lessonSummary: string;
  autoStart?: boolean;
  onAutoStartConsumed?: () => void;
  onLessonComplete?: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(blob);
  });
}

export function WhiteboardClassroom({
  lessonKey,
  subjectName,
  trackName,
  unitTitle,
  lessonTitle,
  lessonSummary,
  autoStart = false,
  onAutoStartConsumed,
  onLessonComplete,
}: WhiteboardClassroomProps) {
  const [stage, setStage] = useState<Stage>('idle');
  const [parts, setParts] = useState<WhiteboardPart[]>([]);
  const [closingScript, setClosingScript] = useState('');
  const [partIndex, setPartIndex] = useState(0);

  // Progressive whiteboard line reveal
  const [visibleLinesCount, setVisibleLinesCount] = useState(0);
  const [showExample, setShowExample] = useState(false);
  const [showQuestion, setShowQuestion] = useState(false);

  // Voice & Audio state
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentCaption, setCurrentCaption] = useState('');

  // Recording / Answer state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [studentAnswerText, setStudentAnswerText] = useState('');
  const [typedAnswer, setTypedAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [midQaList, setMidQaList] = useState<MidLessonQa[]>([]);
  const [midQuestionInput, setMidQuestionInput] = useState('');
  const [isAnsweringQa, setIsAnsweringQa] = useState(false);
  const [recordingPurpose, setRecordingPurpose] = useState<'answer' | 'question'>('answer');
  const [error, setError] = useState('');

  // Refs for cleanup and audio sequencing
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechAbortRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lineTimerRef = useRef<number | null>(null);
  const autoStartRanRef = useRef<string | null>(null);
  const stageTokenRef = useRef(0);
  const recordingPurposeRef = useRef<'answer' | 'question'>('answer');

  const currentPart = parts[partIndex] ?? null;

  const stopAllAudio = useCallback(() => {
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsLoadingAudio(false);
  }, []);

  const stopRecordingTracks = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }, []);

  const clearLineTimer = useCallback(() => {
    if (lineTimerRef.current !== null) {
      window.clearInterval(lineTimerRef.current);
      lineTimerRef.current = null;
    }
  }, []);

  // Reset classroom when switching lessons
  useEffect(() => {
    stageTokenRef.current += 1;
    stopAllAudio();
    stopRecordingTracks();
    clearLineTimer();
    setStage('idle');
    setParts([]);
    setClosingScript('');
    setPartIndex(0);
    setVisibleLinesCount(0);
    setShowExample(false);
    setShowQuestion(false);
    setCurrentCaption('');
    setStudentAnswerText('');
    setTypedAnswer('');
    setEvaluation(null);
    setMidQaList([]);
    setMidQuestionInput('');
    setIsAnsweringQa(false);
    setError('');
  }, [lessonKey, stopAllAudio, stopRecordingTracks, clearLineTimer]);

  useEffect(() => {
    return () => {
      stageTokenRef.current += 1;
      stopAllAudio();
      stopRecordingTracks();
      clearLineTimer();
    };
  }, [stopAllAudio, stopRecordingTracks, clearLineTimer]);

  // Fallback browser TTS only if server TTS fails
  const speakWithBrowserFallback = useCallback((text: string): Promise<void> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ar-EG';
      utter.rate = 0.96;
      const voices = window.speechSynthesis.getVoices();
      const ar =
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (ar) utter.voice = ar;
      setIsSpeaking(true);
      utter.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utter.onerror = () => {
        setIsSpeaking(false);
        resolve();
      };
      window.speechSynthesis.speak(utter);
    });
  }, []);

  // Natural Egyptian Arabic voice via Gemini 3.8 Flash Lite TTS
  const speakText = useCallback(
    async (text: string, token: number): Promise<void> => {
      setCurrentCaption(text);
      stopAllAudio();
      if (!voiceEnabled || !text.trim()) {
        return;
      }

      const controller = new AbortController();
      speechAbortRef.current = controller;
      setIsLoadingAudio(true);

      try {
        const result = await postJsonWithRetry<{ audioBase64?: string; mimeType?: string }>(
          '/api/whiteboard/tts',
          { text },
          { retries: 1, timeoutMs: 25000, signal: controller.signal }
        );

        if (token !== stageTokenRef.current) return;

        if (!result.ok || !result.data?.audioBase64) {
          setIsLoadingAudio(false);
          await speakWithBrowserFallback(text);
          return;
        }

        const audioUrl = `data:${result.data.mimeType || 'audio/wav'};base64,${result.data.audioBase64}`;
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        setIsLoadingAudio(false);
        setIsSpeaking(true);

        await new Promise<void>((resolve) => {
          audio.onended = () => {
            if (token === stageTokenRef.current) {
              setIsSpeaking(false);
            }
            resolve();
          };
          audio.onerror = () => {
            if (token === stageTokenRef.current) {
              setIsSpeaking(false);
            }
            resolve();
          };
          audio.play().catch(() => {
            if (token === stageTokenRef.current) {
              setIsSpeaking(false);
            }
            resolve();
          });
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && token === stageTokenRef.current) {
          setIsLoadingAudio(false);
          await speakWithBrowserFallback(text);
        }
      }
    },
    [voiceEnabled, stopAllAudio, speakWithBrowserFallback]
  );

  // Run a full stage smoothly inside a part
  const enterExplainStage = useCallback(
    async (part: WhiteboardPart, idx: number) => {
      const token = ++stageTokenRef.current;
      clearLineTimer();
      stopAllAudio();
      setPartIndex(idx);
      setStage('explain');
      setVisibleLinesCount(0);
      setShowExample(false);
      setShowQuestion(false);
      setEvaluation(null);
      setStudentAnswerText('');
      setTypedAnswer('');
      setMidQaList([]);
      setMidQuestionInput('');
      setIsAnsweringQa(false);
      setIsTranscribing(false);
      setError('');

      // Write lines sequentially on the empty whiteboard
      let shown = 0;
      const total = part.boardLines.length;
      if (total > 0) {
        setVisibleLinesCount(1);
        shown = 1;
        if (total > 1) {
          lineTimerRef.current = window.setInterval(() => {
            shown += 1;
            setVisibleLinesCount(shown);
            if (shown >= total) clearLineTimer();
          }, 1100);
        }
      }

      await speakText(part.explainScript, token);
      if (token !== stageTokenRef.current) return;
      clearLineTimer();
      setVisibleLinesCount(total);
    },
    [clearLineTimer, stopAllAudio, speakText]
  );

  const enterExampleStage = useCallback(
    async (part: WhiteboardPart) => {
      const token = ++stageTokenRef.current;
      clearLineTimer();
      stopAllAudio();
      setIsAnsweringQa(false);
      setVisibleLinesCount(part.boardLines.length);
      setShowExample(true);
      setStage('example');
      await speakText(part.exampleScript, token);
    },
    [clearLineTimer, stopAllAudio, speakText]
  );

  const enterQuestionStage = useCallback(
    async (part: WhiteboardPart) => {
      const token = ++stageTokenRef.current;
      clearLineTimer();
      stopAllAudio();
      setIsAnsweringQa(false);
      setVisibleLinesCount(part.boardLines.length);
      setShowExample(true);
      setShowQuestion(true);
      setEvaluation(null);
      setStudentAnswerText('');
      setStage('question');
      await speakText(`دلوقتي دورك تجاوبني بصوتك على السؤال اللي على السبورة: ${part.checkQuestion}`, token);
    },
    [clearLineTimer, stopAllAudio, speakText]
  );

  // Start lesson on empty whiteboard
  const startLesson = useCallback(async () => {
    const planToken = ++stageTokenRef.current;
    clearLineTimer();
    stopAllAudio();
    stopRecordingTracks();
    setStage('loading');
    setError('');
    setParts([]);
    setIsAnsweringQa(false);
    setIsTranscribing(false);
    setCurrentCaption('الأستاذ بيجهّز خطة الدرس والسبورة...');

    const result = await postJsonWithRetry<{
      parts?: WhiteboardPart[];
      closingScript?: string;
    }>(
      '/api/whiteboard/plan',
      {
        subject: subjectName,
        track: trackName,
        unit: unitTitle,
        lessonTitle,
        lessonSummary,
      },
      { retries: 2, timeoutMs: 45000 }
    );

    if (planToken !== stageTokenRef.current) return;

    if (!result.ok || !result.data?.parts || result.data.parts.length === 0) {
      setError(result.error || 'تعذّر تحضير الدرس على السبورة الآن.');
      setStage('idle');
      setCurrentCaption('');
      return;
    }

    setParts(result.data.parts);
    setClosingScript(result.data.closingScript || 'أحسنت جدًا! خلصنا الدرس كله.');
    await enterExplainStage(result.data.parts[0], 0);
  }, [
    subjectName,
    trackName,
    unitTitle,
    lessonTitle,
    lessonSummary,
    clearLineTimer,
    stopAllAudio,
    stopRecordingTracks,
    enterExplainStage,
  ]);

  useEffect(() => {
    if (autoStart && autoStartRanRef.current !== lessonKey && stage === 'idle') {
      autoStartRanRef.current = lessonKey;
      onAutoStartConsumed?.();
      void startLesson();
    }
  }, [autoStart, lessonKey, stage, startLesson, onAutoStartConsumed]);

  // Evaluate student's spoken or typed answer
  const evaluateAnswer = useCallback(
    async (answer: string) => {
      if (!currentPart || !answer.trim()) return;
      const token = ++stageTokenRef.current;
      stopAllAudio();
      setStudentAnswerText(answer.trim());
      setTypedAnswer('');
      setStage('evaluating');
      setError('');

      const result = await postJsonWithRetry<EvaluationResult>(
        '/api/whiteboard/evaluate',
        {
          subject: subjectName,
          lessonTitle,
          partTitle: currentPart.title,
          question: currentPart.checkQuestion,
          expectedAnswer: currentPart.expectedAnswer,
          studentAnswer: answer.trim(),
        },
        { retries: 1, timeoutMs: 30000 }
      );
      if (token !== stageTokenRef.current) return;

      if (!result.ok || !result.data) {
        setError(result.error || 'تعذّر تقييم إجابتك حاليًا.');
        setStage('question');
        return;
      }

      const evalResult: EvaluationResult = {
        kind: result.data.kind || 'partial',
        verdict: result.data.verdict || 'ملاحظة الأستاذ',
        teacherReply: result.data.teacherReply || '',
        boardNote: result.data.boardNote || '',
      };
      setEvaluation(evalResult);
      setStage('feedback');
      await speakText(evalResult.teacherReply, token);
    },
    [currentPart, subjectName, lessonTitle, stopAllAudio, speakText]
  );

  const askMidLessonQuestion = useCallback(
    async (question: string) => {
      const cleanQ = question.trim();
      if (!cleanQ) return;
      const token = ++stageTokenRef.current;
      stopAllAudio();
      clearLineTimer();
      if (currentPart) {
        setVisibleLinesCount(currentPart.boardLines.length);
      }
      setMidQuestionInput('');
      setIsAnsweringQa(true);
      setError('');

      const result = await postJsonWithRetry<{ answerScript?: string; boardNote?: string }>(
        '/api/whiteboard/ask',
        {
          subject: subjectName,
          track: trackName,
          unit: unitTitle,
          lessonTitle,
          partTitle: currentPart?.title,
          partBoardLines: currentPart?.boardLines ?? [],
          studentQuestion: cleanQ,
          recentQa: midQaList.map((item) => ({
            question: item.question,
            answer: item.answerScript,
          })),
        },
        { retries: 1, timeoutMs: 30000 }
      );

      if (token !== stageTokenRef.current) return;

      setIsAnsweringQa(false);
      if (!result.ok || !result.data?.answerScript) {
        setError(result.error || 'تعذّر الرد على سؤالك حاليًا. حاول مرة أخرى.');
        return;
      }

      const newQa: MidLessonQa = {
        id: `qa-${Date.now()}`,
        question: cleanQ,
        answerScript: result.data.answerScript,
        boardNote: result.data.boardNote || '',
      };
      setMidQaList((prev) => [...prev, newQa]);
      await speakText(newQa.answerScript, token);
    },
    [
      currentPart,
      subjectName,
      trackName,
      unitTitle,
      lessonTitle,
      midQaList,
      stopAllAudio,
      clearLineTimer,
      speakText,
    ]
  );

  // Record student voice with MediaRecorder -> Gemini 3.5 Transcribe
  const startRecording = async (purpose: 'answer' | 'question' = 'answer') => {
    recordingPurposeRef.current = purpose;
    setRecordingPurpose(purpose);
    const recToken = stageTokenRef.current;
    setError('');
    stopAllAudio();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('التسجيل الصوتي غير مدعوم في هذا المتصفح. يمكنك كتابة سؤالك أو إجابتك في الخانة بالأسفل.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (recToken !== stageTokenRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const recordedPurpose = recordingPurposeRef.current;
        stopRecordingTracks();
        if (recToken !== stageTokenRef.current) return;
        if (blob.size < 400) {
          setError('التسجيل قصير جدًا، اضغط على المايك وتكلم بوضوح.');
          return;
        }

        setIsTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const result = await postJsonWithRetry<{ text?: string }>(
            '/api/whiteboard/transcribe',
            { audioBase64, mimeType },
            { retries: 1, timeoutMs: 30000 }
          );
          if (recToken !== stageTokenRef.current) return;
          if (!result.ok) {
            setError(result.error || 'تعذّر تفريغ الصوت. جرّب مرة أخرى أو اكتب كلامك.');
            setIsTranscribing(false);
            return;
          }
          const spoken = (result.data?.text ?? '').trim();
          setIsTranscribing(false);
          if (!spoken) {
            setError('لم أسمع كلامًا واضحًا، حاول مرة أخرى بصوت أوضح.');
            return;
          }
          if (recordedPurpose === 'question') {
            await askMidLessonQuestion(spoken);
          } else {
            await evaluateAnswer(spoken);
          }
        } catch {
          if (recToken !== stageTokenRef.current) return;
          setIsTranscribing(false);
          setError('حدث خطأ أثناء معالجة الصوت.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      stopRecordingTracks();
      setError('يرجى السماح للموقع باستخدام الميكروفون حتى تستطيع التحدث، أو اكتب في الخانة بالأسفل.');
    }
  };

  const stopRecordingAndSubmit = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleNextPartOrFinish = async () => {
    if (partIndex < parts.length - 1) {
      await enterExplainStage(parts[partIndex + 1], partIndex + 1);
    } else {
      const token = ++stageTokenRef.current;
      stopAllAudio();
      setStage('complete');
      onLessonComplete?.();
      await speakText(closingScript, token);
    }
  };

  const replayCurrentVoice = () => {
    if (!currentPart && stage !== 'complete') return;
    const token = ++stageTokenRef.current;
    if (stage === 'explain' && currentPart) void speakText(currentPart.explainScript, token);
    else if (stage === 'example' && currentPart) void speakText(currentPart.exampleScript, token);
    else if (stage === 'question' && currentPart)
      void speakText(`السؤال هو: ${currentPart.checkQuestion}`, token);
    else if (stage === 'feedback' && evaluation) void speakText(evaluation.teacherReply, token);
    else if (stage === 'complete') void speakText(closingScript, token);
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      {/* Whiteboard Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="font-display text-sm font-bold text-slate-900">
            سبورة أستاذ مَدار
          </span>
          {parts.length > 0 && stage !== 'complete' && (
            <span className="text-xs text-slate-500 tabular-nums">
              الجزء {partIndex + 1} من {parts.length}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Part progress steps */}
          {parts.length > 0 && (
            <div className="ml-2 hidden items-center gap-1.5 sm:flex" aria-label="تقدم الدرس">
              {parts.map((p, idx) => (
                <button
                  key={`${idx}-${p.title}`}
                  type="button"
                  title={p.title}
                  onClick={() => void enterExplainStage(p, idx)}
                  className={`h-2.5 cursor-pointer rounded-full transition-all ${
                    stage === 'complete' || idx < partIndex
                      ? 'w-5 bg-emerald-500'
                      : idx === partIndex
                      ? 'w-7 bg-sky-600'
                      : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopAllAudio();
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              voiceEnabled
                ? 'border-sky-200 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {voiceEnabled ? 'صوت الأستاذ مفعّل' : 'الصوت مكتوم'}
          </button>

          {stage !== 'idle' && stage !== 'loading' && (
            <button
              type="button"
              onClick={() => {
                stageTokenRef.current += 1;
                stopAllAudio();
                stopRecordingTracks();
                clearLineTimer();
                void startLesson();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              إعادة من الصفر
            </button>
          )}
        </div>
      </div>

      {/* MAIN EMPTY WHITEBOARD CANVAS */}
      <div className="whiteboard-surface relative flex min-h-[430px] flex-col justify-between p-6 sm:p-10">
        {/* STATE 1: EMPTY BOARD (BEFORE STARTING) */}
        {stage === 'idle' && (
          <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
            <p className="text-xs font-semibold text-sky-700">{subjectName}</p>
            <h2 className="mt-2 max-w-xl font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {lessonTitle}
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600">
              السبورة جاهزة وفاضية. لما تضغط ابدأ، هيبدأ الأستاذ يكتبلك كل جزء خطوة بخطوة ويشرحلك بالصوت، يديك مثال، وبعدها يسألك وتجاوب بصوتك لحد ما نخلص الدرس كله.
            </p>
            <button
              type="button"
              onClick={() => void startLesson()}
              className="mt-7 cursor-pointer rounded-xl bg-sky-600 px-7 py-3.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-sky-700 whitespace-nowrap"
            >
              ابدأ الشرح على السبورة بالصوت
            </button>
          </div>
        )}

        {/* STATE 2: PREPARING BOARD */}
        {stage === 'loading' && (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
            <p className="mt-4 font-display text-lg font-bold text-slate-800">
              الأستاذ بيحضّر السبورة وأجزاء الدرس...
            </p>
            <p className="mt-1 text-xs text-slate-500">ثوانٍ وتبدأ الحصة بالصوت</p>
          </div>
        )}

        {/* STATE 3: ACTIVE WHITEBOARD CONTENT */}
        {currentPart && stage !== 'idle' && stage !== 'loading' && stage !== 'complete' && (
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
            {/* Part Title */}
            <div className="animate-board-write border-b border-slate-200 pb-3">
              <div className="text-xs font-semibold text-sky-700 tabular-nums">
                الجزء {partIndex + 1} من {parts.length}
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {currentPart.title}
              </h2>
            </div>

            {/* Lines written progressively onto the whiteboard */}
            <ul className="space-y-3 text-base leading-8 text-slate-800 sm:text-lg">
              {currentPart.boardLines.slice(0, visibleLinesCount).map((line, i) => (
                <li key={`${partIndex}-l-${i}`} className="animate-board-write flex items-start gap-3 font-medium">
                  <span className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-sky-600" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {/* Key formula / rule written neatly on the board */}
            {currentPart.formula && visibleLinesCount >= currentPart.boardLines.length && (
              <div className="animate-board-write self-start rounded-xl border border-sky-200 bg-sky-50/80 px-5 py-3">
                <span className="block text-[11px] font-semibold text-sky-700">القاعدة / القانون</span>
                <span className="formula-ltr mt-0.5 block text-lg font-bold text-slate-900">
                  {currentPart.formula}
                </span>
              </div>
            )}

            {/* Example written on board */}
            {showExample && currentPart.exampleBoard && (
              <div className="animate-board-write rounded-xl border border-amber-200 bg-amber-50/70 p-5">
                <div className="mb-1.5 text-xs font-bold text-amber-800">مثال تطبيقي</div>
                <p className="whitespace-pre-line text-sm font-medium leading-7 text-slate-900 sm:text-base">
                  {currentPart.exampleBoard}
                </p>
              </div>
            )}

            {/* Question written on board */}
            {showQuestion && (
              <div className="animate-board-write rounded-xl border border-slate-300 bg-white/95 p-5 shadow-xs">
                <div className="mb-1.5 text-xs font-bold text-sky-800">سؤال لك (جاوب بصوتك)</div>
                <p className="font-display text-lg font-bold leading-relaxed text-slate-900">
                  {currentPart.checkQuestion}
                </p>

                {studentAnswerText && (
                  <div className="mt-3 rounded-lg bg-slate-100 px-3.5 py-2 text-xs text-slate-700">
                    <strong className="text-slate-900">إجابتك: </strong>
                    {studentAnswerText}
                  </div>
                )}

                {stage === 'evaluating' && (
                  <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-sky-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    الأستاذ بيراجع إجابتك...
                  </div>
                )}

                {evaluation && (
                  <div
                    className={`animate-board-write mt-3 rounded-lg border px-4 py-3 text-sm ${
                      evaluation.kind === 'correct'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : evaluation.kind === 'partial'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-sky-200 bg-sky-50 text-sky-900'
                    }`}
                  >
                    <div className="font-bold">{evaluation.verdict}</div>
                    <p className="mt-1 leading-7">{evaluation.teacherReply}</p>
                    {evaluation.boardNote && (
                      <div className="mt-2 border-t border-black/10 pt-2 text-xs font-semibold">
                        ملحوظة السبورة: {evaluation.boardNote}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Mid-Explanation Student Questions & Teacher Answers on the Whiteboard */}
            {(midQaList.length > 0 || isAnsweringQa) && (
              <div className="animate-board-write space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-5">
                <div className="text-xs font-bold text-indigo-800">أسئلتك أثناء الشرح ورد الأستاذ</div>
                {midQaList.map((qa) => (
                  <div key={qa.id} className="space-y-1.5 rounded-lg bg-white p-3.5 text-sm ring-1 ring-indigo-100">
                    <div className="text-xs font-bold text-slate-700">سؤالك: {qa.question}</div>
                    <p className="leading-7 text-slate-900">{qa.answerScript}</p>
                    {qa.boardNote && (
                      <div className="border-t border-slate-100 pt-1.5 text-xs font-semibold text-indigo-800">
                        خلاصة للسبورة: {qa.boardNote}
                      </div>
                    )}
                  </div>
                ))}
                {isAnsweringQa && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    الأستاذ بيجاوب على سؤالك...
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STATE 4: LESSON COMPLETE BOARD */}
        {stage === 'complete' && (
          <div className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center py-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              تم إتمام الدرس بنجاح!
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {closingScript}
            </p>
            <div className="mt-6 w-full rounded-xl border border-slate-200 bg-white/90 p-5 text-right">
              <div className="mb-2 text-xs font-bold text-slate-500">الأجزاء التي أنهيناها معًا</div>
              <ul className="space-y-2 text-sm font-medium text-slate-800">
                {parts.map((p, idx) => (
                  <li key={`${idx}-${p.title}`} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      {idx + 1}. {p.title}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Live caption bar inside whiteboard footer */}
        {currentCaption && stage !== 'idle' && stage !== 'loading' && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 text-xs text-slate-600">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {isLoadingAudio && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-600" />}
              {isSpeaking && <Volume2 className="h-3.5 w-3.5 shrink-0 text-sky-600" />}
              <span className="truncate font-medium text-slate-700">{currentCaption}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSpeaking ? (
                <button
                  type="button"
                  onClick={stopAllAudio}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Square className="h-3 w-3 fill-current" />
                  إيقاف الصوت
                </button>
              ) : (
                <button
                  type="button"
                  onClick={replayCurrentVoice}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Volume2 className="h-3 w-3" />
                  أعد سماع الأستاذ
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Error Bar */}
      {error && (
        <div className="border-t border-red-200 bg-red-50 px-5 py-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* BOTTOM CHALK TRAY / INTERACTION CONTROLS */}
      {stage !== 'idle' && stage !== 'loading' && (
        <div className="space-y-4 border-t border-slate-200 bg-slate-50 px-5 py-4">
          {currentPart && stage === 'explain' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-600">
                لو وقفت معاك أي نقطة، اسأل الأستاذ بالصوت أو الكتابة تحت — ولما تفهم انتقل للمثال.
              </span>
              <button
                type="button"
                onClick={() => void enterExampleStage(currentPart)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
              >
                فهمت، اعطني مثالًا
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          )}

          {currentPart && stage === 'example' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-600">
                جاهز تختبر فهمك بصوتك على سؤال سريع؟
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void enterExplainStage(currentPart, partIndex)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  عيد شرح الجزء
                </button>
                <button
                  type="button"
                  onClick={() => void enterQuestionStage(currentPart)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
                >
                  اسألني وأجاوب بصوتي
                  <ArrowLeft className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {currentPart && (stage === 'question' || stage === 'feedback' || stage === 'evaluating') && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Primary Voice Answer Control */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {isRecording && recordingPurpose === 'answer' ? (
                    <button
                      type="button"
                      onClick={stopRecordingAndSubmit}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-red-700 whitespace-nowrap"
                    >
                      <Square className="h-4 w-4 fill-current" />
                      اضغط لإرسال إجابتك الصوتية
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isRecording || isTranscribing || stage === 'evaluating'}
                      onClick={() => void startRecording('answer')}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-sky-700 disabled:bg-slate-400 whitespace-nowrap"
                    >
                      {isTranscribing && recordingPurpose === 'answer' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                      {isTranscribing && recordingPurpose === 'answer'
                        ? 'جاري سماع إجابتك...'
                        : stage === 'feedback'
                        ? 'جاوب بصوتك مرة تانية'
                        : 'اضغط وجاوب بصوتك'}
                    </button>
                  )}

                  {stage === 'question' && (
                    <button
                      type="button"
                      disabled={isRecording || isTranscribing}
                      onClick={() => void evaluateAnswer('مش فاهم السؤال ده، ممكن توضحهولي بمثال أسهل؟')}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                    >
                      مش فاهم، وضّحلي
                    </button>
                  )}
                </div>

                {/* Move forward button */}
                {stage === 'feedback' && (
                  <button
                    type="button"
                    onClick={() => void handleNextPartOrFinish()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    {partIndex < parts.length - 1 ? 'الجزء التالي على السبورة' : 'إنهاء الدرس'}
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Optional text fallback for answering the check question */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void evaluateAnswer(typedAnswer);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  disabled={isRecording || isTranscribing || stage === 'evaluating'}
                  placeholder="أو اكتب إجابتك على السؤال هنا..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={!typedAnswer.trim() || isRecording || isTranscribing || stage === 'evaluating'}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  إرسال الإجابة
                </button>
              </form>
            </div>
          )}

          {/* ALWAYS-AVAILABLE: INTERRUPT & ASK ANY QUESTION DURING THE EXPLANATION */}
          <div className={stage === 'complete' ? '' : 'border-t border-slate-200/80 pt-3'}>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>عندك سؤال أثناء الشرح؟ اسأل الأستاذ في أي لحظة</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askMidLessonQuestion(midQuestionInput);
              }}
              className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
            >
              {isRecording && recordingPurpose === 'question' ? (
                <button
                  type="button"
                  onClick={stopRecordingAndSubmit}
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-bold text-white hover:bg-red-700 whitespace-nowrap"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  إرسال سؤالك
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isRecording || isTranscribing || isAnsweringQa}
                  onClick={() => void startRecording('question')}
                  aria-label="اسأل الأستاذ بصوتك"
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50 whitespace-nowrap"
                >
                  {isTranscribing && recordingPurpose === 'question' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                  {isTranscribing && recordingPurpose === 'question' ? 'جاري السماع...' : 'اسأل بصوتك'}
                </button>
              )}

              <input
                type="text"
                value={midQuestionInput}
                onChange={(e) => setMidQuestionInput(e.target.value)}
                disabled={isRecording || isTranscribing || isAnsweringQa}
                placeholder="مثال: ليه هنا اخترنا الواو مش الألف؟ أو مش فاهم النقطة دي..."
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
              />

              <button
                type="submit"
                disabled={!midQuestionInput.trim() || isRecording || isTranscribing || isAnsweringQa}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:bg-slate-300 whitespace-nowrap"
              >
                {isAnsweringQa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                اسأل
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
