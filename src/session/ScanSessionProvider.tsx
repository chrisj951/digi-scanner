import { createContext, use, useReducer, type Dispatch, type ReactNode } from 'react';

import {
  EMPTY_SESSION,
  scanSessionReducer,
  type ScanSession,
  type ScanSessionAction,
} from './scanSession.ts';

type ScanSessionContextValue = { session: ScanSession; dispatch: Dispatch<ScanSessionAction> };

const ScanSessionContext = createContext<ScanSessionContextValue | null>(null);

/** Shares the cards scanned since the app was opened between screens. */
export function ScanSessionProvider({ children }: { children: ReactNode }) {
  const [session, dispatch] = useReducer(scanSessionReducer, EMPTY_SESSION);
  return <ScanSessionContext value={{ session, dispatch }}>{children}</ScanSessionContext>;
}

export function useScanSession(): ScanSessionContextValue {
  const value = use(ScanSessionContext);
  if (!value) throw new Error('useScanSession must be used inside a ScanSessionProvider');
  return value;
}
