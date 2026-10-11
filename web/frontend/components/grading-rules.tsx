import type { GradeRule } from '@/lib/academic-types';
import { fixedGradingRule } from '@/lib/fixed-grading';
import type { AcademicProps } from './academic-shared';

export function RulePreview({rule}:{rule:GradeRule}) {
  const rows=[...rule.bands].reverse();
  return <div className="fixed-grade-grid">{[rows.slice(0,6),rows.slice(6)].map((group,index)=><table className="academic-table" key={index}><caption className="sr-only">Fixed grading scale {index+1}</caption><thead><tr><th scope="col">Grade</th><th scope="col">GPA</th><th scope="col">Marks</th></tr></thead><tbody>{group.map(b=>{const i=rule.bands.indexOf(b),upper=i===rule.bands.length-1?100:Number(rule.bands[i+1].lower)-1;return <tr key={b.label}><th scope="row"><span className={`fixed-grade-badge ${Number(b.lower)>=71?'grade-high':Number(b.lower)>=64?'grade-mid':Number(b.lower)>=54?'grade-low':Number(b.lower)>=50?'grade-pass':'grade-fail'}`}>{b.label}</span></th><td><strong>{Number(b.points).toFixed(2)}</strong></td><td>{b.lower}&ndash;{upper}</td></tr>;})}</tbody></table>)}</div>;
}
export default function GradingRules(_props:AcademicProps) {
  return <section className="panel" id="grading-rules"><div className="panel-heading"><h2>Grades &amp; GPA scale</h2><span className="pill">Fixed &middot; 4.00 GPA</span></div><div className="details-content"><p className="fine">Applied automatically to every course. Grade boundaries and GPA points cannot be edited.</p><RulePreview rule={fixedGradingRule()}/><p className="fine">Ranges show whole marks. Decimal percentages stay in the same band until the next threshold (84.99% is A-; 85% is A). Marks are not rounded up before grading.</p><p className="fine">Semester GPA = total (course grade points &times; course credits) &divide; total included credits.</p></div></section>;
}
