'use client';

import type { ComponentProps } from 'react';
import { CommunityComposer } from '@/components/feed/CommunityComposer';

type FeedComposerToggleProps = ComponentProps<typeof CommunityComposer>;

export function FeedComposerToggle(props: FeedComposerToggleProps) {
  return <CommunityComposer {...props} />;
}
