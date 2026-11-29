import React, { useMemo, useState } from 'react';
import { BookOpen, BookPlus, Check, Copy, Edit3, KeyRound, Plus, Search, UserPlus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getReadingStatusFromAccuracy } from '../../services/assessmentEngine';
import { Classroom, GradeLevel, LanguageCode } from '../../types';
import { AccuracyTrendChart } from '../shared/AccuracyTrendChart';
import { CustomPassageModal } from '../shared/CustomPassageModal';
import { StatusIndicator } from '../shared/StatusIndicator';

export const ClassManagement: React.FC = () => {
  const {
    classes,
    students,
    assessments,
    passages,
    selectedClassId,
    openClassDetail,
    openStudentProfile,
    openAssessmentReport,
    addClassroom,
    updateClassroom,
    addStudent,
    settings,
  } = useApp();

  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');

  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<Classroom | null>(null);
  const [classNameInput, setClassNameInput] = useState('');
  const [classGradeInput, setClassGradeInput] = useState<GradeLevel>(2);
  const [classSectionInput, setClassSectionInput] = useState('A');
  const [classTeacherInput, setClassTeacherInput] = useState(settings.teacherName);
  const [classError, setClassError] = useState('');

  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newGuardianName, setNewGuardianName] = useState('');
  const [studentFormError, setStudentFormError] = useState('');

  const [passageLangFilter, setPassageLangFilter] = useState<'all' | LanguageCode>('all');
  const [showCustomPassageModal, setShowCustomPassageModal] = useState(false);

  const filteredClasses = useMemo(() => {
    return classes.filter((c) => {
      const matchesGrade = gradeFilter === 'all' || c.grade === Number(gradeFilter);
      const matchesSearch =
        !searchQuery.trim() ||
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.teacherName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesGrade && matchesSearch;
    });
  }, [classes, gradeFilter, searchQuery]);

  const activeClass =
    classes.find((c) => c.id === selectedClassId) || filteredClasses[0] || classes[0] || null;

  const classStats = useMemo(() => {
    const map = new Map<
      string,
      { studentCount: number; avgAccuracy: number | null; assessedCount: number }
    >();
    classes.forEach((cls) => {
      const clsStudents = students.filter((s) => s.classId === cls.id);
      const clsAssessments = assessments.filter((a) => a.classId === cls.id);
      const latestMap = new Map<string, number>();
      [...clsAssessments]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .forEach((a) => {
          if (!latestMap.has(a.studentId)) latestMap.set(a.studentId, a.accuracy);
        });
      const vals = Array.from(latestMap.values());
      const avg =
        vals.length > 0 ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null;
      map.set(cls.id, {
        studentCount: clsStudents.length,
        avgAccuracy: avg,
        assessedCount: vals.length,
      });
    });
    return map;
  }, [classes, students, assessments]);

  const activeClassDetails = useMemo(() => {
    if (!activeClass) return null;
    const clsStudents = students.filter((s) => s.classId === activeClass.id);
    const clsAssessments = [...assessments]
      .filter((a) => a.classId === activeClass.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const latestByStudent = new Map<string, (typeof assessments)[number]>();
    clsAssessments.forEach((a) => {
      if (!latestByStudent.has(a.studentId)) latestByStudent.set(a.studentId, a);
    });

    const needingAttention = clsStudents
      .map((s) => ({ student: s, latest: latestByStudent.get(s.id) ?? null }))
      .filter((p) => p.latest && p.latest.accuracy < 75);

    const chartPoints = [...clsAssessments]
      .reverse()
      .slice(-8)
      .map((a) => ({
        label: new Date(a.date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        value: a.accuracy,
      }));

    return {
      students: clsStudents,
      assessments: clsAssessments,
      latestByStudent,
      needingAttention,
      chartPoints,
    };
  }, [activeClass, students, assessments]);

  const openCreateModal = () => {
    setEditingClass(null);
    setClassNameInput('');
    setClassGradeInput(2);
    setClassSectionInput('A');
    setClassTeacherInput(settings.teacherName);
    setClassError('');
    setShowClassModal(true);
  };

  const openEditModal = (cls: Classroom) => {
    setEditingClass(cls);
    setClassNameInput(cls.name);
    setClassGradeInput(cls.grade);
    setClassSectionInput(cls.section);
    setClassTeacherInput(cls.teacherName);
    setClassError('');
    setShowClassModal(true);
  };

  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classNameInput.trim()) {
      setClassError('Please enter a class name (e.g., Class 4-A).');
      return;
    }
    if (editingClass) {
      updateClassroom({
        ...editingClass,
        name: classNameInput.trim(),
        grade: classGradeInput,
        section: classSectionInput.trim() || 'A',
        teacherName: classTeacherInput.trim() || settings.teacherName,
      });
    } else {
      const created = addClassroom({
        name: classNameInput.trim(),
        grade: classGradeInput,
        section: classSectionInput.trim() || 'A',
        teacherName: classTeacherInput.trim() || settings.teacherName,
        academicYear: '2026-27',
      });
      openClassDetail(created.id);
    }
    setShowClassModal(false);
  };

  const handleQuickAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    if (!newStudentName.trim()) {
      setStudentFormError('Student name is required.');
      return;
    }
    const code = `RS-${activeClass.grade}${Math.floor(10 + Math.random() * 89)}`;
    addStudent({
      studentCode: code,
      name: newStudentName.trim(),
      grade: activeClass.grade,
      classId: activeClass.id,
      preferredLanguage: settings.defaultAssessmentLanguage,
      guardianName: newGuardianName.trim() || 'Parent / Guardian',
    });
    setNewStudentName('');
    setNewGuardianName('');
    setStudentFormError('');
    setShowAddStudent(false);
  };

  const getLangName = (code: string) =>
    SUPPORTED_LANGUAGES.find((l) => l.code === code)?.name ?? code;

  const handleCopyClassCode = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  const toggleClassPassage = (cls: Classroom, passageId: string) => {
    const current = new Set(cls.assignedPassageIds || []);
    if (current.has(passageId)) current.delete(passageId);
    else current.add(passageId);
    updateClassroom({
      ...cls,
      assignedPassageIds: Array.from(current),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-white">
            Class Management
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Manage Grades 1–5 classrooms, roster assignments, and classroom reading performance.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Class</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search classes or teachers..."
            aria-label="Search classes"
            className="w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-[#172033] dark:text-white placeholder:text-[#64748B]/70 focus:border-[#0D9488] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 p-1 overflow-x-auto">
          {['all', '1', '2', '3', '4', '5'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gradeFilter === g
                  ? 'bg-white dark:bg-slate-700 text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              {g === 'all' ? 'All Grades' : `Grade ${g}`}
            </button>
          ))}
        </div>
      </div>

      {filteredClasses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            No classes match your filter.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-3 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
          >
            Create First Class
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredClasses.map((cls) => {
            const st = classStats.get(cls.id);
            const isSelected = activeClass?.id === cls.id;
            return (
              <div
                key={cls.id}
                onClick={() => openClassDetail(cls.id)}
                className={`rounded-2xl border p-5 transition-colors cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
                  isSelected
                    ? 'border-[#0D9488] bg-white dark:bg-slate-900 ring-1 ring-[#0D9488]'
                    : 'border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#64748B]/40 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400">
                      Grade {cls.grade} · Section {cls.section}
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-[#172033] dark:text-white">
                      {cls.name}
                    </h2>
                    {cls.classCode && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#CCFBF1]/60 dark:bg-teal-950/60 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#0F766E] dark:text-teal-300">
                        <KeyRound className="h-3 w-3 text-[#0D9488]" aria-hidden="true" />
                        <span>Code: {cls.classCode}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditModal(cls);
                    }}
                    aria-label={`Edit ${cls.name}`}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-slate-200 cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E8EDF2] dark:border-slate-800 pt-3">
                  <div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400">Students</div>
                    <div className="font-mono-num text-lg font-semibold text-[#172033] dark:text-white">
                      {st?.studentCount ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400">Avg Accuracy</div>
                    <div className="font-mono-num text-lg font-semibold text-[#0D9488] dark:text-teal-400">
                      {st?.avgAccuracy !== null && st?.avgAccuracy !== undefined
                        ? `${st.avgAccuracy}%`
                        : '—'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeClass && activeClassDetails && (
        <div className="space-y-6 rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-col gap-4 border-b border-[#E8EDF2] dark:border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs text-[#64748B] dark:text-slate-400">
                Grade {activeClass.grade} · {activeClass.teacherName} · {activeClass.academicYear}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3">
                <h2 className="font-display text-xl font-semibold text-[#172033] dark:text-white">
                  {activeClass.name} Overview
                </h2>
                {activeClass.classCode && (
                  <button
                    type="button"
                    onClick={() => handleCopyClassCode(activeClass.classCode!)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-2.5 py-1 font-mono-num text-xs font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-[#CCFBF1]/50 cursor-pointer"
                    title="Share this Class Code with students to log in"
                  >
                    {copiedCode === activeClass.classCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                        <span>Copied {activeClass.classCode}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Class Code: {activeClass.classCode}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddStudent((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="h-4 w-4 text-[#0D9488] dark:text-teal-400" aria-hidden="true" />
              <span>Add Student to Class</span>
            </button>
          </div>

          {/* Assigned Reading Passages for Student Portal */}
          <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#172033] dark:text-slate-200">
                  <BookOpen className="h-4 w-4 text-[#0D9488] dark:text-teal-400" />
                  <span>Assigned Stories for Student Zone ({activeClass.assignedPassageIds?.length || 0} selected)</span>
                </div>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Students logging in with {activeClass.classCode || 'this class code'} see these stories first
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={passageLangFilter}
                  onChange={(e) => setPassageLangFilter(e.target.value as 'all' | LanguageCode)}
                  aria-label="Filter assigned passages by language"
                  className="rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
                >
                  <option value="all">All Languages ({passages.length})</option>
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowCustomPassageModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Custom Phrase</span>
                </button>
              </div>
            </div>
            <div className="mt-2.5 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {passages
                .filter((p) => passageLangFilter === 'all' || p.language === passageLangFilter)
                .map((p) => {
                  const selected = (activeClass.assignedPassageIds || []).includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleClassPassage(activeClass, p.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#0D9488] bg-[#0D9488] text-white'
                          : 'border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-300 hover:border-[#0D9488]/60'
                      }`}
                    >
                      {p.isCustom && (
                        <span
                          className={`mr-1 rounded px-1 py-0.5 text-[10px] font-semibold ${
                            selected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#CCFBF1] dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300'
                          }`}
                        >
                          Custom
                        </span>
                      )}
                      <span className="font-indic">{p.title}</span>
                      <span className="ml-1 opacity-70">· G{p.grade}</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {showAddStudent && (
            <form
              onSubmit={handleQuickAddStudent}
              className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Student Name
                  </label>
                  <input
                    type="text"
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="e.g., Kiran Verma"
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    value={newGuardianName}
                    onChange={(e) => setNewGuardianName(e.target.value)}
                    placeholder="e.g., Rajesh Verma"
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                  >
                    Save Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddStudent(false)}
                    className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#64748B] dark:text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              {studentFormError && (
                <p className="mt-2 text-xs text-[#EF4444] dark:text-rose-400">{studentFormError}</p>
              )}
            </form>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h3 className="mb-3 text-sm font-semibold text-[#172033] dark:text-white">
                Classroom Reading Performance
              </h3>
              <AccuracyTrendChart
                data={activeClassDetails.chartPoints}
                height={200}
                primaryLabel="Accuracy"
              />
            </div>

            <div className="lg:col-span-5">
              <h3 className="mb-3 text-sm font-semibold text-[#172033] dark:text-white">
                Students Requiring Attention ({activeClassDetails.needingAttention.length})
              </h3>
              {activeClassDetails.needingAttention.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/40 p-4 text-xs text-[#64748B] dark:text-slate-400">
                  No students below 75% accuracy in this class.
                </p>
              ) : (
                <div className="divide-y divide-[#E8EDF2] dark:divide-slate-800 rounded-xl border border-[#E8EDF2] dark:border-slate-800">
                  {activeClassDetails.needingAttention.map(({ student, latest }) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => openStudentProfile(student.id)}
                        className="font-medium text-[#172033] dark:text-white hover:text-[#0D9488] dark:hover:text-teal-400 cursor-pointer"
                      >
                        {student.name}
                      </button>
                      <span className="font-mono-num text-xs font-semibold text-[#EF4444] dark:text-rose-400">
                        {latest?.accuracy}% · {latest?.cwpm} CWPM
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-[#172033] dark:text-white">
              Class Reading Heatmap Snapshot
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {activeClassDetails.students.map((stu) => {
                const latest = activeClassDetails.latestByStudent.get(stu.id);
                const status = getReadingStatusFromAccuracy(latest?.accuracy ?? null);
                const cellStyle =
                  status === 'On Track'
                    ? 'border-[#16A34A]/25 dark:border-emerald-900/60 bg-[#DCFCE7]/50 dark:bg-emerald-950/30'
                    : status === 'Needs Practice'
                      ? 'border-[#F59E0B]/30 dark:border-amber-900/60 bg-[#FEF3C7]/60 dark:bg-amber-950/30'
                      : status === 'Needs Attention'
                        ? 'border-[#EF4444]/25 dark:border-rose-900/60 bg-[#FEE2E2]/55 dark:bg-rose-950/30'
                        : 'border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40';
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => openStudentProfile(stu.id)}
                    className={`rounded-xl border p-3 text-left transition-colors hover:border-[#64748B]/50 cursor-pointer ${cellStyle}`}
                  >
                    <div className="truncate text-xs font-semibold text-[#172033] dark:text-white">
                      {stu.name}
                    </div>
                    <div className="mt-1 font-mono-num text-sm font-semibold text-[#172033] dark:text-white">
                      {latest ? `${latest.accuracy}%` : '—'}
                    </div>
                    <div className="mt-1">
                      <StatusIndicator status={status} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#172033] dark:text-white">
                Class Roster ({activeClassDetails.students.length})
              </h3>
              <div className="overflow-x-auto rounded-xl border border-[#E8EDF2] dark:border-slate-800">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8FAFC] dark:bg-slate-800/60 text-xs text-[#64748B] dark:text-slate-400">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">Student</th>
                      <th className="px-3.5 py-2.5 font-medium">Language</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Accuracy</th>
                      <th className="px-3.5 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                    {activeClassDetails.students.map((stu) => {
                      const latest = activeClassDetails.latestByStudent.get(stu.id);
                      return (
                        <tr
                          key={stu.id}
                          onClick={() => openStudentProfile(stu.id)}
                          className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <td className="px-3.5 py-2.5 font-medium text-[#172033] dark:text-white">
                            {stu.name}
                          </td>
                          <td className="px-3.5 py-2.5 text-xs text-[#64748B] dark:text-slate-400">
                            {getLangName(stu.preferredLanguage)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono-num text-[#172033] dark:text-white">
                            {latest ? `${latest.accuracy}%` : '—'}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusIndicator
                              status={getReadingStatusFromAccuracy(latest?.accuracy ?? null)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#172033] dark:text-white">
                Class Assessment History ({activeClassDetails.assessments.length})
              </h3>
              <div className="overflow-x-auto rounded-xl border border-[#E8EDF2] dark:border-slate-800">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8FAFC] dark:bg-slate-800/60 text-xs text-[#64748B] dark:text-slate-400">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">Student</th>
                      <th className="px-3.5 py-2.5 font-medium">Passage</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                    {activeClassDetails.assessments.slice(0, 8).map((a) => {
                      const stu = students.find((s) => s.id === a.studentId);
                      return (
                        <tr
                          key={a.id}
                          onClick={() => openAssessmentReport(a.id)}
                          className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <td className="px-3.5 py-2.5 font-medium text-[#172033] dark:text-white">
                            {stu?.name ?? 'Student'}
                          </td>
                          <td className="px-3.5 py-2.5 font-indic text-xs text-[#64748B] dark:text-slate-400">
                            {a.passageTitle}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono-num font-medium text-[#172033] dark:text-white">
                            {a.accuracy}% · {a.cwpm} CWPM
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {showClassModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
                {editingClass ? 'Edit Class' : 'Create New Class'}
              </h2>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                  Class Name
                </label>
                <input
                  type="text"
                  value={classNameInput}
                  onChange={(e) => setClassNameInput(e.target.value)}
                  placeholder="e.g., Class 4-A"
                  className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Grade (1–5)
                  </label>
                  <select
                    value={classGradeInput}
                    onChange={(e) =>
                      setClassGradeInput(Number(e.target.value) as GradeLevel)
                    }
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5].map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Section
                  </label>
                  <input
                    type="text"
                    value={classSectionInput}
                    onChange={(e) => setClassSectionInput(e.target.value)}
                    placeholder="A"
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                  Assigned Teacher
                </label>
                <input
                  type="text"
                  value={classTeacherInput}
                  onChange={(e) => setClassTeacherInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              {classError && <p className="text-xs text-[#EF4444] dark:text-rose-400">{classError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                >
                  {editingClass ? 'Save Changes' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <CustomPassageModal
        isOpen={showCustomPassageModal}
        initialLanguage={
          passageLangFilter === 'all' ? settings.defaultAssessmentLanguage : passageLangFilter
        }
        initialGrade={activeClass?.grade || 2}
        roleMode="teacher"
        onClose={() => setShowCustomPassageModal(false)}
        onSaved={(saved) => {
          if (activeClass) {
            toggleClassPassage(activeClass, saved.id);
          }
          setPassageLangFilter(saved.language);
        }}
      />
    </div>
  );
};
