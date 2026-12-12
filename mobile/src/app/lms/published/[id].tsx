import { router, useLocalSearchParams } from 'expo-router';
import { Preview } from '@/features/lms/preview';
import { useLms } from '@/features/lms/provider';
import { NotAvailable, Placeholder } from '@/features/lms/ui';
import { useRead } from '@/features/lms/use-read';

/** A published item, read-only, as a student sees it. */
export default function LmsPublished() {
  const { id } = useLocalSearchParams<{ id: string }>(), { zone } = useLms();
  const { result, now, reload } = useRead(id, async (from) => {
    const item = await from.item(id, 'teach');
    const { course } = await from.course(item.courseId, 'teach');
    return { item, course };
  });
  if (result.state === 'loading') return <Placeholder label="Opening the page" lines={3} cards={[1]} />;
  if (result.state === 'failed') return <NotAvailable retry={reload} />;
  return <Preview {...result.value} now={now} zone={zone} close={false} onClose={() => (router.canGoBack() ? router.back() : router.replace('/lms/teach' as never))} />;
}
