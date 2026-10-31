import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import type { WorkoutSession } from '../model';
import type { MuscleGroup } from '../catalog';
import { GroupIcon } from '../icons';

export function RecentMomentsList({ sessions }: { sessions: WorkoutSession[] }) {
  const { colors } = useStudyTheme();
  if (!sessions.length) {
    return (
      <Card style={{ padding: 20, gap: 8 }}>
        <Txt variant="section">No workouts yet</Txt>
        <Txt variant="muted">
          Tap “Log workout” above to record your first session.
        </Txt>
      </Card>
    );
  }
  return (
    <Card style={{ padding: 0 }}>
      {sessions.map((session, index) => (
        <Touch
          key={session.id}
          label={`Open workout from ${relative(session.startedAt)}, felt ${session.feeling}`}
          onPress={() =>
            router.push({
              pathname: '/wellness-session/[sessionId]' as never,
              params: { sessionId: session.id },
            })
          }
          style={{
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderTopWidth: index === 0 ? 0 : 1,
            borderTopColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.tileMutedBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GroupIcon group={dominantGroup(session)} size={20} color={colors.tileMutedFg} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="section" style={{ fontSize: 17 }}>
              {sessionTitle(session)}
            </Txt>
            <Txt variant="small">{relative(session.startedAt)}</Txt>
          </View>
          <Icon name="chevron" size={18} color={colors.secondary} />
        </Touch>
      ))}
    </Card>
  );
}

function sessionTitle(session: WorkoutSession): string {
  const groups = new Set(session.exercises.map((e) => e.group));
  if (groups.has('chest') && groups.has('back')) return 'Upper body workout';
  if (groups.size === 1) {
    const g = [...groups][0];
    return `${g.charAt(0).toUpperCase() + g.slice(1)} workout`;
  }
  return 'Workout';
}

function dominantGroup(session: WorkoutSession): MuscleGroup {
  const counts = new Map<MuscleGroup, number>();
  for (const ex of session.exercises) counts.set(ex.group, (counts.get(ex.group) ?? 0) + 1);
  let best: MuscleGroup = session.exercises[0]?.group ?? 'chest';
  let max = 0;
  for (const [g, c] of counts) if (c > max) { best = g; max = c; }
  return best;
}

function relative(timestamp: number): string {
  const now = Date.now();
  const diffDays = Math.floor((now - timestamp) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
