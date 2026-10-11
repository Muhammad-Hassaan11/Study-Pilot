import type { GradeRule } from './academic-types';
import type { StudyData } from './model';

export const FIXED_GRADING_ID = 'studypilot-fixed-4-point';
export function fixedGradingRule(): GradeRule {
  return {
    id: FIXED_GRADING_ID, familyId: FIXED_GRADING_ID, version: 1,
    name: 'Fixed grading scale', scale: '4', maxPoints: '4', rounding: 'none',
    createdAt: '2026-10-06T00:00:00.000Z',
    bands: [
      ['F','0','0.00'], ['D','50','1.00'], ['D+','54','1.30'],
      ['C-','58','1.66'], ['C','61','2.00'], ['C+','64','2.33'],
      ['B-','68','2.66'], ['B','71','3.00'], ['B+','75','3.33'],
      ['A-','80','3.66'], ['A','85','4.00'],
    ].map(([label,lower,points]) => ({label,lower,points})),
  };
}

// Keep historical rule records and raw assessment marks; all current calculations
// use the one product-wide scale. Running this migration again is a no-op.
export function applyFixedGrading(data: StudyData): StudyData {
  const result=structuredClone(data), rule=fixedGradingRule();
  result.gradeRules=[...result.gradeRules.filter(r=>r.id!==FIXED_GRADING_ID),rule];
  for (const course of result.courses) {
    if (course.gradeRuleId!==FIXED_GRADING_ID) {
      if (course.gradeRuleId) course.ruleHistory.push({from:course.gradeRuleId,to:FIXED_GRADING_ID,at:rule.createdAt});
      course.gradeRuleId=FIXED_GRADING_ID;
      if (course.target?.kind==='grade') course.target.value=course.target.value.replaceAll('\u2212','-');
    }
  }
  for (const period of result.periods) if (period.goalRuleId || period.goal) period.goalRuleId=FIXED_GRADING_ID;
  return result;
}
