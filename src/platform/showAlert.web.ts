import type { AlertButton } from 'react-native';

/** `Alert` does nothing on the web, so this opens a Windows dialog. */
export async function showAlert(
  title: string,
  message: string,
  buttons: AlertButton[] = [{ text: 'OK' }],
): Promise<void> {
  const pressed = await window.desktop.ask({
    title,
    message,
    buttons: buttons.map(({ text }) => text!),
    cancelId: Math.max(
      0,
      buttons.findIndex(({ style }) => style === 'cancel'),
    ),
  });
  buttons[pressed].onPress?.();
}
