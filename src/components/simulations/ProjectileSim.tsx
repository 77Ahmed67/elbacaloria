import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

const G = 9.8;

export function ProjectileSim() {
  const [speed, setSpeed] = useState(22);
  const [angle, setAngle] = useState(45);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const metrics = useMemo(() => {
    const rad = (angle * Math.PI) / 180;
    const vx = speed * Math.cos(rad);
    const vy = speed * Math.sin(rad);
    const flightTime = (2 * vy) / G;
    const maxHeight = (vy * vy) / (2 * G);
    const range = vx * flightTime;
    return { vx, vy, flightTime, maxHeight, range };
  }, [speed, angle]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      setElapsed((prev) => {
        const next = prev + dt * 1.4;
        if (next >= metrics.flightTime) {
          setIsPlaying(false);
          return metrics.flightTime;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, metrics.flightTime]);

  const width = 560;
  const height = 340;
  const padX = 48;
  const padY = 40;
  const maxWorldX = 110;
  const maxWorldY = 55;

  const toX = (x: number) => padX + (x / maxWorldX) * (width - padX - 24);
  const toY = (y: number) => height - padY - (y / maxWorldY) * (height - padY - 24);

  const pathPoints = useMemo(() => {
    const pts: string[] = [];
    const samples = 80;
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * metrics.flightTime;
      const x = metrics.vx * t;
      const y = metrics.vy * t - 0.5 * G * t * t;
      pts.push(`${toX(x).toFixed(1)},${toY(Math.max(0, y)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [metrics]);

  const currentX = metrics.vx * elapsed;
  const currentY = Math.max(0, metrics.vy * elapsed - 0.5 * G * elapsed * elapsed);
  const peakX = metrics.range / 2;

  const togglePlay = () => {
    if (elapsed >= metrics.flightTime) {
      setElapsed(0);
    }
    setIsPlaying((p) => !p);
  };

  const reset = () => {
    setIsPlaying(false);
    setElapsed(0);
    setSpeed(22);
    setAngle(45);
  };

  const handleParamChange = (setter: (v: number) => void, value: number) => {
    setIsPlaying(false);
    setElapsed(0);
    setter(value);
  };

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      {/* Interactive Stage */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">مسار حركة المقذوف</h3>
            <p className="text-xs text-slate-500">جرّب زاوية 30° ثم 60° بنفس السرعة لتتحقق من تساوي المدى الأفقي</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'إيقاف مؤقت' : elapsed >= metrics.flightTime ? 'إعادة الإطلاق' : 'إطلاق'}
            </button>
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg bg-slate-50/70 ring-1 ring-slate-200/80">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="محاكاة حركة المقذوفات">
            {/* Grid */}
            {[0, 20, 40, 60, 80, 100].map((x) => (
              <g key={`gx-${x}`}>
                <line x1={toX(x)} y1={toY(maxWorldY)} x2={toX(x)} y2={toY(0)} stroke="#E2E8F0" strokeWidth="1" />
                <text x={toX(x)} y={toY(0) + 18} textAnchor="middle" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                  {x}m
                </text>
              </g>
            ))}
            {[0, 10, 20, 30, 40, 50].map((y) => (
              <g key={`gy-${y}`}>
                <line x1={toX(0)} y1={toY(y)} x2={toX(maxWorldX)} y2={toY(y)} stroke="#E2E8F0" strokeWidth="1" />
                <text x={toX(0) - 8} y={toY(y) + 3} textAnchor="end" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                  {y}
                </text>
              </g>
            ))}

            {/* Axes */}
            <line x1={toX(0)} y1={toY(0)} x2={toX(maxWorldX)} y2={toY(0)} stroke="#475569" strokeWidth="2" />
            <line x1={toX(0)} y1={toY(0)} x2={toX(0)} y2={toY(maxWorldY)} stroke="#475569" strokeWidth="2" />

            {/* Full predicted arc */}
            <polyline
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.5"
              strokeDasharray="6 5"
              points={pathPoints}
            />

            {/* Peak height guide */}
            <line
              x1={toX(peakX)}
              y1={toY(0)}
              x2={toX(peakX)}
              y2={toY(metrics.maxHeight)}
              stroke="#D97706"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <circle cx={toX(peakX)} cy={toY(metrics.maxHeight)} r="4.5" fill="#D97706" />
            <text
              x={toX(peakX)}
              y={toY(metrics.maxHeight) - 10}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#B45309"
              fontFamily="IBM Plex Mono, monospace"
            >
              H = {metrics.maxHeight.toFixed(1)}m
            </text>

            {/* Range endpoint marker */}
            <circle cx={toX(metrics.range)} cy={toY(0)} r="4.5" fill="#059669" />

            {/* Animated Sphere */}
            <circle cx={toX(currentX)} cy={toY(currentY)} r="8.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.5" />
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>الزمن الحالي: <strong className="formula-ltr text-slate-900">{elapsed.toFixed(2)} s</strong></span>
          <span>الموقع: <strong className="formula-ltr text-slate-900">x={currentX.toFixed(1)}m , y={currentY.toFixed(1)}m</strong></span>
        </div>
      </div>

      {/* Control Deck */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">معاملات الإطلاق</h3>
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
                <label htmlFor="proj-speed" className="font-medium text-slate-700">السرعة الابتدائية (v₀)</label>
                <span className="formula-ltr font-semibold text-sky-700">{speed} m/s</span>
              </div>
              <input
                id="proj-speed"
                type="range"
                min={10}
                max={32}
                step={1}
                value={speed}
                onChange={(e) => handleParamChange(setSpeed, Number(e.target.value))}
                className="madar-slider"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label htmlFor="proj-angle" className="font-medium text-slate-700">زاوية الإطلاق (θ)</label>
                <span className="formula-ltr font-semibold text-sky-700">{angle}°</span>
              </div>
              <input
                id="proj-angle"
                type="range"
                min={15}
                max={80}
                step={5}
                value={angle}
                onChange={(e) => handleParamChange(setAngle, Number(e.target.value))}
                className="madar-slider"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[30, 45, 60].map((presetAngle) => (
              <button
                key={presetAngle}
                type="button"
                onClick={() => handleParamChange(setAngle, presetAngle)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  angle === presetAngle
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                زاوية {presetAngle}°
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">أقصى ارتفاع (H)</span>
            <span className="formula-ltr font-bold text-amber-700">{metrics.maxHeight.toFixed(1)} m</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">المدى الأفقي (R)</span>
            <span className="formula-ltr font-bold text-emerald-700">{metrics.range.toFixed(1)} m</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">زمن التحليق (T)</span>
            <span className="formula-ltr font-bold text-slate-900">{metrics.flightTime.toFixed(2)} s</span>
          </div>
        </div>
      </div>
    </div>
  );
}
