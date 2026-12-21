import { useState } from 'react';
import type { SimulationKind } from '../types/lesson';
import { SimulationHost } from './simulations/SimulationHost';

const LAB_ITEMS: { id: SimulationKind; title: string; subject: string }[] = [
  { id: 'parabola', title: 'القطع المكافئ والدالة التربيعية', subject: 'الرياضيات' },
  { id: 'ohms-law', title: 'قانون أوم والدائرة الكهربائية', subject: 'الفيزياء' },
  { id: 'projectile', title: 'حركة المقذوفات', subject: 'الفيزياء' },
  { id: 'plant-transport', title: 'الخشب واللحاء في النبات', subject: 'العلوم والأحياء' },
  { id: 'ratio', title: 'النسب المئوية والتناسب', subject: 'الرياضيات' },
  { id: 'binary-search', title: 'خوارزمية البحث الثنائي', subject: 'البرمجة' },
];

export function LabView() {
  const [selected, setSelected] = useState<SimulationKind>('parabola');
  const activeMeta = LAB_ITEMS.find((item) => item.id === selected) ?? LAB_ITEMS[0];

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-2xl">
        <h1 className="text-3xl font-extrabold text-slate-900">المختبر التفاعلي</h1>
        <p className="mt-2 text-base leading-relaxed text-slate-600">
          جرّب القوانين والمفاهيم العلمية مباشرةً عبر تعديل المتغيرات ومشاهدة أثرها الفوري على الرسوم والمعادلات.
        </p>
      </div>

      {/* Segmented Simulator Selector */}
      <div className="mb-8 flex flex-wrap gap-2">
        {LAB_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item.id)}
            className={`cursor-pointer rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
              selected === item.id
                ? 'border-sky-600 bg-sky-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold text-sky-700">{activeMeta.subject}</span>
        <span aria-hidden="true">·</span>
        <span>تجربة تفاعلية مباشرة</span>
      </div>

      <SimulationHost kind={selected} />
    </section>
  );
}
