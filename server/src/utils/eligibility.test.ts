import { describe, expect, it } from 'vitest';
import { checkEligibility } from './eligibility';

describe('checkEligibility', () => {
  const student = { cgpa: 7.5, backlogs: 1, departmentId: 'cse', graduationYear: 2027 };
  it('passes when no rules are set', () => {
    expect(checkEligibility({}, student).eligible).toBe(true);
  });
  it('fails on low CGPA and explains why', () => {
    const r = checkEligibility({ minCgpa: 8 }, student);
    expect(r.eligible).toBe(false);
    expect(r.reasons[0]).toMatch(/CGPA/);
  });
  it('fails on backlogs, department and year together', () => {
    const r = checkEligibility({ maxBacklogs: 0, eligibleDepartmentIds: ['ece'], eligibleGradYears: [2026] }, student);
    expect(r.reasons).toHaveLength(3);
  });
});
