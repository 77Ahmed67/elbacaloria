import { useMemo, useState } from 'react';
import { SUBJECTS, SUBJECT_MAP, TRACK_MAP } from '../data/lessons';
import type { SubjectId } from '../types/lesson';
import { TeacherPanel } from './TeacherPanel';
import { WhiteboardClassroom } from './WhiteboardClassroom';

export function TeacherRoomView() {
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('arabic');
  const [roomMode, setRoomMode] = useState<'whiteboard' | 'chat'>('whiteboard');
  const subject = SUBJECT_MAP[selectedSubjectId];

  const allUnitLessons = useMemo(
    () =>
      subject.units.flatMap((u) =>
        u.lessons.map((l) => ({
          ...l,
          unitTitle: u.title,
        }))
      ),
    [subject]
  );

  const [selectedLessonId, setSelectedLessonId] = useState<string>(allUnitLessons[0]?.id ?? '');

  const currentLesson =
    allUnitLessons.find((l) => l.id === selectedLessonId) ?? allUnitLessons[0];

  const handleSubjectChange = (nextId: SubjectId) => {
    setSelectedSubjectId(nextId);
    const first = SUBJECT_MAP[nextId].units[0]?.lessons[0];
    if (first) setSelectedLessonId(first.id);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">المعلم التفاعلي</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            اختار المادة والدرس، والأستاذ يبدأ يشرحلك بالصوت على سبورة فاضية جزء بجزء ويسألك وتجاوب بصوتك.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/60 p-1">
          <button
            type="button"
            onClick={() => setRoomMode('whiteboard')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              roomMode === 'whiteboard' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            السبورة بالصوت
          </button>
          <button
            type="button"
            onClick={() => setRoomMode('chat')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              roomMode === 'chat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            محادثة حرة
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Curriculum picker sidebar */}
        <aside className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div>
            <label htmlFor="teacher-subject-select" className="mb-1.5 block text-xs font-bold text-slate-700">
              المادة الدراسية
            </label>
            <select
              id="teacher-subject-select"
              value={selectedSubjectId}
              onChange={(e) => handleSubjectChange(e.target.value as SubjectId)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.trackLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-[460px] space-y-4 overflow-y-auto pl-1">
            {subject.units.map((unit) => (
              <div key={unit.title}>
                <h2 className="mb-2 text-xs font-bold text-slate-500">{unit.title}</h2>
                <div className="space-y-1.5">
                  {unit.lessons.map((lesson) => {
                    const active = currentLesson?.id === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setSelectedLessonId(lesson.id)}
                        className={`block w-full cursor-pointer rounded-lg border px-3 py-2.5 text-right text-xs font-semibold leading-5 transition-colors ${
                          active
                            ? 'border-sky-300 bg-sky-50 text-sky-900'
                            : 'border-transparent bg-slate-50 text-slate-700 hover:border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {lesson.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Active Classroom Surface */}
        <div className="lg:col-span-8">
          {currentLesson && roomMode === 'whiteboard' && (
            <WhiteboardClassroom
              lessonKey={`room-wb-${currentLesson.id}`}
              subjectName={subject.name}
              trackName={TRACK_MAP[subject.track]?.name}
              unitTitle={currentLesson.unitTitle}
              lessonTitle={currentLesson.title}
              lessonSummary={currentLesson.summary}
            />
          )}

          {currentLesson && roomMode === 'chat' && (
            <TeacherPanel
              contextKey={`room-${currentLesson.id}`}
              subjectName={subject.name}
              trackName={TRACK_MAP[subject.track]?.name}
              unitTitle={currentLesson.unitTitle}
              lessonTitle={currentLesson.title}
              lessonSummary={currentLesson.summary}
            />
          )}
        </div>
      </div>
    </section>
  );
}
