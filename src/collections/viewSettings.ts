import { documentFile } from '../platform/documentFile.ts';

type ViewSettings = { showImages: boolean };

const settingsFile = () => documentFile('view-settings.json');

/** Whether collections and decks were last shown as images. Without readable settings, as a list. */
export function loadShowImages(): boolean {
  try {
    const file = settingsFile();
    if (file.exists) {
      const { showImages }: ViewSettings = JSON.parse(file.textSync());
      return showImages === true;
    }
  } catch (error) {
    console.warn('Could not read the view settings', error);
  }
  return false;
}

export function saveShowImages(showImages: boolean) {
  const settings: ViewSettings = { showImages };
  try {
    settingsFile().writeSync(JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save the view settings', error);
  }
}
