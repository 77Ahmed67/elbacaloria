import { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { Lesson, SubjectId } from '../types/lesson';
import { SUBJECTS } from '../data/lessons';

interface CreateLessonViewProps {
  onSave: (lesson: Lesson) => void;
  onCancel: () => void;
}

export function CreateLessonView({ onSave, onCancel }: CreateLessonViewProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [subject, setSubject] = useState<SubjectId>('math');
  const [level, setLevel] = useState('الثانوي');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [summary, setSummary] = useState('');
  const [formulaExpr, setFormulaExpr] = useState('');
  const [formulaNote, setFormulaNote] = useState('');
  const [steps, setSteps] = useState([
    { title: '01. الفكرة الأساسية', body: '' },
    { title: '02. التطبيق والشرح', body: '' },
  ]);
  const [exampleProblem, setExampleProblem] = useState('');
  const [exampleSolution, setExampleSolution] = useState('');
  const [exampleAnswer, setExampleAnswer] = useState('');
  const [error, setError] = useState('');

  const addStep = () => {
    const num = String(steps.length + 1).padStart(2, '0');
    setSteps((prev) => [...prev, { title: `${num}. نقطة إضافية`, body: '' }]);
  };

  const removeStep = (idx: number) => {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateStep = (idx: number, field: 'title' | 'body', value: string) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('يرجى كتابة عنوان للدرس.');
      return;
    }
    const validSteps = steps.filter((s) => s.title.trim() && s.body.trim());
    if (validSteps.length === 0) {
      setError('يرجى إضافة شرح واحد على الأقل داخل خطوات الدرس.');
      return;
    }

    const newLesson: Lesson = {
      id: `custom-${Date.now()}`,
      title: title.trim(),
      subtitle: subtitle.trim() || 'درس مضاف لشرح المفهوم بخطوات واضحة ومنظمة.',
      subject,
      level: level.trim() || 'عام',
      durationMinutes: Math.max(5, Math.min(180, durationMinutes || 15)),
      summary: summary.trim() || validSteps[0].body.slice(0, 140),
      objectives: validSteps.slice(0, 3).map((s) => `فهم ${s.title.replace(/^\d+\.\s*/, '')}.`),
      steps: validSteps.map((s) => ({
        title: s.title.trim(),
        body: s.body.trim(),
      })),
      formulas: formulaExpr.trim()
        ? [{ label: 'القانون الرئيسي', expression: formulaExpr.trim(), note: formulaNote.trim() || 'صيغة مرجعية للدرس' }]
        : [],
      example: {
        problem: exampleProblem.trim() || 'لا يوجد مثال مضاف بعد. يمكنك تعديل الدرس لاحقًا أو تدوين أمثلة في قسم ملاحظاتي.',
        given: [],
        steps: exampleSolution.trim() ? exampleSolution.trim().split('\n').filter(Boolean) : ['راجع خطوات الشرح الأساسية لتطبيق القاعدة.'],
        answer: exampleAnswer.trim() || 'تحقق من تطابق الناتج مع القاعدة المذكورة.',
      },
      flashcards: [],
      quiz: [],
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    onSave(newLesson);
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onCancel}
        className="mb-6 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
      >
        <ArrowRight className="h-4 w-4" />
        العودة إلى الدروس
      </button>

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900">إنشاء درس جديد</h1>
        <p className="mt-2 text-sm text-slate-600">
          أعدّ شرحك الخاص مقسمًا إلى خطوات واضحة وقانون ومثال محلول ليظهر فورًا في مكتبتك ويعمل مع وضع العرض والطباعة.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="lesson-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              عنوان الدرس
            </label>
            <input
              id="lesson-title"
              type="text"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setError(''); }}
              placeholder="مثال: نظرية فيثاغورس وتطبيقاتها"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="lesson-subtitle" className="mb-1.5 block text-sm font-semibold text-slate-800">
              وصف مختصر
            </label>
            <input
              id="lesson-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="جملة واحدة تلخص فكرة الدرس للطالب"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div>
            <label htmlFor="lesson-subject" className="mb-1.5 block text-sm font-semibold text-slate-800">
              المادة الدراسية
            </label>
            <select
              id="lesson-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value as SubjectId)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="lesson-level" className="mb-1.5 block text-sm font-semibold text-slate-800">
                المرحلة
              </label>
              <input
                id="lesson-level"
                type="text"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="lesson-duration" className="mb-1.5 block text-sm font-semibold text-slate-800">
                المدة (دقيقة)
              </label>
              <input
                id="lesson-duration"
                type="number"
                min={5}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="formula-ltr w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="lesson-summary" className="mb-1.5 block text-sm font-semibold text-slate-800">
              ملخص تمهيدي (اختياري)
            </label>
            <textarea
              id="lesson-summary"
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="مقدمة سريعة تمهّد لفكرة الدرس..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-4 border-t border-slate-100 pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">خطوات الشرح</h2>
            <button
              type="button"
              onClick={addStep}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              إضافة خطوة
            </button>
          </div>

          {steps.map((step, idx) => (
            <div key={idx} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => updateStep(idx, 'title', e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                />
                {steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStep(idx)}
                    aria-label="حذف الخطوة"
                    className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={step.body}
                onChange={(e) => updateStep(idx, 'body', e.target.value)}
                placeholder="اكتب الشرح الواضح لهذه الخطوة..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          ))}
        </div>

        {/* Formula (optional) */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
          <div>
            <label htmlFor="lesson-formula" className="mb-1.5 block text-sm font-semibold text-slate-800">
              القانون أو المعادلة (اختياري)
            </label>
            <input
              id="lesson-formula"
              type="text"
              value={formulaExpr}
              onChange={(e) => setFormulaExpr(e.target.value)}
              placeholder="a² + b² = c²"
              className="formula-ltr w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="lesson-formula-note" className="mb-1.5 block text-sm font-semibold text-slate-800">
              توضيح القانون
            </label>
            <input
              id="lesson-formula-note"
              type="text"
              value={formulaNote}
              onChange={(e) => setFormulaNote(e.target.value)}
              placeholder="في المثلث قائم الزاوية"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Worked Example */}
        <div className="space-y-4 border-t border-slate-100 pt-6">
          <h2 className="text-base font-bold text-slate-900">مثال محلول (اختياري)</h2>
          <input
            type="text"
            value={exampleProblem}
            onChange={(e) => setExampleProblem(e.target.value)}
            placeholder="نص السؤال أو المسألة..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
          <textarea
            rows={3}
            value={exampleSolution}
            onChange={(e) => setExampleSolution(e.target.value)}
            placeholder="اكتب كل خطوة حل في سطر منفصل..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={exampleAnswer}
            onChange={(e) => setExampleAnswer(e.target.value)}
            placeholder="الإجابة النهائية..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="cursor-pointer rounded-lg bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
          >
            نشر الدرس
          </button>
        </div>
      </form>
    </section>
  );
}
