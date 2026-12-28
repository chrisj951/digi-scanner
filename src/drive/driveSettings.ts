import { File, Paths } from 'expo-file-system';

import type { SavedVersions } from './autoSave.ts';

export type DriveSettings = {
  /** Whether changed collections are saved without asking. */
  autoSave: boolean;
  saved: SavedVersions;
};

const settingsFile = () => new File(Paths.document, 'drive-settings.json');

/**
 * Without readable settings, saving automatically is off and nothing is known about earlier
 * saves. That is safe: files on Drive are then compared before they are replaced.
 */
export function loadDriveSettings(): DriveSettings {
  try {
    const file = settingsFile();
    if (file.exists) {
      const { autoSave, saved }: DriveSettings = JSON.parse(file.textSync());
      return { autoSave: autoSave === true, saved: { ...saved } };
    }
  } catch (error) {
    console.warn('Could not read the Google Drive settings', error);
  }
  return { autoSave: false, saved: {} };
}

export function saveDriveSettings(settings: DriveSettings) {
  try {
    settingsFile().writeSync(JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save the Google Drive settings', error);
  }
}
