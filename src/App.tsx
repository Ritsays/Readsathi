/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { TeacherLogin } from './components/auth/TeacherLogin';
import { TeacherSetupModal } from './components/auth/TeacherSetupModal';
import { AppShell } from './components/layout/AppShell';
import { TeacherDashboard } from './components/dashboard/TeacherDashboard';
import { ClassManagement } from './components/classes/ClassManagement';
import { StudentManagement } from './components/students/StudentManagement';
import { ReadingAssessmentFlow } from './components/assess/ReadingAssessmentFlow';
import { AssessmentReports } from './components/reports/AssessmentReports';
import { ClassroomHeatmap } from './components/heatmap/ClassroomHeatmap';
import { ReadingInsights } from './components/insights/ReadingInsights';
import { PersonalizedPractice } from './components/practice/PersonalizedPractice';
import { ReadingComprehension } from './components/comprehension/ReadingComprehension';
import { TeacherAssistant } from './components/assistant/TeacherAssistant';
import { ParentCommunication } from './components/parents/ParentCommunication';
import { AssessmentHistory } from './components/history/AssessmentHistory';
import { SettingsView } from './components/settings/SettingsView';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-6 text-center">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h2>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ActiveModuleRouter: React.FC = () => {
  const { activeSection } = useApp();

  switch (activeSection) {
    case 'dashboard':
      return <TeacherDashboard />;
    case 'classes':
      return <ClassManagement />;
    case 'students':
      return <StudentManagement />;
    case 'assess':
      return <ReadingAssessmentFlow />;
    case 'reports':
      return <AssessmentReports />;
    case 'heatmap':
      return <ClassroomHeatmap />;
    case 'insights':
      return <ReadingInsights />;
    case 'practice':
      return <PersonalizedPractice />;
    case 'comprehension':
      return <ReadingComprehension />;
    case 'assistant':
      return <TeacherAssistant />;
    case 'parents':
      return <ParentCommunication />;
    case 'history':
      return <AssessmentHistory />;
    case 'settings':
      return <SettingsView />;
    default:
      return <TeacherDashboard />;
  }
};

const RootGate: React.FC = () => {
  const { teacherUser, pendingGoogleUser, authReady } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] dark:bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" />
          <span className="text-xs font-medium">Loading Read Saathi...</span>
        </div>
      </div>
    );
  }

  if (pendingGoogleUser) {
    return <TeacherSetupModal />;
  }

  if (!teacherUser) {
    return <TeacherLogin />;
  }

  return (
    <AppShell>
      <ActiveModuleRouter />
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <RootGate />
      </AppProvider>
    </ErrorBoundary>
  );
}
