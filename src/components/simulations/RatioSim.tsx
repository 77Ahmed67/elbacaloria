import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

export function RatioSim() {
  const [baseValue, setBaseValue] = useState(240);
  const [percent, setPercent] = useState(25);
  const [mode, setMode] = useState<'discount' | 'increase'>('discount');

  const part = (baseValue * percent) / 100;
  const finalValue = mode === 'discount' ? baseValue - part : baseValue + part;
  const maxBar = Math.max(baseValue, finalValue, 1);

  const reset = () => {
    setBaseValue(240);
    setPercent(25);
    setMode('discount');
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Stage */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">مقارنة الأشرطة التناسبية</h3>
            <p className="text-xs text-slate-500">شاهد العلاقة المباشرة بين القيمة الأصلية والجزء المئوي والناتج النهائي</p>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('discount')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'discount' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              خصم (−)
            </button>
            <button
              type="button"
              onClick={() => setMode('increase')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'increase' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              زيادة (+)
            </button>
          </div>
        </div>

        <div className="space-y-6 rounded-lg bg-slate-50/70 p-6 ring-1 ring-slate-200/80">
          {/* Base Bar */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-800">القيمة الأصلية (100%)</span>
              <span className="formula-ltr font-bold text-slate-900">{baseValue.toFixed(0)}</span>
            </div>
            <div className="h-10 w-full overflow-hidden rounded-lg bg-slate-200/70">
              <div
                className="h-full rounded-lg bg-slate-700 transition-all duration-200"
                style={{ width: `${(baseValue / maxBar) * 100}%` }}
              />
            </div>
          </div>

          {/* Part Bar */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-semibold text-sky-800">
                مقدار {mode === 'discount' ? 'الخصم' : 'الزيادة'} ({percent}%)
              </span>
              <span className="formula-ltr font-bold text-sky-700">
                {mode === 'discount' ? '−' : '+'}{part.toFixed(1)}
              </span>
            </div>
            <div className="h-10 w-full overflow-hidden rounded-lg bg-slate-200/70">
              <div
                className="h-full rounded-lg bg-sky-500 transition-all duration-200"
                style={{ width: `${(part / maxBar) * 100}%` }}
              />
            </div>
          </div>

          {/* Final Bar */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-semibold text-emerald-800">
                القيمة النهائية ({mode === 'discount' ? 100 - percent : 100 + percent}%)
              </span>
              <span className="formula-ltr font-bold text-emerald-700">{finalValue.toFixed(1)}</span>
            </div>
            <div className="h-10 w-full overflow-hidden rounded-lg bg-slate-200/70">
              <div
                className="h-full rounded-lg bg-emerald-600 transition-all duration-200"
                style={{ width: `${(finalValue / maxBar) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Step-by-step arithmetic */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>خطوة الحل:</span>
          <span className="formula-ltr font-semibold text-slate-900">
            {baseValue} × {mode === 'discount' ? `(1 - ${percent}/100)` : `(1 + ${percent}/100)`} = {finalValue.toFixed(1)}
          </span>
        </div>
      </div>

      {/* Control Deck */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">تعديل القيم</h3>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              إعادة الضبط
            </button>
          </div>

          <div className="space-y-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="base-slider" className="font-medium text-slate-700">القيمة الأصلية</label>
                <span className="formula-ltr font-semibold text-slate-900">{baseValue}</span>
              </div>
              <input
                id="base-slider"
                type="range"
                min={50}
                max={1000}
                step={10}
                value={baseValue}
                onChange={(e) => setBaseValue(Number(e.target.value))}
                className="madar-slider"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="pct-slider" className="font-medium text-slate-700">النسبة المئوية</label>
                <span className="formula-ltr font-semibold text-sky-700">{percent}%</span>
              </div>
              <input
                id="pct-slider"
                type="range"
                min={5}
                max={90}
                step={5}
                value={percent}
                onChange={(e) => setPercent(Number(e.target.value))}
                className="madar-slider"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[10, 20, 25, 50].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPercent(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  percent === p ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p}%
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">قيمة الجزء</span>
            <span className="formula-ltr font-bold text-sky-700">{part.toFixed(1)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">الناتج النهائي</span>
            <span className="formula-ltr font-bold text-emerald-700">{finalValue.toFixed(1)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
