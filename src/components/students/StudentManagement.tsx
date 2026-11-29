import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  MessageSquare,
  Mic,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { getReadingStatusFromAccuracy } from '../../services/assessmentEngine';
import { generatePracticeRecommendation } from '../../services/practiceEngine';
import { GradeLevel, LanguageCode, Student } from '../../types';
import { AccuracyTrendChart } from '../shared/AccuracyTrendChart';
import { StatusIndicator } from '../shared/StatusIndicator';

export const StudentManagement: React.FC = () => {
  const {
    students,
    classes,
    assessments,
    practiceSessions,
    passages,
    selectedStudentId,
    openStudentProfile,
    openAssessmentReport,
    startAssessmentForStudent,
    openParentUpdateForStudent,
    setActiveSection,
    addStudent,
    updateStudent,
    updateStudentLanguage,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [classIdInput, setClassIdInput] = useState(classes[0]?.id ?? '');
  const [guardianInput, setGuardianInput] = useState('');
  const [langInput, setLangInput] = useState<LanguageCode>('hi-IN');
  const [pinInput, setPinInput] = useState('1234');
  const [showPinValue, setShowPinValue] = useState(false);
  const [formError, setFormError] = useState('');

  const latestAssessmentMap = useMemo(() => {
    const map = new Map<string, (typeof assessments)[number]>();
    [...assessments]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .forEach((a) => {
        if (!map.has(a.studentId)) map.set(a.studentId, a);
      });
    return map;
  }, [assessments]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const latest = latestAssessmentMap.get(s.id);
      const status = getReadingStatusFromAccuracy(latest?.accuracy ?? null);
      const matchSearch =
        !searchQuery.trim() ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.studentCode.toLowerCase().includes(searchQuery.toLowerCase());
      const matchClass = classFilter === 'all' || s.classId === classFilter;
      const matchStatus = statusFilter === 'all' || status === statusFilter;
      return matchSearch && matchClass && matchStatus;
    });
  }, [students, latestAssessmentMap, searchQuery, classFilter, statusFilter]);

  const activeStudent =
    students.find((s) => s.id === selectedStudentId) ||
    filteredStudents[0] ||
    students[0] ||
    null;

  const activeProfileData = useMemo(() => {
    if (!activeStudent) return null;
    const stuClass = classes.find((c) => c.id === activeStudent.classId);
    const stuAssessments = [...assessments]
      .filter((a) => a.studentId === activeStudent.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const latest = stuAssessments[0] ?? null;
    const status = getReadingStatusFromAccuracy(latest?.accuracy ?? null);

    const difficultVocab = Array.from(
      new Set(stuAssessments.flatMap((a) => a.difficultWords))
    ).slice(0, 10);

    const practiceLogs = [...practiceSessions]
      .filter((p) => p.studentId === activeStudent.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const recommendation = generatePracticeRecommendation(
      activeStudent,
      assessments,
      practiceSessions,
      passages
    );

    const timeline = [
      ...stuAssessments.map((a) => ({
        id: a.id,
        date: a.date,
        type: 'assessment' as const,
        title: `Read "${a.passageTitle}"`,
        detail: `${a.accuracy}% accuracy · ${a.cwpm} CWPM · ${a.skippedWords} skipped, ${a.substitutedWords} substituted`,
      })),
      ...practiceLogs.map((p) => ({
        id: p.id,
        date: p.date,
        type: 'practice' as const,
        title: `Completed practice: ${p.focusArea}`,
        detail: `${p.completedWords.length}/${p.targetWords.length} words mastered (${p.scorePercent}%)`,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const chartPoints = [...stuAssessments]
      .reverse()
      .map((a) => ({
        label: new Date(a.date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        value: a.accuracy,
      }));

    return {
      stuClass,
      stuAssessments,
      latest,
      status,
      difficultVocab,
      recommendation,
      timeline,
      chartPoints,
    };
  }, [activeStudent, classes, assessments, practiceSessions, passages]);

  const openAddModal = () => {
    setEditingStudent(null);
    setNameInput('');
    setCodeInput(`RS-${Math.floor(200 + Math.random() * 700)}`);
    setClassIdInput(classes[0]?.id ?? '');
    setGuardianInput('');
    setLangInput('hi-IN');
    setPinInput(String(Math.floor(1000 + Math.random() * 9000)));
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (stu: Student) => {
    setEditingStudent(stu);
    setNameInput(stu.name);
    setCodeInput(stu.studentCode);
    setClassIdInput(stu.classId);
    setGuardianInput(stu.guardianName);
    setLangInput(stu.preferredLanguage);
    setPinInput(stu.loginPin || '1234');
    setFormError('');
    setShowModal(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setFormError('Please enter the student name.');
      return;
    }
    const targetClass = classes.find((c) => c.id === classIdInput) || classes[0];
    if (!targetClass) {
      setFormError('Please create a classroom first in Class Management before adding students.');
      return;
    }
    const resolvedClassId = targetClass.id;
    const grade: GradeLevel = targetClass.grade;
    const cleanPin = pinInput.replace(/\D/g, '').slice(0, 6) || '1234';
    if (cleanPin.length < 4) {
      setFormError('Please enter at least a 4-digit numeric PIN for Student Zone login.');
      return;
    }

    if (editingStudent) {
      updateStudent({
        ...editingStudent,
        name: nameInput.trim(),
        studentCode: codeInput.trim() || editingStudent.studentCode,
        classId: resolvedClassId,
        grade,
        preferredLanguage: langInput,
        guardianName: guardianInput.trim() || 'Parent / Guardian',
        loginPin: cleanPin,
      });
    } else {
      const created = addStudent({
        studentCode: codeInput.trim() || `RS-${Date.now().toString().slice(-3)}`,
        name: nameInput.trim(),
        grade,
        classId: resolvedClassId,
        preferredLanguage: langInput,
        guardianName: guardianInput.trim() || 'Parent / Guardian',
        loginPin: cleanPin,
      });
      openStudentProfile(created.id);
    }
    setShowModal(false);
  };

  const getLangDisplay = (code: LanguageCode) => {
    const l = SUPPORTED_LANGUAGES.find((x) => x.code === code);
    return l ? `${l.name} (${l.nativeName})` : code;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-white">
            Student Management
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Complete student reading profiles, preferred reading languages, difficult vocabulary, and progress timelines.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Student</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or ID..."
              aria-label="Search students"
              className="w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-[#172033] dark:text-slate-200 focus:border-[#0D9488] focus:outline-none"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (Grade {c.grade})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 p-1 overflow-x-auto">
          {['all', 'On Track', 'Needs Practice', 'Needs Attention', 'Not Yet Assessed'].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-700 text-[#172033] dark:text-white shadow-xs'
                    : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                {st === 'all' ? 'All Levels' : st}
              </button>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Student List */}
        <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden lg:col-span-5">
          <div className="border-b border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 px-4 py-3 text-xs font-medium text-[#64748B] dark:text-slate-400">
            Showing {filteredStudents.length} of {students.length} students
          </div>

          {filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
              No students match your filters.
            </div>
          ) : (
            <div className="max-h-[640px] divide-y divide-[#E8EDF2] dark:divide-slate-800 overflow-y-auto">
              {filteredStudents.map((stu) => {
                const latest = latestAssessmentMap.get(stu.id);
                const status = getReadingStatusFromAccuracy(latest?.accuracy ?? null);
                const isSelected = activeStudent?.id === stu.id;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => openStudentProfile(stu.id)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#CCFBF1]/45 dark:bg-teal-950/50'
                        : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#172033] dark:text-white">
                          {stu.name}
                        </span>
                        <span className="font-mono-num text-xs text-[#64748B] dark:text-slate-500">
                          {stu.studentCode}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                        <span>Grade {stu.grade}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getLangDisplay(stu.preferredLanguage)}</span>
                        <span aria-hidden="true">·</span>
                        <StatusIndicator status={status} />
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-semibold text-[#172033] dark:text-white">
                        {latest ? `${latest.accuracy}%` : '—'}
                      </div>
                      <div className="font-mono-num text-xs text-[#64748B] dark:text-slate-400">
                        {latest ? `${latest.cwpm} CWPM` : 'Pending'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Profile Detail */}
        <div className="lg:col-span-7">
          {activeStudent && activeProfileData ? (
            <div className="space-y-6 rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex flex-col gap-4 border-b border-[#E8EDF2] dark:border-slate-800 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                    <span className="font-mono-num">{activeStudent.studentCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>Grade {activeStudent.grade}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeProfileData.stuClass?.name ?? 'Unassigned'}</span>
                  </div>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#172033] dark:text-white">
                    {activeStudent.name}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
                    <span>Guardian: {activeStudent.guardianName}</span>
                    <span aria-hidden="true">·</span>
                    <StatusIndicator status={activeProfileData.status} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeStudent)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-3 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startAssessmentForStudent(activeStudent.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Assess Reading</span>
                  </button>
                </div>
              </div>

              {/* Student Portal Login Card (Class Code + Student ID + PIN) */}
              <div className="flex flex-col gap-3 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-xs">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#CCFBF1] dark:bg-teal-950 text-[#0D9488] dark:text-teal-400">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="font-semibold text-[#172033] dark:text-slate-200">
                      Student Zone Login Card
                    </div>
                    <div className="mt-0.5 font-mono-num text-[11px] text-[#64748B] dark:text-slate-400">
                      Class Code:{' '}
                      <strong className="text-[#172033] dark:text-white">
                        {activeProfileData.stuClass?.classCode || 'UNASSIGNED'}
                      </strong>{' '}
                      · Student ID:{' '}
                      <strong className="text-[#172033] dark:text-white">
                        {activeStudent.studentCode}
                      </strong>{' '}
                      · PIN:{' '}
                      <strong className="text-[#172033] dark:text-white">
                        {showPinValue ? activeStudent.loginPin || '1234' : '••••'}
                      </strong>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPinValue((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    {showPinValue ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{showPinValue ? 'Hide PIN' : 'Show PIN'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateStudent({
                        ...activeStudent,
                        loginPin: String(Math.floor(1000 + Math.random() * 9000)),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>New PIN</span>
                  </button>
                </div>
              </div>

              {/* Preferred Reading Language Quick Selector */}
              <div className="flex flex-col gap-2 rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-[#172033] dark:text-slate-300">
                  <Globe2 className="h-4 w-4 text-[#0D9488] dark:text-teal-400" aria-hidden="true" />
                  <span>Preferred Reading Language</span>
                </div>
                <select
                  value={activeStudent.preferredLanguage}
                  onChange={(e) =>
                    updateStudentLanguage(activeStudent.id, e.target.value as LanguageCode)
                  }
                  aria-label="Student preferred reading language"
                  className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>

              {/* Metric Strip */}
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                  <div className="text-xs text-[#64748B] dark:text-slate-400">Reading Accuracy</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold text-[#0D9488] dark:text-teal-400">
                    {activeProfileData.latest ? `${activeProfileData.latest.accuracy}%` : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                  <div className="text-xs text-[#64748B] dark:text-slate-400">Reading Speed</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold text-[#172033] dark:text-white">
                    {activeProfileData.latest ? `${activeProfileData.latest.cwpm}` : '—'}
                    <span className="ml-1 text-xs font-normal text-[#64748B] dark:text-slate-400">CWPM</span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5">
                  <div className="text-xs text-[#64748B] dark:text-slate-400">Assessments</div>
                  <div className="mt-1 font-mono-num text-2xl font-semibold text-[#172033] dark:text-white">
                    {activeProfileData.stuAssessments.length}
                  </div>
                </div>
              </div>

              {activeProfileData.chartPoints.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-[#172033] dark:text-white">
                    Accuracy Trend
                  </h3>
                  <AccuracyTrendChart
                    data={activeProfileData.chartPoints}
                    height={170}
                    primaryLabel="Accuracy"
                  />
                </div>
              )}

              <div>
                <h3 className="mb-2 text-sm font-semibold text-[#172033] dark:text-white">
                  Difficult Vocabulary
                </h3>
                {activeProfileData.difficultVocab.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    No skipped or substituted words recorded yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeProfileData.difficultVocab.map((w) => (
                      <span
                        key={w}
                        className="rounded-lg border border-[#F59E0B]/30 dark:border-amber-900/60 bg-[#FEF3C7]/60 dark:bg-amber-950/40 px-2.5 py-1 font-indic text-sm font-medium text-[#92400E] dark:text-amber-300"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#6366F1]/20 dark:border-slate-800 bg-[#EEF2FF]/60 dark:bg-slate-800/40 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6366F1] dark:text-indigo-400">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Recommended Next Focus</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#172033] dark:text-white">
                      {activeProfileData.recommendation.focusTitle}
                    </div>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                      {activeProfileData.recommendation.focusReason}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveSection('practice')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] dark:bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#4F46E5] whitespace-nowrap cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Practice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openParentUpdateForStudent(
                          activeStudent.id,
                          activeProfileData.latest?.id
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Parent Update</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#172033] dark:text-white">
                  Progress Timeline &amp; Assessment History
                </h3>
                {activeProfileData.timeline.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">No recorded events yet.</p>
                ) : (
                  <div className="divide-y divide-[#E8EDF2] dark:divide-slate-800 rounded-xl border border-[#E8EDF2] dark:border-slate-800">
                    {activeProfileData.timeline.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-indic font-medium text-[#172033] dark:text-white">
                            {ev.title}
                          </div>
                          <div className="text-xs text-[#64748B] dark:text-slate-400">
                            {ev.detail}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-[#64748B] dark:text-slate-500">
                            {new Date(ev.date).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                          {ev.type === 'assessment' && (
                            <button
                              type="button"
                              onClick={() => openAssessmentReport(ev.id)}
                              className="text-xs font-medium text-[#0D9488] dark:text-teal-400 hover:underline cursor-pointer"
                            >
                              Report
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-[#64748B] dark:text-slate-400">
              Select a student or add a new student to inspect their reading profile.
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-white">
                {editingStudent ? 'Edit Student Profile' : 'Register New Student'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g., Ananya Verma"
                  className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Student ID
                  </label>
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono-num text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Class
                  </label>
                  <select
                    value={classIdInput}
                    onChange={(e) => setClassIdInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Grade {c.grade})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    value={guardianInput}
                    onChange={(e) => setGuardianInput(e.target.value)}
                    placeholder="Parent / Guardian"
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                    Preferred Reading Language
                  </label>
                  <select
                    value={langInput}
                    onChange={(e) => setLangInput(e.target.value as LanguageCode)}
                    className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name} ({l.nativeName})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] dark:text-slate-300">
                  Student Login PIN (4 digits for Student Zone)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="1234"
                  className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono-num text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs text-[#EF4444] dark:text-rose-400">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                >
                  {editingStudent ? 'Save Changes' : 'Add Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
