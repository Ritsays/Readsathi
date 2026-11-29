/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthPortal } from './components/auth/AuthPortal';
import { TeacherSetupModal } from './components/auth/TeacherSetupModal';
import { AppShell } from './components/layout/AppShell';
import { BRAND_LOGO_SRC } from './components/shared/BrandMark';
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
import { StudentShell } from './components/student-portal/StudentShell';
import { StudentDashboard } from './components/student-portal/StudentDashboard';
import { StudentReadingStudio } from './components/student-portal/StudentReadingStudio';
import { StudentWordPractice } from './components/student-portal/StudentWordPractice';
import { StudentProgressView } from './components/student-portal/StudentProgressView';
import { StudentReportsView } from './components/student-portal/StudentReportsView';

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
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#141517] flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-[#EF4444]/30 dark:border-rose-900 bg-white dark:bg-[#1B1D20] p-6 text-center shadow-xs">
            <h2 className="font-display text-lg font-semibold text-[#172033] dark:text-[#ECEBE6]">
              Something went wrong
            </h2>
            <p className="mt-2 text-xs text-[#64748B] dark:text-[#9CA1AA] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] transition-colors cursor-pointer"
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

const TeacherModuleRouter: React.FC = () => {
  const { activeSection, userRole } = useApp();
  if (userRole !== 'teacher') return null;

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

const StudentModuleRouter: React.FC = () => {
  const { studentSection, userRole } = useApp();
  if (userRole !== 'student') return null;

  switch (studentSection) {
    case 'home':
      return <StudentDashboard />;
    case 'read':
      return <StudentReadingStudio />;
    case 'reports':
      return <StudentReportsView />;
    case 'profile':
      return <StudentProgressView />;
    case 'practice':
      return <StudentWordPractice />;
    default:
      return <StudentDashboard />;
  }
};

const RootGate: React.FC = () => {
  const { userRole, teacherUser, studentPortal, pendingGoogleUser, authReady } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#141517] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#64748B] dark:text-[#CBCAC4]">
          <img
            src={BRAND_LOGO_SRC}
            alt="Read Saathi"
            className="h-16 w-16 rounded-2xl border border-[#E8EDF2] dark:border-[#343941] bg-white object-contain p-1 shadow-xs"
          />
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0D9488] border-t-transparent" />
          <span className="text-xs font-medium">Loading Read Saathi...</span>
        </div>
      </div>
    );
  }

  if (pendingGoogleUser) {
    return <TeacherSetupModal />;
  }

  if (userRole === 'student' && studentPortal) {
    return (
      <StudentShell>
        <StudentModuleRouter />
      </StudentShell>
    );
  }

  if (userRole === 'teacher' && teacherUser) {
    return (
      <AppShell>
        <TeacherModuleRouter />
      </AppShell>
    );
  }

  return <AuthPortal />;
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
