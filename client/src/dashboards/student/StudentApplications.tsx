import { ExternalLink, Calendar, Video, MapPin, CheckCircle, Clock, XCircle, ArrowRight } from 'lucide-react';
import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, Skeleton, StatusBadge } from '@/components/ui/card';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Select } from '@/components/ui/form';
import { HorizontalStepper, type StepItem } from '@/components/ui/stepper';
import { useAct, useGet } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { fmtDate, fmtDateTime } from '@/lib/utils';
import { confirmDialog } from '@/store/dialog';

interface App {
  id: string;
  status: string;
  appliedAt: string;
  updatedAt: string;
  offerLpa?: string | null;
  statusNote?: string | null;
  opportunity: {
    id: string;
    title: string;
    companyName: string;
    mode: 'ON_CAMPUS' | 'OFF_CAMPUS';
    applyUrl?: string | null;
  };
  interviews: {
    id: string;
    round: string;
    scheduledAt: string;
    mode: string;
    link?: string | null;
  }[];
}

const SELF_STATUSES = ['APPLIED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'SELECTED', 'REJECTED'];

function getApplicationStepper(status: string): StepItem[] {
  const steps: StepItem[] = [
    { key: '1', label: 'Submitted', description: 'Application received', status: 'upcoming' },
    { key: '2', label: 'Screening', description: 'Resume & eligibility review', status: 'upcoming' },
    { key: '3', label: 'Shortlisted', description: 'Selected for rounds', status: 'upcoming' },
    { key: '4', label: 'Interviewing', description: 'Technical & HR rounds', status: 'upcoming' },
    { key: '5', label: 'Decision', description: 'Final selection / offer', status: 'upcoming' },
  ];

  if (status === 'REJECTED') {
    steps[0].status = 'complete';
    steps[1].status = 'complete';
    steps[2].status = 'rejected';
    steps[2].label = 'Not Selected';
    steps[2].description = 'Application archived';
    return steps.slice(0, 3);
  }

  if (status === 'WITHDRAWN') {
    steps[0].status = 'complete';
    steps[1].status = 'rejected';
    steps[1].label = 'Withdrawn';
    steps[1].description = 'Withdrawn by student';
    return steps.slice(0, 2);
  }

  switch (status) {
    case 'APPLIED':
      steps[0].status = 'current';
      break;
    case 'UNDER_REVIEW':
      steps[0].status = 'complete';
      steps[1].status = 'current';
      break;
    case 'SHORTLISTED':
      steps[0].status = 'complete';
      steps[1].status = 'complete';
      steps[2].status = 'current';
      break;
    case 'INTERVIEW_SCHEDULED':
      steps[0].status = 'complete';
      steps[1].status = 'complete';
      steps[2].status = 'complete';
      steps[3].status = 'current';
      break;
    case 'OFFERED':
    case 'SELECTED':
      steps[0].status = 'complete';
      steps[1].status = 'complete';
      steps[2].status = 'complete';
      steps[3].status = 'complete';
      steps[4].status = 'complete';
      steps[4].label = status === 'OFFERED' ? 'Offer Received' : 'Selected';
      break;
    default:
      steps[0].status = 'complete';
      break;
  }

  return steps;
}

export default function StudentApplications() {
  const { data, isLoading, error, refetch } = useGet<{ applications: App[] }>('/applications/mine');
  const [filterTab, setFilterTab] = useState<'ALL' | 'ACTIVE' | 'INTERVIEWING' | 'OFFERED' | 'ARCHIVED'>('ALL');

  const withdraw = useAct((id: string) => api.post(`/applications/${id}/withdraw`), {
    success: 'Application withdrawn successfully',
    invalidate: ['/applications', '/opportunities', '/students/me/dashboard'],
  });

  const report = useAct((v: { id: string; status: string }) => api.patch(`/applications/${v.id}/self-report`, { status: v.status }), {
    success: 'Status updated',
    invalidate: ['/applications', '/students/me/dashboard'],
  });

  const filteredApps = useMemo(() => {
    if (!data?.applications) return [];
    if (filterTab === 'ALL') return data.applications;
    if (filterTab === 'ACTIVE') return data.applications.filter((a) => ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED'].includes(a.status));
    if (filterTab === 'INTERVIEWING') return data.applications.filter((a) => a.status === 'INTERVIEW_SCHEDULED');
    if (filterTab === 'OFFERED') return data.applications.filter((a) => ['OFFERED', 'SELECTED'].includes(a.status));
    if (filterTab === 'ARCHIVED') return data.applications.filter((a) => ['REJECTED', 'WITHDRAWN'].includes(a.status));
    return data.applications;
  }, [data, filterTab]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Application Tracker"
        description="Monitor selection rounds, live recruiter feedback, and interview schedules in real time."
      />

      {/* Filter Tabs Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <div className="flex flex-wrap gap-1 bg-muted/40 p-1 rounded-lg border border-border/60">
          {(
            [
              { id: 'ALL', label: 'All Applications' },
              { id: 'ACTIVE', label: 'Under Review' },
              { id: 'INTERVIEWING', label: 'Interview Scheduled' },
              { id: 'OFFERED', label: 'Offered / Selected' },
              { id: 'ARCHIVED', label: 'Archived' },
            ] as const
          ).map((tab) => {
            const count = data?.applications
              ? tab.id === 'ALL'
                ? data.applications.length
                : tab.id === 'ACTIVE'
                ? data.applications.filter((a) => ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED'].includes(a.status)).length
                : tab.id === 'INTERVIEWING'
                ? data.applications.filter((a) => a.status === 'INTERVIEW_SCHEDULED').length
                : tab.id === 'OFFERED'
                ? data.applications.filter((a) => ['OFFERED', 'SELECTED'].includes(a.status)).length
                : data.applications.filter((a) => ['REJECTED', 'WITHDRAWN'].includes(a.status)).length
              : 0;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                  filterTab === tab.id
                    ? 'bg-card text-foreground font-semibold shadow-subtle border border-border/80'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`rounded-full px-1.5 py-0.2 text-2xs font-mono ${filterTab === tab.id ? 'bg-accent-soft text-accent' : 'bg-muted text-muted-foreground'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : filteredApps.length === 0 ? (
        <EmptyState
          title={data?.applications.length === 0 ? 'No applications yet' : 'No matching applications'}
          description={
            data?.applications.length === 0
              ? 'Apply to on-campus drives or track your off-campus submissions here.'
              : 'No applications match this status filter.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredApps.map((a) => {
            const stepper = getApplicationStepper(a.status);
            return (
              <Card key={a.id} className="shadow-card border-border/80 overflow-hidden">
                <CardBody className="space-y-4 p-5">
                  {/* Card Header & Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border/60 pb-3.5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-foreground">{a.opportunity.title}</span>
                        <StatusBadge status={a.status} />
                        <Badge tone={a.opportunity.mode === 'ON_CAMPUS' ? 'accent' : 'neutral'}>
                          {a.opportunity.mode === 'ON_CAMPUS' ? 'On-Campus Drive' : 'Off-Campus'}
                        </Badge>
                        {a.offerLpa && (
                          <Badge tone="success" className="font-semibold">
                            ₹{a.offerLpa} LPA Offer
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        <span className="font-medium text-foreground">{a.opportunity.companyName}</span> · Applied on {fmtDate(a.appliedAt)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {a.opportunity.mode === 'OFF_CAMPUS' && !['WITHDRAWN'].includes(a.status) && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-2xs text-muted-foreground">Self-report:</span>
                          <Select
                            className="h-8 w-44 text-xs"
                            value={a.status}
                            onChange={(e) => report.mutate({ id: a.id, status: e.target.value })}
                            aria-label="Self-report outcome status"
                          >
                            {SELF_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}

                      {a.opportunity.applyUrl && (
                        <Button asChild variant="outline" size="sm">
                          <a href={a.opportunity.applyUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                            <span>Job Link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      )}

                      {!['SELECTED', 'REJECTED', 'WITHDRAWN'].includes(a.status) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-danger hover:text-danger hover:bg-danger-soft"
                          onClick={async () => {
                            if (
                              await confirmDialog({
                                title: 'Withdraw Application',
                                description: `Are you sure you want to withdraw your application for ${a.opportunity.title} at ${a.opportunity.companyName}? This cannot be undone.`,
                                tone: 'danger',
                                confirmLabel: 'Withdraw Application',
                              })
                            ) {
                              withdraw.mutate(a.id);
                            }
                          }}
                        >
                          Withdraw
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Multi-Stage Visual Stepper */}
                  <div className="py-2 bg-muted/15 rounded-lg p-3 border border-border/50">
                    <HorizontalStepper steps={stepper} />
                  </div>

                  {/* Upcoming Interviews Callout if scheduled */}
                  {a.interviews.length > 0 && (
                    <div className="rounded-lg border border-accent/30 bg-accent-soft/30 p-3.5 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Scheduled Interview Rounds ({a.interviews.length})</span>
                      </div>
                      <div className="divide-y divide-border/60">
                        {a.interviews.map((i) => (
                          <div key={i.id} className="pt-2 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-semibold text-foreground">{i.round}</span>
                              <span className="text-muted-foreground ml-2">· {fmtDateTime(i.scheduledAt)}</span>
                              <span className="text-muted-foreground ml-2 uppercase text-2xs bg-muted px-1.5 py-0.5 rounded">
                                {i.mode}
                              </span>
                            </div>
                            {i.link && (
                              <Button asChild size="xs" variant="primary">
                                <a href={i.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                                  <Video className="h-3 w-3" />
                                  <span>Join Interview</span>
                                </a>
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
