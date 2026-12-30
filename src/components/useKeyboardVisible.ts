import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Whether the on-screen keyboard is open. Never on Windows, which has none. */
export function useKeyboardVisible(): boolean {
  const [isVisible, setIsVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', () => setIsVisible(true)),
      Keyboard.addListener('keyboardDidHide', () => setIsVisible(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return isVisible;
}
