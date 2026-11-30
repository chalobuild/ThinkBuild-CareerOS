export type SemesterStatus = 'completed' | 'in-progress';

export interface SemesterSGPA {
  label: string;
  sgpa: number | null;
  status: SemesterStatus;
}

export type TrendDirection = 'rising' | 'stable' | 'declining';

export interface AcademicSummary {
  cgpa: number;
  cgpaScale: number;
  liveBacklogs: number;
  completedSemesters: number;
  totalSemesters: number;
  verifiedBy: string;
}

export interface AcademicRecord {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  score: string;
}

export interface DocumentGroup {
  id: string;
  icon: string;
  title: string;
  fileCount: number;
  verified: boolean;
}

export interface AcademicsState {
  summary: AcademicSummary;
  semesters: SemesterSGPA[];
  trend: TrendDirection;
  inProgressNote: string;
  records: AcademicRecord[];
  documents: DocumentGroup[];
}
