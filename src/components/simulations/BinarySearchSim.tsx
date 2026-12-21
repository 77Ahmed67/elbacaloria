import { useMemo, useState } from 'react';
import { ChevronLeft, RotateCcw } from 'lucide-react';

const SORTED_ARRAY = [4, 9, 15, 23, 31, 42, 56, 68, 79, 91];

interface SearchStep {
  low: number;
  mid: number;
  high: number;
  outcome: 'found' | 'go-right' | 'go-left';
  note: string;
}

function buildSteps(target: number): { steps: SearchStep[]; foundIndex: number } {
  const steps: SearchStep[] = [];
  let low = 0;
  let high = SORTED_ARRAY.length - 1;
  let foundIndex = -1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const val = SORTED_ARRAY[mid];
    if (val === target) {
      steps.push({
        low,
        mid,
        high,
        outcome: 'found',
        note: `وجدنا القيمة ${target} في الفهرس ${mid}! انتهى البحث.`,
      });
      foundIndex = mid;
      break;
    } else if (val < target) {
      steps.push({
        low,
        mid,
        high,
        outcome: 'go-right',
        note: `القيمة ${target} أكبر من العنصر الأوسط ${val}، لذا نستبعد النصف الأيسر وننتقل إلى low = ${mid + 1}.`,
      });
      low = mid + 1;
    } else {
      steps.push({
        low,
        mid,
        high,
        outcome: 'go-left',
        note: `القيمة ${target} أصغر من العنصر الأوسط ${val}، لذا نستبعد النصف الأيمن وننتقل إلى high = ${mid - 1}.`,
      });
      high = mid - 1;
    }
  }

  return { steps, foundIndex };
}

export function BinarySearchSim() {
  const [target, setTarget] = useState<number>(68);
  const [stepIndex, setStepIndex] = useState<number>(0);

  const trace = useMemo(() => buildSteps(target), [target]);
  const current = trace.steps[Math.min(stepIndex, trace.steps.length - 1)];
  const isFinished = stepIndex >= trace.steps.length - 1;

  const handleSelectTarget = (num: number) => {
    setTarget(num);
    setStepIndex(0);
  };

  const nextStep = () => {
    if (!isFinished) {
      setStepIndex((i) => i + 1);
    }
  };

  const reset = () => {
    setStepIndex(0);
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Stage */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">تتبع مؤشرات البحث الثنائي</h3>
            <p className="text-xs text-slate-500">اختر رقمًا ثم تنقّل خطوة بخطوة لترى كيف يتقلّص نطاق البحث للنصف</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={nextStep}
              disabled={isFinished}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
            >
              الخطوة التالية
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              من البداية
            </button>
          </div>
        </div>

        {/* Array cells */}
        <div className="rounded-lg bg-slate-50/70 px-4 py-8 ring-1 ring-slate-200/80">
          <div className="formula-ltr grid grid-cols-5 gap-2.5 sm:grid-cols-10">
            {SORTED_ARRAY.map((val, idx) => {
              const inRange = current && idx >= current.low && idx <= current.high;
              const isMid = current && idx === current.mid;
              const isFound = isMid && current.outcome === 'found';

              return (
                <div key={val} className="flex flex-col items-center gap-1.5">
                  <span className="h-4 text-[10px] font-semibold text-sky-700">
                    {isMid ? 'mid' : ''}
                  </span>
                  <div
                    className={`flex h-12 w-full items-center justify-center rounded-lg border text-sm font-bold transition-all duration-200 ${
                      isFound
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : isMid
                        ? 'border-sky-600 bg-sky-600 text-white shadow-xs'
                        : inRange
                        ? 'border-slate-300 bg-white text-slate-900'
                        : 'border-slate-200 bg-slate-100 text-slate-400 opacity-50'
                    }`}
                  >
                    {val}
                  </div>
                  <span className="text-[10px] text-slate-400">[{idx}]</span>
                  <span className="h-4 text-[10px] font-medium text-slate-600">
                    {current && idx === current.low && idx === current.high
                      ? 'low/high'
                      : current && idx === current.low
                      ? 'low'
                      : current && idx === current.high
                      ? 'high'
                      : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Current step narration */}
        <div
          className={`mt-4 rounded-lg border px-4 py-3 text-sm leading-relaxed ${
            current?.outcome === 'found'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-slate-200 bg-slate-50 text-slate-800'
          }`}
        >
          <span className="font-bold">
            الخطوة {stepIndex + 1} من {trace.steps.length}:{' '}
          </span>
          {current?.note}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
        <div className="space-y-4">
          <h3 className="text-base font-bold text-slate-900">اختر الرقم المطلوب (target)</h3>
          <div className="formula-ltr grid grid-cols-5 gap-2">
            {SORTED_ARRAY.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleSelectTarget(num)}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  target === num
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            البحث الخطي قد يحتاج حتى 10 مقارنات للوصول للرقم 91، بينما يعثر عليه البحث الثنائي خلال 4 خطوات فقط.
          </p>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">مؤشر البداية (low)</span>
            <span className="formula-ltr font-bold text-slate-900">{current?.low}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">مؤشر الوسط (mid)</span>
            <span className="formula-ltr font-bold text-sky-700">{current?.mid}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">مؤشر النهاية (high)</span>
            <span className="formula-ltr font-bold text-slate-900">{current?.high}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">عدد المقارنات حتى الآن</span>
            <span className="formula-ltr font-bold text-emerald-700">{stepIndex + 1}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
