import { Missing } from '@/components/ui/Missing';
import { TEXT_NO_MATCH } from '@/lib/service/deps';

export default function NotFound() {
  return <Missing text={TEXT_NO_MATCH} />;
}
