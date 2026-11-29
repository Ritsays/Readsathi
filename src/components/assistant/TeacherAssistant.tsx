import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AssistantReply,
  queryTeacherAssistant,
  SUGGESTED_ASSISTANT_QUESTIONS,
} from '../../services/teacherAssistant';

interface ConversationItem {
  id: string;
  role: 'teacher' | 'assistant';
  text?: string;
  reply?: AssistantReply;
}

export const TeacherAssistant: React.FC = () => {
  const { students, classes, assessments } = useApp();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ConversationItem[]>([
    {
      id: 'init-1',
      role: 'assistant',
      reply: queryTeacherAssistant(
        "Summarise my classroom's reading performance.",
        students,
        classes,
        assessments
      ),
    },
  ]);

  const askQuestion = (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;

    const reply = queryTeacherAssistant(trimmed, students, classes, assessments);
    setMessages((prev) => [
      ...prev,
      { id: `q-${Date.now()}`, role: 'teacher', text: trimmed },
      { id: `a-${Date.now() + 1}`, role: 'assistant', reply },
    ]);
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askQuestion(input);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#172033] dark:text-slate-100">
          AI Teacher Assistant
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Ask natural-language questions backed directly by your classroom&apos;s live reading assessments.
        </p>
      </div>

      {/* Suggested Teacher Questions */}
      <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="mb-2.5 text-xs font-semibold text-[#64748B] dark:text-slate-400">
          Suggested Classroom Questions
        </div>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_ASSISTANT_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askQuestion(q)}
              className="rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:border-[#0D9488]/40 dark:hover:border-teal-500 hover:bg-[#CCFBF1]/45 dark:hover:bg-teal-950/40 transition-colors cursor-pointer text-left"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversational Thread */}
      <div className="rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="max-h-[520px] space-y-5 overflow-y-auto p-6">
          {messages.map((msg) => {
            if (msg.role === 'teacher') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-xl rounded-2xl bg-[#6366F1] dark:bg-teal-700 px-4 py-2.5 text-sm text-white">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const r = msg.reply;
            if (!r) return null;

            return (
              <div
                key={msg.id}
                className="max-w-3xl space-y-3 rounded-2xl border border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-5"
              >
                <p className="text-sm font-medium text-[#172033] dark:text-slate-100">
                  {r.summary}
                </p>

                {r.bulletPoints.length > 0 && (
                  <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#64748B] dark:text-slate-300">
                    {r.bulletPoints.map((bp, i) => (
                      <li key={i} className="font-hindi leading-relaxed">
                        {bp}
                      </li>
                    ))}
                  </ul>
                )}

                {r.dataTable && r.dataTable.rows.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[#E8EDF2] dark:border-slate-800 bg-white dark:bg-slate-900">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F8FAFC] dark:bg-slate-800/70 text-[#64748B] dark:text-slate-400">
                        <tr>
                          {r.dataTable.headers.map((h) => (
                            <th key={h} className="px-3 py-2 font-medium">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
                        {r.dataTable.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-2 font-hindi text-[#172033] dark:text-slate-200"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {r.suggestedAction && (
                  <div className="rounded-xl bg-[#CCFBF1]/55 dark:bg-teal-950/50 px-3 py-2 text-xs text-[#0F766E] dark:text-teal-200">
                    <strong>Next Step:</strong> {r.suggestedAction}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Query Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-[#E8EDF2] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-900 p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about students needing attention, Grade 2 mistakes, or improvement..."
            aria-label="Ask AI Teacher Assistant"
            className="flex-1 rounded-xl border border-[#E8EDF2] dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-[#172033] dark:text-slate-100 placeholder:text-[#64748B]/70 focus:border-[#0D9488] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </form>
      </div>

      <p className="text-[11px] text-[#64748B] dark:text-slate-500">
        Powered by Read Saathi&apos;s live classroom query engine over your local assessments — works offline without external paid API keys.
      </p>
    </div>
  );
};
