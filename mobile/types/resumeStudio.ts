/* ───── Tailoring Target ───── */

export interface TailoringTarget {
  id: string;
  company: string;
  role: string;
  interviewNote: string;
  atsLabel: string;
  currentAts: number;
  projectedAts: number;
  ifAppliedNote: string;
}

/* ───── Tabs ───── */

export type ResumeStudioTab = 'chat' | 'fixes' | 'editor' | 'versions' | 'recruiter';

/* ───── Chat Suggestions & Messages ───── */

export type MessageRole = 'assistant' | 'user';

export interface VerifiedImprovementSuggestion {
  type: 'verified-improvement';
  id: string;
  title: string;
  atsBadge: string;
  addedText: string;
  verifiedReason: string;
  primaryLabel: string;
  secondaryLabel: string;
  linkedChangeId: string;
}

export interface UnverifiedGapSuggestion {
  type: 'unverified-gap';
  id: string;
  title: string;
  statusBadge: string;
  description: string;
  actionLabel: string;
}

export type Suggestion = VerifiedImprovementSuggestion | UnverifiedGapSuggestion;

export type SuggestedEditStatus = 'idle' | 'reviewing' | 'accepted' | 'rejected';

export interface ChatSuggestedEdit {
  id: string;
  section: string;
  title: string;
  action: 'add' | 'replace' | 'remove';
  originalText?: string;
  proposedText: string;
  reason?: string;
  status: SuggestedEditStatus;
  isIterating?: boolean;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  suggestions?: Suggestion[];
  suggestedEdits?: ChatSuggestedEdit[];
  timestamp: number;
}

/* ───── Quick Actions ───── */

export interface QuickAction {
  id: string;
  label: string;
  prompt: string;
}

/* ───── Live Editor ───── */

export type ChangeStatus = 'pending' | 'accepted' | 'rejected';

export interface LiveEditorChange {
  id: string;
  section: string;
  atsGain: number;
  removedText?: string;
  addedText: string;
  sourceLabel: string;
  status: ChangeStatus;
}

export interface ResumeDocumentContent {
  fileName?: string;
  fullResumeText?: string;
  candidateName: string;
  contactLine: string;
  educationLabel: string;
  educationText: string;
  skillsLabel: string;
  skillsBaseText: string;
  projectsLabel: string;
  projectTitle: string;
}

/* ───── Versions ───── */

export interface ResumeVersionItem {
  id: string;
  version: number;
  title: string;
  subtitle: string;
  atsScore: number;
  isCurrent: boolean;
}

/* ───── Fixes Tab ───── */

export type FixPriority = 'high' | 'medium';

export interface ProposedBulletPart {
  text: string;
  isPlaceholder?: boolean;
}

export interface FixItem {
  id: string;
  priority: FixPriority;
  priorityLabel: string;
  atsBadge: string;
  atsGain: number;
  title: string;
  variant: 'proposed-bullet' | 'verification-note' | 'achievement';
  proposedBulletLabel?: string;
  proposedBulletParts?: ProposedBulletPart[];
  helperNote?: string;
  primaryActionLabel: string;
  secondaryActionLabel: string;
}

/* ───── Versions by Upcoming Drive ───── */

export type DriveBadgeTone = 'amber' | 'purple' | 'slate';

export interface DriveVersionItem {
  id: string;
  initial: string;
  title: string;
  updatedLabel: string;
  atsScore: number;
  statusBadge: string;
  statusTone: DriveBadgeTone;
  actions: string[];
}

/* ───── Recruiter Tab ───── */

export interface RecruiterProofItem {
  id: string;
  status: 'positive' | 'warning';
  title: string;
  subtitle?: string;
}

export interface AtsReadabilityItem {
  id: string;
  status: 'ok' | 'warning';
  title: string;
  subtitle?: string;
}

export interface RecruiterViewData {
  sectionTitle: string;
  candidateName: string;
  academicLine: string;
  skillTags: string[];
  proofHeading: string;
  proofItems: RecruiterProofItem[];
  atsSectionTitle: string;
  atsItems: AtsReadabilityItem[];
  developerViewLabel: string;
}

/* ───── Templates ───── */

export type TemplateFilter = 'All' | 'ATS-safe' | 'Tech' | 'Minimal' | 'Creative';

export type TemplateLayoutKind =
  | 'classic'
  | 'modern-tech'
  | 'campus-fresher'
  | 'two-column'
  | 'minimal'
  | 'creative';

export interface ResumeTemplate {
  id: string;
  name: string;
  category: Exclude<TemplateFilter, 'All' | 'ATS-safe'>;
  layoutKind: TemplateLayoutKind;
  atsBadge: string;
  isAtsSafe: boolean;
  tierLabel: 'Free' | 'Premium';
}

/* ───── Store Shape ───── */

export interface ResumeStudioState {
  targets: TailoringTarget[];
  selectedTargetId: string;
  activeTab: ResumeStudioTab;
  messages: ChatMessage[];
  quickActions: QuickAction[];
  inputText: string;

  // Live Editor
  documentContent: ResumeDocumentContent;
  editorChanges: LiveEditorChange[];
  activeChangeIndex: number;

  // Versions
  versions: ResumeVersionItem[];
  driveVersions: DriveVersionItem[];

  // Fixes
  fixesHeaderSubtext: string;
  fixes: FixItem[];

  // Recruiter
  recruiterView: RecruiterViewData;

  // Templates
  templateFilters: TemplateFilter[];
  selectedTemplateFilter: TemplateFilter;
  templateSearchQuery: string;
  templates: ResumeTemplate[];
  activeTemplateId: string;
  templateBannerText: string;
}
