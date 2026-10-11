import Workspace from '@/components/workspace';
import { notFound } from 'next/navigation';
export default async function Page({ params }: { params: Promise<{ view?: string[] }> }) {
  const { view } = await params;
  const route = view?.[0] || 'overview';
  if ((view?.length || 0) > (['rooms','join'].includes(route)?2:1) || !['overview','courses','timetable','deadlines','settings','attendance','gpa-planner','rooms','join','notifications','rules','academics'].includes(route)) notFound();
  return <Workspace view={route} detail={view?.[1] || ''} />;
}
