import { Classroom, ReadingAssessment, Student } from '../types';
import { isComplexWordForLanguage } from './hindiNlp';

export interface AssistantReply {
  summary: string;
  bulletPoints: string[];
  dataTable?: {
    headers: string[];
    rows: string[][];
  };
  suggestedAction?: string;
}

export const SUGGESTED_ASSISTANT_QUESTIONS = [
  'Which five students need additional reading practice?',
  'Which students have the lowest reading accuracy?',
  'What are the most common reading mistakes in Grade 2?',
  'Which students improved the most this month?',
  'Suggest exercises for students struggling with long words.',
  "Summarise my classroom's reading performance.",
];

function getLatestAssessmentMap(assessments: ReadingAssessment[]) {
  const map = new Map<string, ReadingAssessment>();
  const sorted = [...assessments].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  sorted.forEach((a) => {
    if (!map.has(a.studentId)) {
      map.set(a.studentId, a);
    }
  });
  return map;
}

/**
 * Queries real Read Saathi application data across all supported languages
 * to answer teacher questions.
 */
export function queryTeacherAssistant(
  query: string,
  students: Student[],
  classes: Classroom[],
  assessments: ReadingAssessment[]
): AssistantReply {
  const q = query.toLowerCase().trim();
  const latestMap = getLatestAssessmentMap(assessments);

  const studentLatestPairs = students
    .map((s) => ({ student: s, latest: latestMap.get(s.id) || null }))
    .filter((p) => p.latest !== null) as {
    student: Student;
    latest: ReadingAssessment;
  }[];

  // 1. Lowest reading accuracy OR students needing additional practice
  if (
    q.includes('five') ||
    q.includes('need') ||
    q.includes('attention') ||
    q.includes('lowest') ||
    q.includes('weak') ||
    q.includes('support')
  ) {
    const sortedLowest = [...studentLatestPairs]
      .sort((a, b) => a.latest.accuracy - b.latest.accuracy)
      .slice(0, 5);

    const unassessed = students.filter((s) => !latestMap.has(s.id));

    return {
      summary: `Based on ${assessments.length} completed assessments, here are the 5 assessed students currently needing the most reading support:`,
      bulletPoints: [
        ...sortedLowest.map(
          ({ student, latest }) =>
            `${student.name} (Grade ${student.grade}, ${latest.language}): ${latest.accuracy}% accuracy, ${latest.cwpm} CWPM — ${latest.skippedWords} skipped, ${latest.substitutedWords} substituted.`
        ),
        ...(unassessed.length > 0
          ? [
              `Note: ${unassessed.length} student(s) (${unassessed
                .map((u) => u.name)
                .join(', ')}) have not been assessed yet.`,
            ]
          : []),
      ],
      dataTable: {
        headers: ['Student', 'Grade', 'Language', 'Accuracy', 'CWPM', 'Focus Words'],
        rows: sortedLowest.map(({ student, latest }) => [
          student.name,
          `Grade ${student.grade}`,
          latest.language,
          `${latest.accuracy}%`,
          `${latest.cwpm}`,
          latest.difficultWords.slice(0, 3).join(', ') || 'General fluency',
        ]),
      },
      suggestedAction:
        'Open Personalized Practice for these students or assign 10-minute syllable decoding drills.',
    };
  }

  // 2. Common reading mistakes by grade
  if (
    q.includes('mistake') ||
    q.includes('common') ||
    q.includes('grade 1') ||
    q.includes('grade 2') ||
    q.includes('grade 3') ||
    q.includes('grade 4') ||
    q.includes('grade 5')
  ) {
    const targetGrade = q.includes('grade 1')
      ? 1
      : q.includes('grade 3')
        ? 3
        : q.includes('grade 4')
          ? 4
          : q.includes('grade 5')
            ? 5
            : 2;
    const gradeAssessments = assessments.filter((a) => a.grade === targetGrade);
    const totalSkipped = gradeAssessments.reduce((s, a) => s + a.skippedWords, 0);
    const totalSub = gradeAssessments.reduce((s, a) => s + a.substitutedWords, 0);
    const totalAdd = gradeAssessments.reduce((s, a) => s + a.additionalWords, 0);

    const wordErrorFreq = new Map<
      string,
      { count: number; isComplex: boolean }
    >();
    let longWordErrors = 0;

    gradeAssessments.forEach((a) => {
      const lang = a.language || 'hi-IN';
      a.difficultWords.forEach((w) => {
        const complex = isComplexWordForLanguage(w, lang);
        const existing = wordErrorFreq.get(w) || { count: 0, isComplex: complex };
        existing.count += 1;
        wordErrorFreq.set(w, existing);
        if (complex) longWordErrors += 1;
      });
    });

    const topWords = Array.from(wordErrorFreq.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 6);

    return {
      summary: `Across ${gradeAssessments.length} assessments in Grade ${targetGrade}, word skipping (${totalSkipped} total) and substitutions (${totalSub} total) are the primary reading bottlenecks.`,
      bulletPoints: [
        `Skipped words: ${totalSkipped} | Substituted words: ${totalSub} | Additional words: ${totalAdd}.`,
        `${longWordErrors} error instances occurred on longer or conjunct multi-syllable words.`,
        `Most frequently missed words: ${
          topWords.length > 0
            ? topWords.map(([w, info]) => `${w} (${info.count}×)`).join(', ')
            : 'None logged yet'
        }.`,
      ],
      dataTable: {
        headers: ['Word', 'Difficulty Frequency', 'Word Structure'],
        rows: topWords.map(([w, info]) => [
          w,
          `${info.count} assessments`,
          info.isComplex ? 'Long / Complex word' : 'Core vocabulary word',
        ]),
      },
      suggestedAction:
        topWords.length > 0
          ? `Run a 10-minute whole-class choral word breakdown in Grade ${targetGrade} focusing on ${topWords
              .slice(0, 3)
              .map((x) => x[0])
              .join(', ')}.`
          : `Conduct additional reading assessments in Grade ${targetGrade} to track word patterns.`,
    };
  }

  // 3. Most improved students
  if (q.includes('improv') || q.includes('growth') || q.includes('progress')) {
    const improvements: {
      student: Student;
      firstAcc: number;
      lastAcc: number;
      delta: number;
      cwpmDelta: number;
    }[] = [];

    students.forEach((s) => {
      const list = assessments
        .filter((a) => a.studentId === s.id)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      if (list.length >= 2) {
        const first = list[0];
        const last = list[list.length - 1];
        improvements.push({
          student: s,
          firstAcc: first.accuracy,
          lastAcc: last.accuracy,
          delta: last.accuracy - first.accuracy,
          cwpmDelta: last.cwpm - first.cwpm,
        });
      }
    });

    improvements.sort((a, b) => b.delta - a.delta);

    if (improvements.length === 0) {
      return {
        summary: 'Not enough multi-assessment records yet to compute individual growth deltas.',
        bulletPoints: ['Complete at least two assessments per student to unlock growth trends.'],
      };
    }

    return {
      summary: `Here are the students showing measurable accuracy and speed gains across their recent assessments:`,
      bulletPoints: improvements.slice(0, 5).map(
        (item) =>
          `${item.student.name} (Grade ${item.student.grade}): ${item.firstAcc}% → ${item.lastAcc}% (${
            item.delta >= 0 ? '+' : ''
          }${item.delta}% accuracy, ${item.cwpmDelta >= 0 ? '+' : ''}${item.cwpmDelta} CWPM).`
      ),
      dataTable: {
        headers: ['Student', 'Baseline', 'Latest', 'Accuracy Change', 'CWPM Change'],
        rows: improvements.slice(0, 5).map((item) => [
          item.student.name,
          `${item.firstAcc}%`,
          `${item.lastAcc}%`,
          `${item.delta >= 0 ? '+' : ''}${item.delta}%`,
          `${item.cwpmDelta >= 0 ? '+' : ''}${item.cwpmDelta}`,
        ]),
      },
      suggestedAction: 'Send positive parent voice updates to celebrate these improvements!',
    };
  }

  // 4. Long words exercises
  if (
    q.includes('long word') ||
    q.includes('exercise') ||
    q.includes('suggest') ||
    q.includes('practice')
  ) {
    const longWordsSet = new Set<string>();
    const strugglingStudents = new Set<string>();

    studentLatestPairs.forEach(({ student, latest }) => {
      const lang = latest.language || 'hi-IN';
      latest.difficultWords.forEach((w) => {
        if (isComplexWordForLanguage(w, lang)) {
          longWordsSet.add(w);
          strugglingStudents.add(student.name);
        }
      });
    });

    const words = Array.from(longWordsSet).slice(0, 6);

    return {
      summary: `${strugglingStudents.size} students recently struggled with longer multi-syllable words${
        words.length > 0 ? ` (${words.join(', ')})` : ''
      }. Here is a targeted classroom exercise plan:`,
      bulletPoints: [
        '1. Two-Part Syllable Clapping: Split longer words into rhythmic spoken beats before asking students to blend them.',
        '2. Sound & Matra Anchor Cards: Highlight vowel markers or syllable boundaries in each chunk so students decode instead of guessing.',
        '3. Paired Echo Reading: Teacher reads each sentence with clear pauses, then the student echoes at a comfortable pace.',
      ],
      suggestedAction:
        strugglingStudents.size > 0
          ? `Affected students: ${Array.from(strugglingStudents).slice(0, 6).join(', ')}. Open AI Personalized Practice to assign word cards.`
          : 'Open AI Personalized Practice to assign daily fluency warm-ups.',
    };
  }

  // 5. Default / Classroom performance summary
  const assessedCount = studentLatestPairs.length;
  const avgAccuracy =
    assessedCount > 0
      ? Math.round(
          studentLatestPairs.reduce((s, p) => s + p.latest.accuracy, 0) / assessedCount
        )
      : 0;
  const avgCwpm =
    assessedCount > 0
      ? Math.round(
          studentLatestPairs.reduce((s, p) => s + p.latest.cwpm, 0) / assessedCount
        )
      : 0;
  const onTrack = studentLatestPairs.filter((p) => p.latest.accuracy >= 80).length;
  const needsPractice = studentLatestPairs.filter(
    (p) => p.latest.accuracy >= 65 && p.latest.accuracy < 80
  ).length;
  const needsAttention = studentLatestPairs.filter((p) => p.latest.accuracy < 65).length;

  return {
    summary: `Classroom summary across ${classes.length} classes and ${students.length} enrolled students (${assessedCount} assessed):`,
    bulletPoints: [
      `Average Reading Accuracy: ${avgAccuracy}% | Average Speed: ${avgCwpm} CWPM.`,
      `On Track (≥80%): ${onTrack} students | Needs Practice (65–79%): ${needsPractice} students | Needs Attention (<65%): ${needsAttention} students.`,
      `Unassessed students remaining: ${students.length - assessedCount}.`,
    ],
    dataTable: {
      headers: ['Class', 'Grade', 'Students', 'Avg Accuracy'],
      rows: classes.map((c) => {
        const clsPairs = studentLatestPairs.filter((p) => p.student.classId === c.id);
        const clsAvg =
          clsPairs.length > 0
            ? Math.round(
                clsPairs.reduce((s, p) => s + p.latest.accuracy, 0) / clsPairs.length
              )
            : 0;
        return [
          c.name,
          `Grade ${c.grade}`,
          `${students.filter((s) => s.classId === c.id).length}`,
          clsPairs.length > 0 ? `${clsAvg}%` : 'Not assessed',
        ];
      }),
    },
    suggestedAction:
      needsAttention > 0
        ? `Prioritize 1-on-1 reading check-ins with the ${needsAttention} students below 65% accuracy.`
        : 'All assessed students are progressing well — assess any remaining unassessed students.',
  };
}
