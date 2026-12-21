import type { AppView } from '../types/lesson';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'المنهج الكامل' },
  { id: 'teacher', label: 'المعلم التفاعلي' },
  { id: 'lab', label: 'المختبر التفاعلي' },
  { id: 'my-lessons', label: 'دروسي' },
];

export function Header({ activeView, onNavigate }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="cursor-pointer font-display text-xl font-extrabold tracking-tight text-slate-900 transition-colors hover:text-sky-700 whitespace-nowrap shrink-0"
        >
          مَدار
        </button>

        {/* Zone 2: 4 single-line clean navigation links */}
        <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id || (item.id === 'home' && activeView === 'lesson');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`cursor-pointer border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-sky-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="cursor-pointer rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
        >
          إنشاء درس
        </button>
      </div>

      {/* Compact mobile nav bar */}
      <nav aria-label="التنقل للجوال" className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id || (item.id === 'home' && activeView === 'lesson');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`cursor-pointer py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                isActive ? 'text-sky-700 underline underline-offset-4' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
