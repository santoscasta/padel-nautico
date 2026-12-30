import type { StatusTag } from '@/lib/domain/match';
import { cn } from '@/lib/utils/cn';

export const Tag = ({ tag, className }: { tag: StatusTag; className?: string }) => (
  <span className={cn('banderola max-w-full', `tono-${tag.tone}`, className)}>{tag.text}</span>
);
