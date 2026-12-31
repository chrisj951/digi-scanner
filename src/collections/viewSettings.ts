import { documentFile } from '../platform/documentFile.ts';

/** The routes of the tabs. */
export type Tab = 'index' | 'cards';

type ViewSettings = { showImages: boolean; showPictures: boolean; tab: Tab };

const settingsFile = () => documentFile('view-settings.json');

/** Without readable settings: the collections with their pictures, and each of them as a list. */
function loadSettings(): ViewSettings {
  try {
    const file = settingsFile();
    if (file.exists) {
      const { showImages, showPictures, tab }: Partial<ViewSettings> = JSON.parse(file.textSync());
      return {
        showImages: showImages === true,
        showPictures: showPictures !== false,
        tab: tab === 'cards' ? 'cards' : 'index',
      };
    }
  } catch (error) {
    console.warn('Could not read the view settings', error);
  }
  return { showImages: false, showPictures: true, tab: 'index' };
}

function saveSettings(changes: Partial<ViewSettings>) {
  const settings: ViewSettings = { ...loadSettings(), ...changes };
  try {
    settingsFile().writeSync(JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save the view settings', error);
  }
}

/** Whether collections and decks were last shown as images. */
export const loadShowImages = () => loadSettings().showImages;
export const saveShowImages = (showImages: boolean) => saveSettings({ showImages });

/** Whether the list of collections has the primary picture of each. */
export const loadShowPictures = () => loadSettings().showPictures;
export const saveShowPictures = (showPictures: boolean) => saveSettings({ showPictures });

/** The tab that was last open. */
export const loadLastTab = () => loadSettings().tab;
export const saveLastTab = (tab: Tab) => saveSettings({ tab });
