import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';

import { isWindowsApp } from '../platform/isWindowsApp.ts';

/**
 * While active, Android's back gesture calls `onBack` instead of leaving the screen. It only counts
 * while the screen is shown, not when another one lies on top. `onBack` must keep its identity.
 */
export function useBackAction(isActive: boolean, onBack: () => void) {
  useFocusEffect(
    useCallback(() => {
      if (!isActive || isWindowsApp) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => subscription.remove();
    }, [isActive, onBack]),
  );
}
