import { ROLES, type Role } from '@/features/foundation/model';
import { ChoiceStep } from '@/features/onboarding/choice-step';
import { useSteps } from '@/features/onboarding/provider';
import { roleConfigs } from '@/features/role/config';

const options = ROLES.map(id => ({ id, emoji: roleConfigs[id].emoji, title: roleConfigs[id].label, detail: roleConfigs[id].detail }));
export default function RoleStep() {
  const { draft } = useSteps();
  return <ChoiceStep step="role" title="Who are you here as?" detail="We'll set up Kaivo around your day." options={options} chosen={draft.role} choose={id => ({ type: 'role', role: id as Role })} />;
}
