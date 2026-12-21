import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { Lesson } from '../types/lesson';
import { SUBJECT_MAP } from '../data/lessons';

interface LessonCoverProps {
  lesson: Lesson;
  className?: string;
}

export function LessonCover({ lesson, className = 'aspect-[4/3]' }: LessonCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const subject = SUBJECT_MAP[lesson.subject] ?? SUBJECT_MAP.biology;

  if (lesson.image && !imgFailed) {
    return (
      <div className={`relative w-full overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={lesson.image}
          alt={lesson.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Bespoke crisp inline SVG artwork for ratio & binary search lessons
  if (lesson.simulation === 'ratio') {
    return (
      <div className={`relative flex w-full items-center justify-center overflow-hidden bg-slate-100/90 p-6 ${className}`}>
        <svg viewBox="0 0 320 220" className="h-full w-full max-w-[290px]" aria-hidden="true">
          <rect x="20" y="28" width="280" height="164" rx="12" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
          <line x1="48" y1="68" x2="272" y2="68" stroke="#F1F5F9" strokeWidth="1" />
          <line x1="48" y1="112" x2="272" y2="112" stroke="#F1F5F9" strokeWidth="1" />
          <line x1="48" y1="156" x2="272" y2="156" stroke="#F1F5F9" strokeWidth="1" />
          {/* Full base bar */}
          <rect x="48" y="54" width="224" height="28" rx="6" fill="#E2E8F0" />
          <rect x="48" y="54" width="168" height="28" rx="6" fill="#0284C7" />
          {/* Comparison bars */}
          <rect x="48" y="100" width="224" height="22" rx="5" fill="#F1F5F9" />
          <rect x="48" y="100" width="112" height="22" rx="5" fill="#38BDF8" />
          <rect x="48" y="138" width="224" height="22" rx="5" fill="#F1F5F9" />
          <rect x="48" y="138" width="56" height="22" rx="5" fill="#0369A1" />
          {/* Tick marks */}
          {[48, 104, 160, 216, 272].map((x) => (
            <line key={x} x1={x} y1="170" x2={x} y2="177" stroke="#94A3B8" strokeWidth="1.5" />
          ))}
        </svg>
      </div>
    );
  }

  if (lesson.simulation === 'binary-search') {
    const boxes = [4, 9, 15, 23, 31, 42, 56];
    return (
      <div className={`relative flex w-full items-center justify-center overflow-hidden bg-slate-100/90 p-6 ${className}`}>
        <svg viewBox="0 0 320 220" className="h-full w-full max-w-[290px]" aria-hidden="true">
          <rect x="16" y="28" width="288" height="164" rx="12" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
          {/* Search range highlight */}
          <rect x="34" y="88" width="252" height="44" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeDasharray="4 3" />
          {boxes.map((num, idx) => {
            const x = 38 + idx * 35;
            const isMid = idx === 3;
            const dimmed = idx < 2;
            return (
              <g key={num} opacity={dimmed ? 0.4 : 1}>
                <rect
                  x={x}
                  y="95"
                  width="30"
                  height="30"
                  rx="6"
                  fill={isMid ? '#0284C7' : '#FFFFFF'}
                  stroke={isMid ? '#0369A1' : '#CBD5E1'}
                  strokeWidth="1.5"
                />
                <text
                  x={x + 15}
                  y="114"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={isMid ? '#FFFFFF' : '#334155'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {num}
                </text>
              </g>
            );
          })}
          {/* Pointer arrow for mid */}
          <path d="M158 64 L158 84 M153 79 L158 85 L163 79" stroke="#0284C7" strokeWidth="2" fill="none" strokeLinecap="round" />
          <text x="158" y="57" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0369A1" fontFamily="IBM Plex Mono, monospace">
            mid
          </text>
          {/* Low / High markers */}
          <line x1="123" y1="142" x2="263" y2="142" stroke="#64748B" strokeWidth="1.5" />
          <circle cx="123" cy="142" r="3" fill="#475569" />
          <circle cx="263" cy="142" r="3" fill="#475569" />
          <text x="123" y="159" textAnchor="middle" fontSize="9.5" fill="#475569" fontFamily="IBM Plex Mono, monospace">low</text>
          <text x="263" y="159" textAnchor="middle" fontSize="9.5" fill="#475569" fontFamily="IBM Plex Mono, monospace">high</text>
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative flex w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 to-sky-50/70 p-6 text-center ${className}`}>
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-sky-700 shadow-xs ring-1 ring-slate-200/80">
        <BookOpen className="h-5 w-5" />
      </div>
      <span className="text-xs font-medium text-slate-600">{subject.name}</span>
      <span className="mt-1 line-clamp-2 max-w-[200px] text-sm font-semibold text-slate-800">{lesson.title}</span>
    </div>
  );
}
