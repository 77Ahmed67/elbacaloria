import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';

export function ParabolaSim() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(-2);
  const [c, setC] = useState(-3);

  const width = 560;
  const height = 380;
  const xMin = -8;
  const xMax = 8;
  const yMin = -8;
  const yMax = 8;

  const toSvgX = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
  const toSvgY = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;

  const math = useMemo(() => {
    const safeA = Math.abs(a) < 0.05 ? 0 : a;
    const isLinear = safeA === 0;
    const disc = isLinear ? null : b * b - 4 * safeA * c;
    const vertexX = isLinear ? null : -b / (2 * safeA);
    const vertexY = isLinear || vertexX === null ? null : safeA * vertexX * vertexX + b * vertexX + c;

    let roots: number[] = [];
    if (isLinear) {
      if (Math.abs(b) > 0.01) roots = [-c / b];
    } else if (disc !== null) {
      if (Math.abs(disc) < 0.001) {
        roots = [-b / (2 * safeA)];
      } else if (disc > 0) {
        roots = [
          (-b - Math.sqrt(disc)) / (2 * safeA),
          (-b + Math.sqrt(disc)) / (2 * safeA),
        ].sort((p, q) => p - q);
      }
    }

    const points: string[] = [];
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = safeA * x * x + b * x + c;
      if (y >= yMin - 12 && y <= yMax + 12) {
        points.push(`${toSvgX(x).toFixed(1)},${toSvgY(y).toFixed(1)}`);
      }
    }

    return { safeA, isLinear, disc, vertexX, vertexY, roots, polyline: points.join(' ') };
  }, [a, b, c]);

  const formatSigned = (val: number, first = false) => {
    const rounded = Number(val.toFixed(1));
    if (first) return `${rounded}`;
    return rounded >= 0 ? `+ ${rounded}` : `- ${Math.abs(rounded)}`;
  };

  const reset = () => {
    setA(1);
    setB(-2);
    setC(-3);
  };

  const gridTicks = [-6, -4, -2, 0, 2, 4, 6];

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Interactive Stage */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">التمثيل البياني التفاعلي</h3>
            <p className="text-xs text-slate-500">حرّك المعاملات لملاحظة تغيّر الرأس ومحور التماثل والجذور لحظيًا</p>
          </div>
          <div className="formula-ltr rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 ring-1 ring-slate-200">
            f(x) = {math.safeA !== 0 ? `${formatSigned(math.safeA, true)}x² ` : ''}
            {formatSigned(b, math.safeA === 0)}x {formatSigned(c)}
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg bg-slate-50/70 ring-1 ring-slate-200/80">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="منحنى الدالة التربيعية">
            {/* Grid Lines */}
            {Array.from({ length: 17 }, (_, i) => xMin + i).map((val) => (
              <line
                key={`vx-${val}`}
                x1={toSvgX(val)}
                y1={0}
                x2={toSvgX(val)}
                y2={height}
                stroke={val === 0 ? '#475569' : '#E2E8F0'}
                strokeWidth={val === 0 ? 1.5 : 1}
              />
            ))}
            {Array.from({ length: 17 }, (_, i) => yMin + i).map((val) => (
              <line
                key={`hy-${val}`}
                x1={0}
                y1={toSvgY(val)}
                x2={width}
                y2={toSvgY(val)}
                stroke={val === 0 ? '#475569' : '#E2E8F0'}
                strokeWidth={val === 0 ? 1.5 : 1}
              />
            ))}

            {/* Axis Labels */}
            {gridTicks.filter((v) => v !== 0).map((val) => (
              <g key={`lbl-${val}`}>
                <text
                  x={toSvgX(val)}
                  y={toSvgY(0) + 15}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748B"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {val}
                </text>
                <text
                  x={toSvgX(0) - 10}
                  y={toSvgY(val) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#64748B"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {val}
                </text>
              </g>
            ))}

            {/* Axis of Symmetry */}
            {!math.isLinear && math.vertexX !== null && (
              <line
                x1={toSvgX(math.vertexX)}
                y1={0}
                x2={toSvgX(math.vertexX)}
                y2={height}
                stroke="#0EA5E9"
                strokeWidth="1.5"
                strokeDasharray="6 5"
                opacity="0.7"
              />
            )}

            {/* Curve */}
            <polyline
              fill="none"
              stroke="#0284C7"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={math.polyline}
            />

            {/* Y-Intercept */}
            {c >= yMin && c <= yMax && (
              <g>
                <circle cx={toSvgX(0)} cy={toSvgY(c)} r="5" fill="#FFFFFF" stroke="#475569" strokeWidth="2.2" />
              </g>
            )}

            {/* Real Roots */}
            {math.roots.map((r, idx) =>
              r >= xMin && r <= xMax ? (
                <g key={`root-${idx}`}>
                  <circle cx={toSvgX(r)} cy={toSvgY(0)} r="6" fill="#059669" stroke="#FFFFFF" strokeWidth="2" />
                  <text
                    x={toSvgX(r)}
                    y={toSvgY(0) - 11}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#047857"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {r.toFixed(1)}
                  </text>
                </g>
              ) : null
            )}

            {/* Vertex Point */}
            {!math.isLinear && math.vertexX !== null && math.vertexY !== null && math.vertexY >= yMin && math.vertexY <= yMax && (
              <g>
                <circle cx={toSvgX(math.vertexX)} cy={toSvgY(math.vertexY)} r="6.5" fill="#D97706" stroke="#FFFFFF" strokeWidth="2" />
                <text
                  x={toSvgX(math.vertexX) + 10}
                  y={toSvgY(math.vertexY) + (math.safeA > 0 ? 18 : -12)}
                  fontSize="11"
                  fontWeight="600"
                  fill="#B45309"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  ({math.vertexX.toFixed(1)}, {math.vertexY.toFixed(1)})
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-600" />
            رأس المنحنى
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" />
            الجذور الحقيقية (تقاطع x)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-slate-600 bg-white" />
            التقاطع مع محور y
          </span>
        </div>
      </div>

      {/* Control & Readout Deck */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">التحكم بالمعاملات</h3>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              إعادة الضبط
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="param-a" className="font-medium text-slate-700">المعامل <span className="formula-ltr">a</span> (الاتجاه والاتساع)</label>
                <span className="formula-ltr font-semibold text-sky-700">{a.toFixed(1)}</span>
              </div>
              <input
                id="param-a"
                type="range"
                min={-3}
                max={3}
                step={0.5}
                value={a}
                onChange={(e) => setA(Number(e.target.value))}
                className="madar-slider"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="param-b" className="font-medium text-slate-700">المعامل <span className="formula-ltr">b</span> (الإزاحة والميل)</label>
                <span className="formula-ltr font-semibold text-sky-700">{b.toFixed(1)}</span>
              </div>
              <input
                id="param-b"
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={b}
                onChange={(e) => setB(Number(e.target.value))}
                className="madar-slider"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="param-c" className="font-medium text-slate-700">الثابت <span className="formula-ltr">c</span> (التقاطع الرأسي)</label>
                <span className="formula-ltr font-semibold text-sky-700">{c.toFixed(1)}</span>
              </div>
              <input
                id="param-c"
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={c}
                onChange={(e) => setC(Number(e.target.value))}
                className="madar-slider"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => { setA(1); setB(-4); setC(3); }}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 whitespace-nowrap"
            >
              جذران حقيقيان
            </button>
            <button
              type="button"
              onClick={() => { setA(1); setB(-2); setC(1); }}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 whitespace-nowrap"
            >
              جذر واحد مكرر
            </button>
            <button
              type="button"
              onClick={() => { setA(-1); setB(0); setC(4); }}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 whitespace-nowrap"
            >
              فتحة للأسفل
            </button>
          </div>
        </div>

        {/* Live Calculations */}
        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">نوع المنحنى</span>
            <span className="font-semibold text-slate-900">
              {math.isLinear ? 'خط مستقيم (a = 0)' : math.safeA > 0 ? 'مفتوح للأعلى (قيمة صغرى)' : 'مفتوح للأسفل (قيمة عظمى)'}
            </span>
          </div>
          {!math.isLinear && math.vertexX !== null && math.vertexY !== null && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600">رأس القطع المكافئ</span>
              <span className="formula-ltr font-semibold text-amber-700">
                ({math.vertexX.toFixed(2)}, {math.vertexY.toFixed(2)})
              </span>
            </div>
          )}
          {!math.isLinear && math.disc !== null && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600">المميز (Δ)</span>
              <span className="formula-ltr font-semibold text-slate-900">{math.disc.toFixed(2)}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-slate-600">الجذور الحقيقية</span>
            <span className="font-semibold text-emerald-700">
              {math.roots.length === 0
                ? 'لا توجد جذور حقيقية'
                : math.roots.length === 1
                ? `جذر واحد (${math.roots[0].toFixed(2)})`
                : `جذران (${math.roots[0].toFixed(2)} , ${math.roots[1].toFixed(2)})`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
