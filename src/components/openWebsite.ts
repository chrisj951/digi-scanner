import { Linking } from 'react-native';

import { showAlert } from '../platform/showAlert.ts';

export async function openWebsite(name: string, url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    showAlert(`Could not open ${name}`, 'Check that a web browser is installed.');
  }
}
