import { ChoiceStep } from '@/features/onboarding/choice-step';
import { useSteps } from '@/features/onboarding/provider';
import { configFor } from '@/features/role/config';

export default function ContextStep() {
  const { draft } = useSteps(), { question, hint, contexts } = configFor(draft.role);
  return <ChoiceStep step="context" title={question} detail={hint} options={contexts} chosen={draft.context} choose={id => ({ type: 'context', context: id })} />;
}
