import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import {
  HERO_IMAGE,
  INITIAL_LESSONS,
  SUBJECTS,
  SUBJECT_MAP,
  TRACKS,
  TRACK_MAP,
} from './data/lessons';
import type { AppView, CurriculumTerm, Lesson, TrackId } from './types/lesson';
import { Header } from './components/Header';
import { LessonCover } from './components/LessonCover';
import { LessonViewer } from './components/LessonViewer';
import { LabView } from './components/LabView';
import { CreateLessonView } from './components/CreateLessonView';
import { TeacherRoomView } from './components/TeacherRoomView';

const STORAGE_KEYS = {
  customLessons: 'madar_custom_lessons_v1',
  completed: 'madar_completed_v1',
  bookmarks: 'madar_bookmarks_v1',
  notes: 'madar_notes_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [autoStartTeacher, setAutoStartTeacher] = useState(false);

  const [trackFilter, setTrackFilter] = useState<'all' | TrackId>('all');
  const [termFilter, setTermFilter] = useState<'all' | 'term1' | 'term2'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSubjectIds, setExpandedSubjectIds] = useState<string[]>([
    'arabic',
    'physics',
    'programming',
  ]);
  const [myTab, setMyTab] = useState<'bookmarked' | 'completed' | 'custom'>('bookmarked');

  const [customLessons, setCustomLessons] = useState<Lesson[]>(() =>
    readJson<Lesson[]>(STORAGE_KEYS.customLessons, [])
  );
  const [completedIds, setCompletedIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.completed, [])
  );
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.bookmarks, [])
  );
  const [notesMap, setNotesMap] = useState<Record<string, string>>(() =>
    readJson<Record<string, string>>(STORAGE_KEYS.notes, {})
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.customLessons, JSON.stringify(customLessons));
    } catch {
      // ignore
    }
  }, [customLessons]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.completed, JSON.stringify(completedIds));
    } catch {
      // ignore
    }
  }, [completedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarkedIds));
    } catch {
      // ignore
    }
  }, [bookmarkedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notesMap));
    } catch {
      // ignore
    }
  }, [notesMap]);

  const allLessons = useMemo(() => [...customLessons, ...INITIAL_LESSONS], [customLessons]);

  const termMatches = (term?: CurriculumTerm) => {
    if (termFilter === 'all') return true;
    if (!term || term === 'full') return true;
    return term === termFilter;
  };

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SUBJECTS.filter((s) => {
      if (trackFilter !== 'all' && s.track !== trackFilter) return false;
      const unitsInTerm = s.units.filter((u) => termMatches(u.term));
      if (unitsInTerm.length === 0) return false;
      if (!q) return true;
      const inSubject = s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
      const inUnits = unitsInTerm.some(
        (u) =>
          u.title.toLowerCase().includes(q) ||
          u.lessons.some(
            (l) => l.title.toLowerCase().includes(q) || l.summary.toLowerCase().includes(q)
          )
      );
      return inSubject || inUnits;
    });
  }, [trackFilter, termFilter, searchQuery]);

  const totalUnitsCount = useMemo(
    () => SUBJECTS.reduce((sum, s) => sum + s.units.length, 0),
    []
  );

  const coreSubjectCount = SUBJECTS.length;

  const selectedLesson = useMemo(
    () => allLessons.find((l) => l.id === selectedLessonId) ?? null,
    [allLessons, selectedLessonId]
  );

  const selectedIndex = selectedLesson
    ? allLessons.findIndex((l) => l.id === selectedLesson.id)
    : -1;

  const openLesson = (id: string, autoStart = false) => {
    setSelectedLessonId(id);
    setAutoStartTeacher(autoStart);
    setView('lesson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleSubjectAccordion = (id: string) => {
    setExpandedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleComplete = (id: string) => {
    setCompletedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleBookmark = (id: string) => {
    setBookmarkedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const saveNote = (id: string, text: string) => {
    setNotesMap((prev) => ({ ...prev, [id]: text }));
  };

  const handleCreateLesson = (lesson: Lesson) => {
    setCustomLessons((prev) => [lesson, ...prev]);
    setSelectedLessonId(lesson.id);
    setAutoStartTeacher(false);
    setView('lesson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCustom = (id: string) => {
    setCustomLessons((prev) => prev.filter((l) => l.id !== id));
    setCompletedIds((prev) => prev.filter((x) => x !== id));
    setBookmarkedIds((prev) => prev.filter((x) => x !== id));
    setSelectedLessonId(null);
    setView('home');
  };

  const myLessonsList = useMemo(() => {
    if (myTab === 'custom') return customLessons;
    if (myTab === 'completed') return allLessons.filter((l) => completedIds.includes(l.id));
    return allLessons.filter((l) => bookmarkedIds.includes(l.id));
  }, [myTab, customLessons, allLessons, completedIds, bookmarkedIds]);

  const scrollToCurriculum = () => {
    const el = document.getElementById('bac-curriculum');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header activeView={view} onNavigate={handleNavigate} />

      <main className="flex-1">
        {/* HOME VIEW — FULL 2ND BACCALAUREATE CURRICULUM */}
        {view === 'home' && (
          <>
            <section className="border-b border-slate-200 bg-white">
              <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
                <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
                  <div className="flex flex-col justify-center lg:col-span-6">
                    <p className="mb-3 text-sm font-semibold text-sky-700">
                      منهج الصف الثاني بكالوريا مصري — كامل
                    </p>
                    <h1 className="max-w-xl text-3xl font-extrabold leading-[1.25] text-slate-900 sm:text-4xl lg:text-[2.7rem]">
                      مدرس يشرحلك المنهج كله وتتفاعل معاه في أي وقت
                    </h1>
                    <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600">
                      كل مواد تانية بكالوريا بمساراتها الأربعة في مكان واحد. اختار أي درس، والأستاذ يبدأ يشرحلك بالصوت على سبورة فاضية جزء بجزء، يديك مثال، ويسألك وتجاوب بصوتك لحد ما تخلص الدرس كله.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleNavigate('teacher')}
                        className="cursor-pointer rounded-lg bg-sky-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
                      >
                        افتح السبورة وابدأ بالصوت
                      </button>
                      <button
                        type="button"
                        onClick={scrollToCurriculum}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-slate-700 transition-colors hover:text-sky-700 whitespace-nowrap"
                      >
                        تصفّح المنهج كاملًا
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="h-full min-h-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      {!heroImgFailed ? (
                        <img
                          src={HERO_IMAGE}
                          alt="مكتب دراسة حديث مع مجسمات هندسية ومنشور زجاجي ودفتر مفتوح"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-100 to-sky-50 p-10 text-center">
                          <span className="font-display text-2xl font-bold text-slate-700">مَدار لتانية بكالوريا</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4-column summary strip */}
                <div className="mt-10 grid grid-cols-2 gap-6 border-t border-slate-200 pt-7 sm:grid-cols-4">
                  <div>
                    <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                      {coreSubjectCount}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">مادة دراسية لكل المسارات</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                      {allLessons.length}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">درس ووحدة جاهزة للشرح</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                      {totalUnitsCount}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">وحدة وفصل دراسي</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-extrabold text-sky-700 tabular-nums">
                      {completedIds.length}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">درس مكتمل لديك</div>
                  </div>
                </div>
              </div>
            </section>

            {/* COMPLETE CURRICULUM BY TRACK */}
            <section id="bac-curriculum" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
              <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    منهج الصف الثاني بكالوريا الكامل
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    اختر مسارك أو ابحث عن أي وحدة أو درس، ثم اضغط "اشرحلي يا أستاذ" لبدء الحصة التفاعلية مباشرةً.
                  </p>
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن درس أو مادة أو وحدة..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>

              {/* Track Segmented Controls */}
              <div className="mb-4 flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1">
                <button
                  type="button"
                  onClick={() => setTrackFilter('all')}
                  className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    trackFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  جميع المسارات
                </button>
                {TRACKS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTrackFilter(t.id)}
                    className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      trackFilter === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>

              {/* Term filter + Expand/Collapse controls */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                  {([
                    { id: 'all', label: 'الترمين معًا' },
                    { id: 'term1', label: 'الترم الأول' },
                    { id: 'term2', label: 'الترم الثاني' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTermFilter(opt.id)}
                      className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        termFilter === opt.id
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <span className="text-slate-500 tabular-nums">
                    المعروض: {filteredSubjects.length} مادة
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSubjectIds((prev) =>
                        prev.length >= filteredSubjects.length
                          ? []
                          : filteredSubjects.map((s) => s.id)
                      )
                    }
                    className="cursor-pointer font-semibold text-sky-700 hover:underline whitespace-nowrap"
                  >
                    {expandedSubjectIds.length >= filteredSubjects.length && filteredSubjects.length > 0
                      ? 'طي الكل'
                      : 'توسيع كل المواد'}
                  </button>
                </div>
              </div>

              {/* Subject Accordions with Full Units & Lessons */}
              {filteredSubjects.length > 0 ? (
                <div className="space-y-4">
                  {filteredSubjects.map((subj) => {
                    const q = searchQuery.trim().toLowerCase();
                    const isExpanded = Boolean(q) || expandedSubjectIds.includes(subj.id) || trackFilter !== 'all';
                    const visibleUnits = subj.units.filter((u) => termMatches(u.term));
                    const lessonCount = visibleUnits.reduce((sum, u) => sum + u.lessons.length, 0);
                    const doneInSubj = visibleUnits
                      .flatMap((u) => u.lessons)
                      .filter((l) => completedIds.includes(l.id)).length;

                    return (
                      <div
                        key={subj.id}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                      >
                        <button
                          type="button"
                          onClick={() => toggleSubjectAccordion(subj.id)}
                          className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-right transition-colors hover:bg-slate-50/70"
                        >
                          <div className="min-w-0">
                            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className={`font-semibold ${subj.accentText}`}>{subj.trackLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{visibleUnits.length} وحدات</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{lessonCount} درس</span>
                              {doneInSubj > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-emerald-700 tabular-nums">
                                    مكتمل {doneInSubj}/{lessonCount}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="font-display text-xl font-bold text-slate-900">
                              {subj.name}
                            </h3>
                            <p className="mt-1 text-sm text-slate-600">{subj.description}</p>
                          </div>

                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-5">
                            <div className="space-y-6">
                              {visibleUnits.map((unit) => {
                                const visibleLessons = q
                                  ? unit.lessons.filter(
                                      (l) =>
                                        l.title.toLowerCase().includes(q) ||
                                        l.summary.toLowerCase().includes(q) ||
                                        unit.title.toLowerCase().includes(q) ||
                                        subj.name.toLowerCase().includes(q)
                                    )
                                  : unit.lessons;
                                if (visibleLessons.length === 0) return null;

                                return (
                                  <div key={unit.title}>
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                      <h4 className="text-sm font-bold text-slate-800">
                                        {unit.title}
                                      </h4>
                                      <span className="text-xs text-slate-500 tabular-nums">
                                        {visibleLessons.length} دروس
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                      {visibleLessons.map((item) => {
                                        const done = completedIds.includes(item.id);
                                        const saved = bookmarkedIds.includes(item.id);
                                        return (
                                          <div
                                            key={item.id}
                                            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-300"
                                          >
                                            <div>
                                              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                                                <div className="flex items-center gap-2">
                                                  <span className="tabular-nums">{item.durationMinutes} دقيقة</span>
                                                  {item.simulation && (
                                                    <>
                                                      <span aria-hidden="true">·</span>
                                                      <span className="font-medium text-sky-700">محاكاة تفاعلية</span>
                                                    </>
                                                  )}
                                                  {done && (
                                                    <>
                                                      <span aria-hidden="true">·</span>
                                                      <span className="font-semibold text-emerald-700">مكتمل ✓</span>
                                                    </>
                                                  )}
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() => toggleBookmark(item.id)}
                                                  aria-label={saved ? 'إزالة من المحفوظات' : 'حفظ الدرس'}
                                                  className={`cursor-pointer transition-colors ${
                                                    saved ? 'text-sky-600' : 'text-slate-400 hover:text-slate-700'
                                                  }`}
                                                >
                                                  <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                                                </button>
                                              </div>

                                              <button
                                                type="button"
                                                onClick={() => openLesson(item.id, false)}
                                                className="cursor-pointer text-right font-display text-base font-bold leading-snug text-slate-900 hover:text-sky-700"
                                              >
                                                {item.title}
                                              </button>
                                              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                                {item.summary}
                                              </p>
                                            </div>

                                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                                              <button
                                                type="button"
                                                onClick={() => openLesson(item.id, true)}
                                                className="cursor-pointer rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
                                              >
                                                اشرحلي يا أستاذ
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => openLesson(item.id, false)}
                                                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                              >
                                                افتح الدرس
                                              </button>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                  <p className="text-base font-semibold text-slate-800">لا توجد دروس مطابقة لبحثك.</p>
                  <button
                    type="button"
                    onClick={() => { setSearchQuery(''); setTrackFilter('all'); setTermFilter('all'); }}
                    className="mt-4 cursor-pointer text-sm font-semibold text-sky-700 hover:underline"
                  >
                    عرض المنهج كاملًا
                  </button>
                </div>
              )}

              {/* Featured Interactive Simulators Strip */}
              <div className="mt-14 border-t border-slate-200 pt-10">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">دروس مدعومة بمحاكيات مرئية</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      عدّل القيم بنفسك وشاهد القانون يتحرك أمامك مباشرةً.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigate('lab')}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap"
                  >
                    كل المحاكيات
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {INITIAL_LESSONS.filter((l) => Boolean(l.simulation)).slice(0, 3).map((lesson) => {
                    const subj = SUBJECT_MAP[lesson.subject];
                    return (
                      <article
                        key={lesson.id}
                        className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
                      >
                        <button type="button" onClick={() => openLesson(lesson.id, false)} className="block w-full cursor-pointer">
                          <LessonCover lesson={lesson} className="aspect-[4/3]" />
                        </button>
                        <div className="p-5">
                          <div className="mb-1.5 text-xs text-slate-500">
                            <span className={`font-semibold ${subj.accentText}`}>{subj.name}</span>
                            <span className="mx-2" aria-hidden="true">·</span>
                            <span className="tabular-nums">{lesson.durationMinutes} دقيقة</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openLesson(lesson.id, false)}
                            className="cursor-pointer text-right font-display text-base font-bold text-slate-900 group-hover:text-sky-700"
                          >
                            {lesson.title}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        )}

        {/* LIVE INTERACTIVE TEACHER ROOM */}
        {view === 'teacher' && <TeacherRoomView />}

        {/* INTERACTIVE LAB */}
        {view === 'lab' && <LabView />}

        {/* MY LESSONS / PROGRESS */}
        {view === 'my-lessons' && (
          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold text-slate-900">دروسي وتقدمي</h1>
                <p className="mt-2 text-sm text-slate-600">
                  كل الدروس المحفوظة والمكتملة وملاحظاتك ومحادثاتك مع الأستاذ محفوظة على هذا الجهاز.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleNavigate('create')}
                className="cursor-pointer rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 whitespace-nowrap"
              >
                إضافة درس جديد
              </button>
            </div>

            <div className="mb-8 inline-flex rounded-xl bg-slate-200/60 p-1">
              <button
                type="button"
                onClick={() => setMyTab('bookmarked')}
                className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  myTab === 'bookmarked' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                المحفوظة ({bookmarkedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setMyTab('completed')}
                className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  myTab === 'completed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                المكتملة ({completedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setMyTab('custom')}
                className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  myTab === 'custom' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                الدروس التي أنشأتها ({customLessons.length})
              </button>
            </div>

            {myLessonsList.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {myLessonsList.map((lesson) => {
                  const subj = SUBJECT_MAP[lesson.subject] ?? SUBJECT_MAP.biology;
                  const track = lesson.track ? TRACK_MAP[lesson.track] : undefined;
                  return (
                    <article key={lesson.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                      <div>
                        <div className="mb-1.5 flex items-center gap-2 text-xs text-slate-500">
                          <span className={`font-semibold ${subj.accentText}`}>{subj.name}</span>
                          {track && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{track.name}</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openLesson(lesson.id, false)}
                          className="cursor-pointer text-right font-display text-base font-bold text-slate-900 hover:text-sky-700"
                        >
                          {lesson.title}
                        </button>
                        {notesMap[lesson.id] && (
                          <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                            ملاحظة: {notesMap[lesson.id]}
                          </p>
                        )}
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => openLesson(lesson.id, true)}
                          className="cursor-pointer text-xs font-semibold text-sky-700 hover:text-sky-800"
                        >
                          استكمل مع الأستاذ ←
                        </button>
                        {completedIds.includes(lesson.id) && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            مكتمل
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                <p className="text-sm font-medium text-slate-600">
                  {myTab === 'bookmarked'
                    ? 'لم تحفظ أي درس بعد.'
                    : myTab === 'completed'
                    ? 'لم تحدد أي درس كمكتمل بعد.'
                    : 'لم تنشئ دروسًا خاصة بعد.'}
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate(myTab === 'custom' ? 'create' : 'home')}
                  className="mt-4 cursor-pointer text-sm font-semibold text-sky-700 hover:underline"
                >
                  {myTab === 'custom' ? 'أنشئ أول درس لك' : 'تصفّح المنهج كاملًا'}
                </button>
              </div>
            )}
          </section>
        )}

        {/* SINGLE LESSON VIEWER WITH LIVE TEACHER */}
        {view === 'lesson' && selectedLesson && (
          <LessonViewer
            lesson={selectedLesson}
            isCompleted={completedIds.includes(selectedLesson.id)}
            isBookmarked={bookmarkedIds.includes(selectedLesson.id)}
            note={notesMap[selectedLesson.id] ?? ''}
            autoStartTeacher={autoStartTeacher}
            onAutoStartConsumed={() => setAutoStartTeacher(false)}
            onBack={() => handleNavigate('home')}
            onToggleComplete={toggleComplete}
            onToggleBookmark={toggleBookmark}
            onSaveNote={saveNote}
            onDeleteCustom={handleDeleteCustom}
            prevLesson={selectedIndex > 0 ? allLessons[selectedIndex - 1] : undefined}
            nextLesson={
              selectedIndex >= 0 && selectedIndex < allLessons.length - 1
                ? allLessons[selectedIndex + 1]
                : undefined
            }
            onSelectLesson={(id) => openLesson(id, false)}
          />
        )}

        {/* CREATE LESSON */}
        {view === 'create' && (
          <CreateLessonView
            onSave={handleCreateLesson}
            onCancel={() => handleNavigate('home')}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="font-display text-base font-extrabold text-slate-900">مَدار</div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => handleNavigate('home')} className="cursor-pointer hover:text-slate-900">
              المنهج الكامل
            </button>
            <button type="button" onClick={() => handleNavigate('teacher')} className="cursor-pointer hover:text-slate-900">
              المعلم التفاعلي
            </button>
            <button type="button" onClick={() => handleNavigate('lab')} className="cursor-pointer hover:text-slate-900">
              المختبر التفاعلي
            </button>
            <button type="button" onClick={() => handleNavigate('create')} className="cursor-pointer hover:text-slate-900">
              إنشاء درس
            </button>
          </div>
          <div>جميع الحقوق محفوظة © {new Date().getFullYear()}</div>
        </div>
      </footer>
    </div>
  );
}
