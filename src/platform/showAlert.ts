import { Alert, type AlertButton } from 'react-native';

export function showAlert(
  ...args: [title: string, message: string, buttons?: AlertButton[]]
): void {
  Alert.alert(...args);
}
