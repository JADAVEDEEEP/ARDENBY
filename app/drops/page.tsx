import { getServerDrops } from '@/lib/server-catalog';

import { DropsClient } from './drops-client';

// Cached HTML with the drops already in it, rebuilt in the background at most once a minute.
export const revalidate = 60;

export default async function DropsPage() {
  return <DropsClient initialDrops={await getServerDrops()} />;
}
