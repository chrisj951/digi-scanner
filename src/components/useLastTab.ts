import { usePathname, useRouter } from 'expo-router';
import { useLayoutEffect, useState } from 'react';

import { loadLastTab, saveLastTab, type Tab } from '../collections/viewSettings.ts';

/** Opens the app on the tab that was last open. Returns a function to call when a tab is shown. */
export function useLastTab(): (tab: Tab) => void {
  const router = useRouter();
  const pathname = usePathname();
  // Read before the first tab is shown, as that replaces what was saved.
  const [opensCards] = useState(() => pathname === '/' && loadLastTab() === 'cards');
  useLayoutEffect(() => {
    if (opensCards) router.navigate('/cards');
  }, [opensCards, router]);
  return saveLastTab;
}
