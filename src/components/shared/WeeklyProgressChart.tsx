import React, { useMemo, useState } from 'react';
import { PracticeSession, ReadingAssessment } from '../../types';

interface WeeklyProgressChartProps {
  assessments: ReadingAssessment[];
  practiceSessions?: PracticeSession[];
  height?: number;
  entityLabel?: string; // e.g., "stories" for student or "tests" for teacher
}

interface DayBucket {
  dateKey: string;
  dayShort: string;
  dateLabel: string;
  assessmentCount: number;
  practiceCount: number;
  totalCount: number;
  avgAccuracy: number | null;
}

function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export const WeeklyProgressChart: React.FC<WeeklyProgressChartProps> = ({
  assessments,
  practiceSessions = [],
  height = 200,
  entityLabel = 'stories',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const buckets: DayBucket[] = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days: DayBucket[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today.getTime() - offset * 86400000);
      const key = toLocalDateKey(d);

      const dayAssessments = assessments.filter((a) => {
        const ad = new Date(a.date);
        return !Number.isNaN(ad.getTime()) && toLocalDateKey(ad) === key;
      });
      const dayPractice = practiceSessions.filter((p) => {
        const pd = new Date(p.date);
        return !Number.isNaN(pd.getTime()) && toLocalDateKey(pd) === key;
      });

      const avgAcc =
        dayAssessments.length > 0
          ? Math.round(
              dayAssessments.reduce((sum, item) => sum + item.accuracy, 0) /
                dayAssessments.length
            )
          : null;

      days.push({
        dateKey: key,
        dayShort:
          offset === 0
            ? 'Today'
            : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        assessmentCount: dayAssessments.length,
        practiceCount: dayPractice.length,
        totalCount: dayAssessments.length + dayPractice.length,
        avgAccuracy: avgAcc,
      });
    }
    return days;
  }, [assessments, practiceSessions]);

  const summary = useMemo(() => {
    const activeDays = buckets.filter((b) => b.totalCount > 0).length;
    const totalAssessments = buckets.reduce((s, b) => s + b.assessmentCount, 0);
    const totalPractice = buckets.reduce((s, b) => s + b.practiceCount, 0);
    const daysWithAcc = buckets.filter((b) => b.avgAccuracy !== null);
    const weeklyAvgAccuracy =
      daysWithAcc.length > 0
        ? Math.round(
            daysWithAcc.reduce((s, b) => s + (b.avgAccuracy ?? 0), 0) / daysWithAcc.length
          )
        : null;

    return { activeDays, totalAssessments, totalPractice, weeklyAvgAccuracy };
  }, [buckets]);

  const maxCount = Math.max(2, ...buckets.map((b) => b.totalCount));
  const svgW = 560;
  const padLeft = 28;
  const padRight = 20;
  const padTop = 26;
  const padBottom = 34;
  const innerW = svgW - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const slotW = innerW / buckets.length;
  const barW = Math.min(38, slotW * 0.56);

  return (
    <div className="space-y-3">
      {/* Real 7-day summary metrics */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2">
          <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
            Active Days
          </div>
          <div className="font-mono-num text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
            {summary.activeDays}/7
          </div>
        </div>
        <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2">
          <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
            This Week
          </div>
          <div className="font-mono-num text-base font-semibold text-[#0D9488] dark:text-[#4DB6AC]">
            {summary.totalAssessments}{' '}
            <span className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
              {entityLabel}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-[#E8EDF2] dark:border-[#2C3036] bg-[#F8FAFC] dark:bg-[#23262A] px-3 py-2">
          <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9398A0]">
            Weekly Avg
          </div>
          <div className="font-mono-num text-base font-semibold text-[#172033] dark:text-[#ECEBE6]">
            {summary.weeklyAvgAccuracy !== null ? `${summary.weeklyAvgAccuracy}%` : '—'}
          </div>
        </div>
      </div>

      {/* 7-Day Activity Bar Chart */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${svgW} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Last 7 days weekly reading progress chart"
        >
          {/* Baseline & Mid Reference Line */}
          <line
            x1={padLeft}
            y1={padTop + innerH / 2}
            x2={svgW - padRight}
            y2={padTop + innerH / 2}
            className="stroke-[#E8EDF2] dark:stroke-[#2C3036]"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padTop + innerH}
            x2={svgW - padRight}
            y2={padTop + innerH}
            className="stroke-[#E8EDF2] dark:stroke-[#363B42]"
            strokeWidth="1.2"
          />

          {buckets.map((b, idx) => {
            const centerX = padLeft + slotW * idx + slotW / 2;
            const barX = centerX - barW / 2;
            const rawBarH = b.totalCount > 0 ? (b.totalCount / maxCount) * innerH : 4;
            const barH = Math.max(4, rawBarH);
            const barY = padTop + innerH - barH;
            const isHovered = hoverIdx === idx;
            const hasActivity = b.totalCount > 0;

            return (
              <g
                key={b.dateKey}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => setHoverIdx(hoverIdx === idx ? null : idx)}
              >
                {/* Invisible wider hit zone for mobile touch */}
                <rect
                  x={padLeft + slotW * idx}
                  y={padTop - 8}
                  width={slotW}
                  height={innerH + 34}
                  fill="transparent"
                />

                {/* Real activity bar */}
                <rect
                  x={barX}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx={hasActivity ? 6 : 2}
                  className={
                    hasActivity
                      ? b.assessmentCount > 0
                        ? isHovered
                          ? 'fill-[#0F766E] dark:fill-[#5BC7BD]'
                          : 'fill-[#0D9488] dark:fill-[#4DB6AC]'
                        : isHovered
                          ? 'fill-[#4F46E5] dark:fill-indigo-400'
                          : 'fill-[#6366F1] dark:fill-indigo-500'
                      : 'fill-[#E8EDF2] dark:fill-[#2C3036]'
                  }
                />

                {/* Top accuracy / count label for active days */}
                {hasActivity && (
                  <text
                    x={centerX}
                    y={barY - 6}
                    textAnchor="middle"
                    className="fill-[#172033] dark:fill-[#CBCAC4] text-[10px] font-semibold font-mono-num"
                  >
                    {b.avgAccuracy !== null ? `${b.avgAccuracy}%` : `${b.totalCount}`}
                  </text>
                )}

                {/* Day label */}
                <text
                  x={centerX}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    idx === buckets.length - 1
                      ? 'fill-[#0D9488] dark:fill-[#4DB6AC] font-semibold'
                      : 'fill-[#64748B] dark:fill-[#9398A0]'
                  }`}
                >
                  {b.dayShort}
                </text>
              </g>
            );
          })}

          {hoverIdx !== null && buckets[hoverIdx] && (
            <g
              transform={`translate(${Math.min(
                Math.max(padLeft + slotW * hoverIdx + slotW / 2 - 74, padLeft),
                svgW - 154
              )}, 2)`}
            >
              <rect
                width="148"
                height="40"
                rx="8"
                className="fill-[#172033] dark:fill-[#292D32]"
              />
              <text x="10" y="16" className="fill-slate-300 text-[10px]">
                {buckets[hoverIdx].dateLabel} ·{' '}
                {buckets[hoverIdx].avgAccuracy !== null
                  ? `${buckets[hoverIdx].avgAccuracy}% avg`
                  : 'No story test'}
              </text>
              <text
                x="10"
                y="31"
                className="fill-white text-[11px] font-semibold font-mono-num"
              >
                {buckets[hoverIdx].assessmentCount} {entityLabel}
                {buckets[hoverIdx].practiceCount > 0
                  ? ` · ${buckets[hoverIdx].practiceCount} practice`
                  : ''}
              </text>
            </g>
          )}
        </svg>
      </div>

      {summary.totalAssessments === 0 && summary.totalPractice === 0 && (
        <p className="text-center text-xs text-[#64748B] dark:text-[#9398A0]">
          No activity recorded in the last 7 days yet — complete a reading story to light up your week!
        </p>
      )}
    </div>
  );
};
