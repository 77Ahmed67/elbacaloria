import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

export function PlantTransportSim() {
  const [sunlight, setSunlight] = useState(70);
  const [moisture, setMoisture] = useState(65);

  const xylemFlow = Math.round((moisture * 0.65 + sunlight * 0.35));
  const phloemFlow = Math.round((sunlight * 0.75 + moisture * 0.25));

  const xylemDuration = Math.max(0.45, 3.2 - xylemFlow * 0.025);
  const phloemDuration = Math.max(0.55, 3.4 - phloemFlow * 0.025);

  const isLowWater = moisture < 30;
  const statusLabel = isLowWater
    ? '▲ نقص في رطوبة التربة — يتباطأ صعود الماء'
    : sunlight >= 60
    ? '● نشاط بناء ضوئي مرتفع — تدفق سريع للماء والغذاء'
    : '● نشاط متوسط — توازن مستقر داخل الساق';

  const reset = () => {
    setSunlight(70);
    setMoisture(65);
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Stage */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">محاكاة أوعية الخشب واللحاء</h3>
            <p className="text-xs text-slate-500">الأزرق يمثل صعود الماء في الخشب، والذهبي يمثل انتقال الغذاء في اللحاء</p>
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg bg-slate-50/70 p-2 ring-1 ring-slate-200/80">
          <svg viewBox="0 0 580 340" className="h-auto w-full" role="img" aria-label="نقل الماء والغذاء في النبات">
            {/* Sun */}
            <g transform="translate(86, 58)">
              <circle cx="0" cy="0" r={16 + sunlight * 0.16} fill="#FEF08A" opacity={0.35 + sunlight * 0.005} />
              <circle cx="0" cy="0" r="18" fill="#FACC15" />
              <text x="0" y="42" textAnchor="middle" fontSize="11" fontWeight="600" fill="#B45309">إضاءة {sunlight}%</text>
            </g>

            {/* Leaf (Top) */}
            <path
              d="M 290 78 C 210 22, 160 88, 228 118 C 258 130, 282 110, 290 78 Z"
              fill={isLowWater ? '#A3E635' : '#22C55E'}
              fillOpacity="0.22"
              stroke={isLowWater ? '#65A30D' : '#15803D'}
              strokeWidth="2"
            />
            <path
              d="M 290 78 C 370 22, 420 88, 352 118 C 322 130, 298 110, 290 78 Z"
              fill={isLowWater ? '#A3E635' : '#22C55E'}
              fillOpacity="0.22"
              stroke={isLowWater ? '#65A30D' : '#15803D'}
              strokeWidth="2"
            />
            <text x="290" y="42" textAnchor="middle" fontSize="12" fontWeight="700" fill="#166534">الأوراق (البناء الضوئي والنتح)</text>

            {/* Stem cross body */}
            <rect x="218" y="88" width="144" height="190" rx="18" fill="#FFFFFF" stroke="#86EFAC" strokeWidth="2.5" />

            {/* Xylem Vessel (Left, Blue, Upward flow) */}
            <rect x="242" y="96" width="38" height="174" rx="10" fill="#E0F2FE" stroke="#0EA5E9" strokeWidth="1.5" />
            <line
              x1="261"
              y1="262"
              x2="261"
              y2="104"
              stroke="#0284C7"
              strokeWidth="4"
              strokeDasharray="10 22"
              strokeLinecap="round"
              className="animate-flow"
              style={{ ['--flow-duration' as string]: `${xylemDuration}s` }}
            />
            <text x="261" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0369A1" transform="rotate(-90 261 182)">
              الخشب ↑
            </text>

            {/* Phloem Vessel (Right, Gold, Bidirectional flow) */}
            <rect x="300" y="96" width="38" height="174" rx="10" fill="#FEF9C3" stroke="#EAB308" strokeWidth="1.5" />
            <line
              x1="319"
              y1="104"
              x2="319"
              y2="262"
              stroke="#CA8A04"
              strokeWidth="4"
              strokeDasharray="10 22"
              strokeLinecap="round"
              className="animate-flow"
              style={{ ['--flow-duration' as string]: `${phloemDuration}s` }}
            />
            <text x="319" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill="#854D0E" transform="rotate(-90 319 182)">
              اللحاء ⇅
            </text>

            {/* Soil / Roots */}
            <rect x="130" y="274" width="320" height="46" rx="10" fill="#E2E8F0" fillOpacity={0.35 + moisture * 0.005} stroke="#CBD5E1" />
            <path d="M261 276 Q 230 298 186 306 M290 276 Q 290 302 290 312 M319 276 Q 350 298 394 306" stroke="#78716C" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <text x="290" y="304" textAnchor="middle" fontSize="12" fontWeight="600" fill="#334155">
              الجذور والتربة (رطوبة {moisture}%)
            </text>

            {/* Annotations */}
            <text x="155" y="168" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0369A1">الماء والأملاح</text>
            <text x="155" y="186" textAnchor="middle" fontSize="10.5" fill="#475569">اتجاه واحد للأعلى</text>

            <text x="430" y="168" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#A16207">السكريات والغذاء</text>
            <text x="430" y="186" textAnchor="middle" fontSize="10.5" fill="#475569">في الاتجاهين</text>
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={`font-semibold ${isLowWater ? 'text-amber-700' : 'text-emerald-700'}`}>{statusLabel}</span>
          <span className="text-slate-500">معدل الخشب واللحاء يتغيّر حسب الضوء والرطوبة</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">العوامل البيئية</h3>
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
                <label htmlFor="sun-slider" className="font-medium text-slate-700">شدة الإضاءة</label>
                <span className="formula-ltr font-semibold text-amber-700">{sunlight}%</span>
              </div>
              <input
                id="sun-slider"
                type="range"
                min={10}
                max={100}
                step={5}
                value={sunlight}
                onChange={(e) => setSunlight(Number(e.target.value))}
                className="madar-slider"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="moisture-slider" className="font-medium text-slate-700">رطوبة التربة</label>
                <span className="formula-ltr font-semibold text-sky-700">{moisture}%</span>
              </div>
              <input
                id="moisture-slider"
                type="range"
                min={10}
                max={100}
                step={5}
                value={moisture}
                onChange={(e) => setMoisture(Number(e.target.value))}
                className="madar-slider"
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            خفّض رطوبة التربة إلى أقل من 30% ولاحظ تباطؤ تدفق الماء داخل أوعية الخشب، مما يؤدي تدريجيًا إلى ضعف البناء الضوئي.
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">تدفق الخشب (ماء وأملاح)</span>
            <span className="formula-ltr font-bold text-sky-700">{xylemFlow}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">تدفق اللحاء (سكريات)</span>
            <span className="formula-ltr font-bold text-amber-700">{phloemFlow}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
