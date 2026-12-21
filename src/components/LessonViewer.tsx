import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { Lesson, QuizQuestion } from '../types/lesson';
import { SUBJECT_MAP, TRACK_MAP } from '../data/lessons';
import { SimulationHost } from './simulations/SimulationHost';
import { TeacherPanel } from './TeacherPanel';
import { WhiteboardClassroom } from './WhiteboardClassroom';
import { postJsonWithRetry } from '../utils/api';

type LessonTab = 'whiteboard' | 'teacher' | 'explain' | 'lab' | 'example' | 'cards' | 'quiz' | 'notes';

interface LessonViewerProps {
  lesson: Lesson;
  isCompleted: boolean;
  isBookmarked: boolean;
  note: string;
  autoStartTeacher?: boolean;
  onAutoStartConsumed?: () => void;
  onBack: () => void;
  onToggleComplete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onSaveNote: (id: string, text: string) => void;
  onDeleteCustom?: (id: string) => void;
  prevLesson?: Lesson;
  nextLesson?: Lesson;
  onSelectLesson: (id: string) => void;
}

export function LessonViewer({
  lesson,
  isCompleted,
  isBookmarked,
  note,
  autoStartTeacher = false,
  onAutoStartConsumed,
  onBack,
  onToggleComplete,
  onToggleBookmark,
  onSaveNote,
  onDeleteCustom,
  prevLesson,
  nextLesson,
  onSelectLesson,
}: LessonViewerProps) {
  const [activeTab, setActiveTab] = useState<LessonTab>('whiteboard');
  const [presentationMode, setPresentationMode] = useState(false);

  // Worked example progressive reveal state
  const [revealedSteps, setRevealedSteps] = useState(1);

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state (supports both built-in and AI-generated Baccalaureate quizzes)
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(lesson.quiz);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState('');

  // Local note draft
  const [noteDraft, setNoteDraft] = useState(note);
  const [noteSavedFlag, setNoteSavedFlag] = useState(false);

  useEffect(() => {
    setActiveTab('whiteboard');
    setRevealedSteps(1);
    setCardIndex(0);
    setFlipped(false);
    setQuizQuestions(lesson.quiz);
    setAnswers({});
    setQuizError('');
    setNoteSavedFlag(false);
  }, [lesson.id]);

  useEffect(() => {
    setNoteDraft(note);
  }, [lesson.id, note]);

  const subject = SUBJECT_MAP[lesson.subject] ?? SUBJECT_MAP.biology;
  const track = lesson.track ? TRACK_MAP[lesson.track] : undefined;

  const tabs: { id: LessonTab; label: string }[] = [
    { id: 'whiteboard', label: 'السبورة بالصوت' },
    { id: 'teacher', label: 'محادثة حرة' },
    { id: 'explain', label: 'ملخص الدرس' },
    ...(lesson.simulation ? [{ id: 'lab' as const, label: 'المختبر التفاعلي' }] : []),
    ...(lesson.example.steps.length > 0 && lesson.example.given.length > 0
      ? [{ id: 'example' as const, label: 'مثال محلول' }]
      : []),
    ...(lesson.flashcards.length > 0 ? [{ id: 'cards' as const, label: 'بطاقات المراجعة' }] : []),
    { id: 'quiz', label: 'اختبار البكالوريا' },
    { id: 'notes', label: 'ملاحظاتي' },
  ];

  const correctCount = quizQuestions.reduce(
    (sum, q, idx) => (answers[idx] === q.correctIndex ? sum + 1 : sum),
    0
  );
  const allAnswered = quizQuestions.length > 0 && Object.keys(answers).length === quizQuestions.length;

  const handleGenerateQuiz = async () => {
    setGeneratingQuiz(true);
    setQuizError('');
    const result = await postJsonWithRetry<{ questions?: QuizQuestion[] }>(
      '/api/teacher/quiz',
      {
        subject: subject.name,
        unit: lesson.unit,
        lessonTitle: lesson.title,
        lessonSummary: lesson.summary,
        count: 4,
      },
      { retries: 1, timeoutMs: 35000 }
    );
    setGeneratingQuiz(false);
    if (!result.ok) {
      setQuizError(result.error || 'تعذّر توليد الاختبار حاليًا.');
      return;
    }
    if (!result.data?.questions || result.data.questions.length === 0) {
      setQuizError('لم يرجع الاختبار بأسئلة صالحة. جرّب مرة أخرى.');
      return;
    }
    setQuizQuestions(result.data.questions);
    setAnswers({});
  };

  const handleSaveNote = () => {
    onSaveNote(lesson.id, noteDraft);
    setNoteSavedFlag(true);
    window.setTimeout(() => setNoteSavedFlag(false), 1800);
  };

  return (
    <article className={`mx-auto px-4 py-8 sm:px-6 lg:px-8 ${presentationMode ? 'max-w-7xl' : 'max-w-6xl'}`}>
      {/* Top breadcrumb & controls */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap"
        >
          <ArrowRight className="h-4 w-4" />
          العودة إلى المنهج
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleComplete(lesson.id)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              isCompleted
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isCompleted ? 'مكتمل' : 'تحديد كمكتمل'}
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(lesson.id)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              isBookmarked
                ? 'border-sky-200 bg-sky-50 text-sky-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
            {isBookmarked ? 'محفوظ' : 'حفظ'}
          </button>

          <button
            type="button"
            onClick={() => setPresentationMode((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            {presentationMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {presentationMode ? 'عرض عادي' : 'تكبير'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            طباعة
          </button>

          {lesson.isCustom && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(lesson.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              حذف
            </button>
          )}
        </div>
      </div>

      {/* Header */}
      <header className="mb-6 border-b border-slate-200 pb-5">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className={`font-semibold ${subject.accentText}`}>{subject.name}</span>
          {track && (
            <>
              <span aria-hidden="true">·</span>
              <span>{track.name}</span>
            </>
          )}
          {lesson.unit && (
            <>
              <span aria-hidden="true">·</span>
              <span>{lesson.unit}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{lesson.durationMinutes} دقيقة</span>
        </div>
        <h1 className="font-display text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
          {lesson.title}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          {lesson.subtitle}
        </p>
      </header>

      {/* Tabs */}
      <div className="no-print mb-6 flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 0: EMPTY VOICE WHITEBOARD CLASSROOM */}
      {activeTab === 'whiteboard' && (
        <section>
          <WhiteboardClassroom
            lessonKey={`lesson-wb-${lesson.id}`}
            subjectName={subject.name}
            trackName={track?.name}
            unitTitle={lesson.unit}
            lessonTitle={lesson.title}
            lessonSummary={lesson.summary}
            autoStart={autoStartTeacher}
            onAutoStartConsumed={onAutoStartConsumed}
            onLessonComplete={() => {
              if (!isCompleted) onToggleComplete(lesson.id);
            }}
          />
        </section>
      )}

      {/* TAB 1: FREE-FORM LIVE INTERACTIVE TEACHER CHAT */}
      {activeTab === 'teacher' && (
        <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <TeacherPanel
              contextKey={lesson.id}
              subjectName={subject.name}
              trackName={track?.name}
              unitTitle={lesson.unit}
              lessonTitle={lesson.title}
              lessonSummary={lesson.summary}
            />
          </div>

          {/* Lesson Outline / Quick Board Sidebar */}
          <aside className="flex flex-col gap-5 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">أهداف الدرس</h2>
              <ul className="mt-3 space-y-2 text-xs leading-6 text-slate-700">
                {lesson.objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="formula-ltr mt-0.5 font-semibold text-sky-700">0{idx + 1}.</span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            {lesson.formulas.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">قوانين سريعة</h2>
                <div className="space-y-2.5">
                  {lesson.formulas.map((f, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70">
                      <div className="text-[11px] font-medium text-slate-500">{f.label}</div>
                      <div className="formula-ltr mt-1 text-sm font-semibold text-sky-800">{f.expression}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">اختبر فهمك فورًا</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                بعد ما تفهم الشرح مع الأستاذ، جرّب توليد أسئلة امتحان بنظام الفهم الجديد في البكالوريا.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('quiz');
                  if (quizQuestions.length === 0) void handleGenerateQuiz();
                }}
                className="mt-4 w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
              >
                انتقل إلى اختبار البكالوريا
              </button>
              {lesson.simulation && (
                <button
                  type="button"
                  onClick={() => setActiveTab('lab')}
                  className="mt-2 w-full cursor-pointer rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
                >
                  افتح المحاكاة التفاعلية
                </button>
              )}
            </div>
          </aside>
        </section>
      )}

      {/* TAB 2: BOARD / SUMMARY */}
      {activeTab === 'explain' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">ملخص الدرس</h2>
            <p className="mt-2 leading-8 text-slate-700">{lesson.summary}</p>
          </section>

          {lesson.steps.map((step, idx) => (
            <section key={idx} className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-lg font-bold text-slate-900">{step.title}</h3>
              <p className="mt-2.5 leading-8 text-slate-700">{step.body}</p>
              {step.keyTakeaway && (
                <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200/70">
                  <strong className="text-slate-900">الخلاصة: </strong>
                  {step.keyTakeaway}
                </div>
              )}
            </section>
          ))}

          {lesson.formulas.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-4 text-lg font-bold text-slate-900">أهم القوانين والصيغ</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {lesson.formulas.map((f, idx) => (
                  <div key={idx} className="rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200/70">
                    <div className="text-xs font-semibold text-slate-500">{f.label}</div>
                    <div className="formula-ltr mt-2 text-base font-semibold text-sky-800">{f.expression}</div>
                    <div className="mt-1.5 text-xs text-slate-600">{f.note}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: INTERACTIVE SIMULATOR */}
      {activeTab === 'lab' && lesson.simulation && (
        <section>
          <SimulationHost kind={lesson.simulation} />
        </section>
      )}

      {/* TAB 4: WORKED EXAMPLE */}
      {activeTab === 'example' && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-bold text-slate-900">مثال محلول خطوة بخطوة</h2>
          <p className="mt-3 leading-8 text-slate-800">{lesson.example.problem}</p>
          {lesson.example.given.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">المعطيات:</span>
              {lesson.example.given.map((g, i) => (
                <span key={i} className="formula-ltr font-medium text-slate-700">
                  {g}
                  {i < lesson.example.given.length - 1 ? ' ·' : ''}
                </span>
              ))}
            </div>
          )}
          <div className="mt-6 space-y-3 border-t border-slate-100 pt-6">
            {lesson.example.steps.slice(0, revealedSteps).map((st, idx) => (
              <div key={idx} className="rounded-lg bg-slate-50 px-4 py-3.5 text-sm leading-7 text-slate-800 ring-1 ring-slate-200/70">
                <span className="font-bold text-sky-700">الخطوة {idx + 1}: </span>
                {st}
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {revealedSteps < lesson.example.steps.length ? (
              <button
                type="button"
                onClick={() => setRevealedSteps((s) => s + 1)}
                className="cursor-pointer rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 whitespace-nowrap"
              >
                إظهار الخطوة التالية ({revealedSteps}/{lesson.example.steps.length})
              </button>
            ) : (
              <div className="w-full rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
                <strong className="font-bold">الإجابة النهائية: </strong>
                {lesson.example.answer}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 5: FLASHCARDS */}
      {activeTab === 'cards' && lesson.flashcards.length > 0 && (
        <section className="mx-auto max-w-xl">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>اضغط على البطاقة لإظهار الإجابة</span>
            <span className="tabular-nums">
              بطاقة {cardIndex + 1} من {lesson.flashcards.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flip-perspective block h-64 w-full cursor-pointer text-right"
          >
            <div className={`flip-inner ${flipped ? 'is-flipped' : ''}`}>
              <div className="flip-face flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <span className="mb-3 text-xs font-medium text-sky-700">السؤال</span>
                <p className="font-display text-xl font-bold leading-relaxed text-slate-900">
                  {lesson.flashcards[cardIndex].front}
                </p>
              </div>
              <div className="flip-face flip-back flex flex-col items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 p-8 text-center shadow-xs">
                <span className="mb-3 text-xs font-medium text-sky-800">الإجابة</span>
                <p className="text-base font-medium leading-relaxed text-slate-900">
                  {lesson.flashcards[cardIndex].back}
                </p>
              </div>
            </div>
          </button>
          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => { setFlipped(false); setCardIndex((i) => Math.max(0, i - 1)); }}
              disabled={cardIndex === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              <ChevronRight className="h-4 w-4" />
              السابقة
            </button>
            <button
              type="button"
              onClick={() => { setFlipped(false); setCardIndex((i) => Math.min(lesson.flashcards.length - 1, i + 1)); }}
              disabled={cardIndex === lesson.flashcards.length - 1}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              التالية
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* TAB 6: DYNAMIC BACCALAUREATE QUIZ */}
      {activeTab === 'quiz' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">أسئلة فهم بنظام البكالوريا الجديدة</h2>
              <p className="mt-1 text-xs text-slate-500">
                يمكنك توليد أسئلة جديدة في كل مرة مع تصحيح فوري وشرح سبب كل إجابة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleGenerateQuiz()}
              disabled={generatingQuiz}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:bg-slate-400 whitespace-nowrap"
            >
              {generatingQuiz && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {generatingQuiz
                ? 'جاري تجهيز الأسئلة...'
                : quizQuestions.length > 0
                ? 'ولّد اختبارًا جديدًا'
                : 'أنشئ اختبارًا لهذا الدرس'}
            </button>
          </div>

          {quizError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
              {quizError}
            </div>
          )}

          {quizQuestions.length === 0 && !generatingQuiz && (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
              اضغط على زر "أنشئ اختبارًا لهذا الدرس" ليقوم أستاذ مَدار بكتابة أسئلة فهم مخصصة لهذا الدرس الآن.
            </div>
          )}

          {quizQuestions.map((q, qIdx) => {
            const selected = answers[qIdx];
            const answered = selected !== undefined;
            return (
              <div key={qIdx} className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-1 text-xs font-medium text-slate-500 tabular-nums">
                  السؤال {qIdx + 1} من {quizQuestions.length}
                </div>
                <h3 className="text-base font-bold leading-relaxed text-slate-900">{q.question}</h3>
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {q.options.map((opt, oIdx) => {
                    const isPicked = selected === oIdx;
                    const isCorrect = oIdx === q.correctIndex;
                    let cls = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                    if (answered) {
                      if (isCorrect) cls = 'border-emerald-300 bg-emerald-50 text-emerald-900';
                      else if (isPicked) cls = 'border-red-300 bg-red-50 text-red-900';
                      else cls = 'border-slate-200 bg-slate-50 text-slate-400';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => !answered && setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-4 py-3 text-right text-sm font-medium transition-colors ${cls} ${
                          answered ? 'cursor-default' : ''
                        }`}
                      >
                        <span>{opt}</span>
                        {answered && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                        {answered && isPicked && !isCorrect && <XCircle className="h-4 w-4 shrink-0 text-red-600" />}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200/70">
                    <strong className={selected === q.correctIndex ? 'text-emerald-700' : 'text-red-700'}>
                      {selected === q.correctIndex ? 'إجابة صحيحة — ' : 'إجابة غير صحيحة — '}
                    </strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}

          {allAnswered && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm text-slate-800">
                النتيجة النهائية:{' '}
                <strong className="formula-ltr text-base text-slate-900">
                  {correctCount} / {quizQuestions.length}
                </strong>{' '}
                — {correctCount === quizQuestions.length ? 'ممتاز جدًا!' : 'راجع الشرح مع الأستاذ وجرّب اختبارًا آخر.'}
              </div>
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                إعادة الحل
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 7: NOTES */}
      {activeTab === 'notes' && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">ملاحظاتي الشخصية</h2>
          <p className="mt-1 text-xs text-slate-500">تُحفظ تلقائيًا على هذا الجهاز لتعود إليها أثناء المراجعة.</p>
          <textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            rows={7}
            placeholder="اكتب ملخصك أو القواعد المهمة أو أي سؤال تريد مراجعته..."
            className="mt-4 w-full rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-emerald-700">
              {noteSavedFlag ? 'تم حفظ الملاحظة ✓' : ''}
            </span>
            <button
              type="button"
              onClick={handleSaveNote}
              className="cursor-pointer rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700 whitespace-nowrap"
            >
              حفظ الملاحظة
            </button>
          </div>
        </section>
      )}

      {/* Prev / Next */}
      <nav className="no-print mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
        {prevLesson ? (
          <button
            type="button"
            onClick={() => onSelectLesson(prevLesson.id)}
            className="group flex cursor-pointer items-center gap-2 text-right text-sm font-medium text-slate-700 hover:text-sky-700"
          >
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            <div>
              <div className="text-[11px] text-slate-400">الدرس السابق</div>
              <div>{prevLesson.title}</div>
            </div>
          </button>
        ) : (
          <div />
        )}

        {nextLesson && (
          <button
            type="button"
            onClick={() => onSelectLesson(nextLesson.id)}
            className="group flex cursor-pointer items-center gap-2 text-left text-sm font-medium text-slate-700 hover:text-sky-700"
          >
            <div>
              <div className="text-[11px] text-slate-400">الدرس التالي</div>
              <div>{nextLesson.title}</div>
            </div>
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </button>
        )}
      </nav>
    </article>
  );
}
