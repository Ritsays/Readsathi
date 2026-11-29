import React, { useEffect, useMemo, useState } from 'react';
import { BookPlus, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/seedData';
import { tokenizeWordsForLanguage } from '../../services/hindiNlp';
import { DifficultyLevel, GradeLevel, LanguageCode, ReadingPassage } from '../../types';

interface CustomPassageModalProps {
  isOpen: boolean;
  initialLanguage?: LanguageCode;
  initialGrade?: GradeLevel;
  editingPassage?: ReadingPassage | null;
  roleMode?: 'teacher' | 'student';
  onClose: () => void;
  onSaved?: (passage: ReadingPassage) => void;
}

export const CustomPassageModal: React.FC<CustomPassageModalProps> = ({
  isOpen,
  initialLanguage = 'hi-IN',
  initialGrade = 2,
  editingPassage = null,
  roleMode = 'teacher',
  onClose,
  onSaved,
}) => {
  const { addCustomPassage, updateCustomPassage } = useApp();

  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [grade, setGrade] = useState<GradeLevel>(initialGrade);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Easy');
  const [title, setTitle] = useState<string>('');
  const [titleEn, setTitleEn] = useState<string>('');
  const [text, setText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingPassage) {
      setLanguage(editingPassage.language);
      setGrade(editingPassage.grade);
      setDifficulty(editingPassage.difficulty);
      setTitle(editingPassage.title);
      setTitleEn(editingPassage.titleEn || '');
      setText(editingPassage.text);
    } else {
      setLanguage(initialLanguage);
      setGrade(initialGrade);
      setDifficulty('Easy');
      setTitle('');
      setTitleEn('');
      setText('');
    }
    setError(null);
    setIsSaving(false);
  }, [isOpen, editingPassage, initialLanguage, initialGrade]);

  const activeLang = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0],
    [language]
  );

  const liveWordCount = useMemo(() => {
    const clean = text.trim();
    if (!clean) return 0;
    const tokens = tokenizeWordsForLanguage(clean, language);
    return tokens.length || clean.split(/\s+/).filter(Boolean).length;
  }, [text, language]);

  const estimatedSeconds = Math.max(10, Math.round(liveWordCount * 1.4));

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = text.trim();
    if (!cleanText) {
      setError('Please enter at least one phrase or sentence to read aloud.');
      return;
    }
    if (cleanText.length > 8000) {
      setError('Passage text must be 8,000 characters or fewer.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      const saved = editingPassage
        ? await updateCustomPassage({
            ...editingPassage,
            language,
            grade,
            difficulty,
            title: title.trim() || cleanText.split(/\s+/).slice(0, 4).join(' '),
            titleEn:
              titleEn.trim() || title.trim() || cleanText.split(/\s+/).slice(0, 4).join(' '),
            text: cleanText,
          })
        : await addCustomPassage({
            language,
            grade,
            difficulty,
            title: title.trim(),
            titleEn: titleEn.trim(),
            text: cleanText,
          });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save custom phrases.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-passage-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#E8EDF2] dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#CCFBF1] dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-400">
              <BookPlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="custom-passage-modal-title"
                className="font-display text-lg font-semibold text-[#172033] dark:text-white"
              >
                {editingPassage
                  ? roleMode === 'student'
                    ? 'Edit My Phrase / Story'
                    : 'Edit Custom Phrase / Passage'
                  : roleMode === 'student'
                    ? 'Add My Own Phrase or Story'
                    : 'Add Custom Phrase / Passage'}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {roleMode === 'student'
                  ? 'Type your own sentences or practice phrases in any language and read them aloud.'
                  : 'Create custom reading phrases or stories in any language for live assessments and student practice.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                Grade Level
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(Number(e.target.value) as GradeLevel)}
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
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Challenging">Challenging</option>
              </select>
            </div>
          </div>

          <div className={roleMode === 'student' ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-3 sm:grid-cols-2'}>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                Title <span className="font-normal text-[#64748B]">(Optional)</span>
              </label>
              <input
                type="text"
                dir={activeLang.rtl ? 'rtl' : 'ltr'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder={`e.g., My ${activeLang.name} Practice Phrases`}
                className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-indic text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            {roleMode === 'teacher' && (
              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                  English Label <span className="font-normal text-[#64748B]">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  maxLength={200}
                  placeholder="e.g., Morning Greeting Phrases"
                  className="mt-1 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-[#172033] dark:text-white focus:border-[#0D9488] focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200">
                Phrases or Reading Text ({activeLang.nativeName})
              </label>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E8EDF2] dark:border-slate-700 px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#64748B] dark:text-slate-300">
                {liveWordCount} {liveWordCount === 1 ? 'word' : 'words'} · ~{estimatedSeconds}s
              </span>
            </div>
            <textarea
              rows={5}
              dir={activeLang.rtl ? 'rtl' : 'ltr'}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={8000}
              placeholder={`Type or paste ${activeLang.name} phrases or a short paragraph here...`}
              className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC]/60 dark:bg-slate-800/70 p-3 font-indic text-base leading-relaxed text-[#172033] dark:text-white focus:border-[#0D9488] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            />
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
              <span>
                You can separate multiple practice phrases with full stops or new lines — live voice alignment will check every word automatically.
              </span>
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 dark:border-rose-900/60 bg-red-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-[#EF4444] dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[#E8EDF2] dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || liveWordCount === 0}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer transition-colors"
            >
              <BookPlus className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSaving
                  ? 'Saving...'
                  : editingPassage
                    ? 'Save Changes'
                    : 'Save & Add Phrases'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
