import { documentFile } from '../platform/documentFile.ts';

/** The routes of the tabs. */
export type Tab = 'index' | 'decks' | 'cards';

type ViewSettings = {
  showCollectionImages: boolean;
  showDeckImages: boolean;
  showPictures: boolean;
  tab: Tab;
};

const settingsFile = () => documentFile('view-settings.json');

/** Without readable settings: collections with their pictures, each opening as a list, and decks as images. */
function loadSettings(): ViewSettings {
  try {
    const file = settingsFile();
    if (file.exists) {
      const saved: Partial<ViewSettings> = JSON.parse(file.textSync());
      return {
        showCollectionImages: saved.showCollectionImages === true,
        showDeckImages: saved.showDeckImages !== false,
        showPictures: saved.showPictures !== false,
        tab: saved.tab === 'cards' || saved.tab === 'decks' ? saved.tab : 'index',
      };
    }
  } catch (error) {
    console.warn('Could not read the view settings', error);
  }
  return { showCollectionImages: false, showDeckImages: true, showPictures: true, tab: 'index' };
}

function saveSettings(changes: Partial<ViewSettings>) {
  const settings: ViewSettings = { ...loadSettings(), ...changes };
  try {
    settingsFile().writeSync(JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save the view settings', error);
  }
}

/** Whether collections were last shown as images. */
export const loadShowCollectionImages = () => loadSettings().showCollectionImages;
export const saveShowCollectionImages = (showCollectionImages: boolean) =>
  saveSettings({ showCollectionImages });

/** Whether decks were last shown as images. */
export const loadShowDeckImages = () => loadSettings().showDeckImages;
export const saveShowDeckImages = (showDeckImages: boolean) => saveSettings({ showDeckImages });

/** Whether the list of collections has the primary picture of each. */
export const loadShowPictures = () => loadSettings().showPictures;
export const saveShowPictures = (showPictures: boolean) => saveSettings({ showPictures });

/** The tab that was last open. */
export const loadLastTab = () => loadSettings().tab;
export const saveLastTab = (tab: Tab) => saveSettings({ tab });
