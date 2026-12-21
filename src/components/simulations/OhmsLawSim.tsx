import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

export function OhmsLawSim() {
  const [voltage, setVoltage] = useState(12);
  const [resistance, setResistance] = useState(6);

  const current = voltage / resistance;
  const power = voltage * current;

  // Animation speed inversely proportional to current
  const flowDuration = Math.max(0.28, Math.min(3.5, 2.2 / Math.max(current, 0.2)));
  // Bulb glow normalized
  const glowRatio = Math.min(1, power / 60);
  const isOverload = current >= 4.5;

  const statusText = isOverload
    ? 'تيار مرتفع جدًا — قد يسخن الموصل'
    : current >= 1.5
    ? 'تشغيل مثالي — إضاءة واضحة'
    : 'تيار ضعيف — إضاءة خافتة';

  const reset = () => {
    setVoltage(12);
    setResistance(6);
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Interactive Circuit Stage */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">مختبر الدائرة الكهربائية</h3>
            <p className="text-xs text-slate-500">لاحظ كيف تتغيّر سرعة تدفق الشحنات وسطوع المصباح عند تعديل الجهد أو المقاومة</p>
          </div>
          <div className="formula-ltr rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 ring-1 ring-slate-200">
            I = {voltage} / {resistance} = {current.toFixed(2)} A
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg bg-slate-50/70 p-2 ring-1 ring-slate-200/80">
          <svg viewBox="0 0 580 340" className="h-auto w-full" role="img" aria-label="دائرة كهربائية توضح قانون أوم">
            <defs>
              <radialGradient id="bulbGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity={0.25 + glowRatio * 0.7} />
                <stop offset="55%" stopColor="#FACC15" stopOpacity={glowRatio * 0.35} />
                <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Circuit Loop Wire */}
            <rect
              x="95"
              y="70"
              width="390"
              height="200"
              rx="22"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="6"
            />
            {/* Animated Current Pulse Overlay */}
            <rect
              x="95"
              y="70"
              width="390"
              height="200"
              rx="22"
              fill="none"
              stroke={isOverload ? '#DC2626' : '#0284C7'}
              strokeWidth="3.5"
              strokeDasharray="10 22"
              className="animate-flow"
              style={{ ['--flow-duration' as string]: `${flowDuration}s` }}
            />

            {/* Battery (Left side) */}
            <g transform="translate(95, 170)">
              <rect x="-26" y="-44" width="52" height="88" rx="8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
              <line x1="-18" y1="-12" x2="18" y2="-12" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
              <line x1="-10" y1="6" x2="10" y2="6" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
              <text x="0" y="-22" textAnchor="middle" fontSize="12" fontWeight="700" fill="#DC2626">+</text>
              <text x="0" y="25" textAnchor="middle" fontSize="13" fontWeight="700" fill="#475569">−</text>
              <text x="-40" y="4" textAnchor="end" fontSize="13" fontWeight="700" fill="#0F172A" fontFamily="IBM Plex Mono, monospace">
                {voltage}V
              </text>
            </g>

            {/* Resistor (Top side) */}
            <g transform="translate(290, 70)">
              <rect x="-66" y="-22" width="132" height="44" rx="8" fill="#FFFFFF" />
              <polyline
                points="-58,0 -44,-14 -28,14 -12,-14 4,14 20,-14 36,14 50,-14 58,0"
                fill="none"
                stroke="#475569"
                strokeWidth="3.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <text x="0" y="-30" textAnchor="middle" fontSize="13" fontWeight="600" fill="#334155" fontFamily="IBM Plex Mono, monospace">
                R = {resistance} Ω
              </text>
            </g>

            {/* Light Bulb (Right side) */}
            <g transform="translate(485, 170)">
              <circle cx="0" cy="-6" r={28 + glowRatio * 52} fill="url(#bulbGlow)" />
              <circle
                cx="0"
                cy="-6"
                r="26"
                fill={`rgba(254, 240, 138, ${0.15 + glowRatio * 0.8})`}
                stroke={isOverload ? '#DC2626' : '#64748B'}
                strokeWidth="2.5"
              />
              <path
                d="M -9 10 L -6 -10 Q 0 -18 6 -10 L 9 10"
                fill="none"
                stroke={glowRatio > 0.2 ? '#B45309' : '#64748B'}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <rect x="-11" y="18" width="22" height="14" rx="3" fill="#475569" />
              <text x="0" y="50" textAnchor="middle" fontSize="12" fontWeight="600" fill="#334155" fontFamily="IBM Plex Mono, monospace">
                {power.toFixed(1)} W
              </text>
            </g>

            {/* Ammeter (Bottom side) */}
            <g transform="translate(290, 270)">
              <circle cx="0" cy="0" r="32" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.5" />
              <text x="0" y="-3" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0369A1" fontFamily="IBM Plex Mono, monospace">
                {current.toFixed(2)}
              </text>
              <text x="0" y="14" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                أمبير (A)
              </text>
            </g>
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={`font-semibold ${isOverload ? 'text-red-700' : 'text-slate-700'}`}>
            {isOverload ? '▲ ' : '● '} {statusText}
          </span>
          <span className="text-slate-500">سرعة الخطوط الزرقاء تمثل شدة التيار المار في السلك</span>
        </div>
      </div>

      {/* Control Deck */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">تعديل قيم الدائرة</h3>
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
                <label htmlFor="voltage-slider" className="font-medium text-slate-700">فرق الجهد (البطارية)</label>
                <span className="formula-ltr font-semibold text-sky-700">{voltage} V</span>
              </div>
              <input
                id="voltage-slider"
                type="range"
                min={1}
                max={24}
                step={1}
                value={voltage}
                onChange={(e) => setVoltage(Number(e.target.value))}
                className="madar-slider"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                <span>1 V</span>
                <span>24 V</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="resistance-slider" className="font-medium text-slate-700">المقاومة الكهربائية</label>
                <span className="formula-ltr font-semibold text-sky-700">{resistance} Ω</span>
              </div>
              <input
                id="resistance-slider"
                type="range"
                min={2}
                max={24}
                step={1}
                value={resistance}
                onChange={(e) => setResistance(Number(e.target.value))}
                className="madar-slider"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                <span>2 Ω</span>
                <span>24 Ω</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            جرّب تثبيت الجهد عند 12 فولت ومضاعفة المقاومة من 6 إلى 12 أوم: ستلاحظ انخفاض التيار إلى النصف مباشرةً.
          </div>
        </div>

        {/* Live Readouts */}
        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">شدة التيار (I)</span>
            <span className={`formula-ltr font-bold ${isOverload ? 'text-red-700' : 'text-sky-700'}`}>
              {current.toFixed(2)} A
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">القدرة الكهربائية (P)</span>
            <span className="formula-ltr font-bold text-amber-700">{power.toFixed(2)} W</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">العلاقة</span>
            <span className="formula-ltr text-xs font-medium text-slate-700">V = I × R</span>
          </div>
        </div>
      </div>
    </div>
  );
}
