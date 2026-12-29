import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { findUnsaved, isMatched, saveUnsaved, toSavedVersion } from './autoSave.ts';
import {
  deleteFromDrive,
  DriveError,
  isStoredIn,
  listDriveFiles,
  loadFromDrive,
  saveToDrive,
  type DriveFile,
} from './driveFiles.ts';
import { loadDriveSettings, saveDriveSettings, type DriveSettings } from './driveSettings.ts';
import {
  connectAccount,
  disconnectAccount,
  getAccount,
  isGoogleAvailable,
} from './googleAccount.ts';

const CONNECTING = 'Connecting…';
/** How long nothing may change before saving, so that scanning a stack is not many saves. */
const AUTO_SAVE_DELAY_MS = 5000;

class NotConnectedError extends Error {}

function describeFailure(error: unknown): string {
  if (error instanceof NotConnectedError) return 'Connect Google Drive again to keep saving.';
  return error instanceof DriveError
    ? `Google Drive refused this: ${error.message}`
    : 'Something went wrong. Check your connection and try again.';
}

/** The connected Google account with the collections on its Drive. Does one thing at a time. */
function useDriveState() {
  const { collections, load: putOnPhone } = useCollections();
  const [account, setAccount] = useState<string | null>(null);
  /** Null until the list has been downloaded. */
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  /** What is happening now, if anything. */
  const [activity, setActivity] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [settings, setSettings] = useState(loadDriveSettings);
  /** Ids of collections that also changed on Drive, so the user has to pick a version. */
  const [conflicts, setConflicts] = useState<string[]>([]);
  /** Saving automatically waits while the user decides about replacing something. */
  const [isAsking, setIsAsking] = useState(false);
  /** The collections at the last automatic save, which is not repeated until they change. */
  const [attempted, setAttempted] = useState<Collection[] | null>(null);

  const queue = useRef(Promise.resolve());
  /** The same as the state, but also up to date in the middle of a task. */
  const latestSettings = useRef(settings);

  const isAutoSaving = settings.autoSave && isGoogleAvailable();
  const unsaved = useMemo(
    () => (isAutoSaving ? findUnsaved(collections, settings.saved) : []),
    [isAutoSaving, collections, settings.saved],
  );
  /** Collections deleted on this phone, but not yet on Drive. Ones that are here again stay. */
  const findDeleted = ({ deleted, saved }: DriveSettings) =>
    deleted.filter((id) => id in saved && collections.every((collection) => collection.id !== id));
  const hasChanges = unsaved.length > 0 || findDeleted(settings).length > 0;
  const isUnsaved = (id: string) => unsaved.some((collection) => collection.id === id);

  function run(description: string, task: () => Promise<void>): Promise<void> {
    setActivity(description);
    queue.current = queue.current.then(async () => {
      setActivity(description);
      setFailure(null);
      try {
        await task();
      } catch (error) {
        console.warn('Google Drive:', description, error);
        setFailure(describeFailure(error));
      }
      setActivity(null);
    });
    return queue.current;
  }

  function changeSettings(change: Partial<DriveSettings>) {
    latestSettings.current = { ...latestSettings.current, ...change };
    setSettings(latestSettings.current);
    saveDriveSettings(latestSettings.current);
  }

  const settle = (id: string) => setConflicts((ids) => ids.filter((other) => other !== id));

  /** Remembers that a collection is now the same on this phone and on Drive. */
  function remember(collection: Collection, file: DriveFile) {
    const { saved, deleted } = latestSettings.current;
    const stillNeeded = Object.entries(saved).filter(
      ([key]) => deleted.includes(key) || collections.some(({ id }) => id === key),
    );
    changeSettings({
      saved: {
        ...Object.fromEntries(stillNeeded),
        [collection.id]: toSavedVersion(collection, file),
      },
    });
    settle(collection.id);
  }

  function putFile(file: DriveFile, replacedId = file.fileId) {
    setFiles((current) => [
      file,
      ...current!.filter(({ fileId }) => fileId !== file.fileId && fileId !== replacedId),
    ]);
  }

  function dropFile({ fileId }: DriveFile) {
    setFiles((current) => current!.filter((file) => file.fileId !== fileId));
  }

  /** Deletes the files of deleted collections, unless something else has changed them. */
  async function deleteFiles(ids: string[], listed: DriveFile[]) {
    for (const id of ids) {
      const file = listed.find(({ collectionId }) => collectionId === id);
      if (file && file.savedAt === latestSettings.current.saved[id]?.savedAt) {
        await deleteFromDrive(file);
        dropFile(file);
      }
      const { [id]: _, ...saved } = latestSettings.current.saved;
      const deleted = latestSettings.current.deleted.filter((other) => other !== id);
      changeSettings({ saved, deleted });
    }
  }

  async function openAccount(found: string | null): Promise<DriveFile[] | null> {
    setAccount(found);
    if (!found) return null;
    const listed = await listDriveFiles();
    setFiles(listed);
    return listed;
  }

  /** Finds files that match without this phone knowing it, such as ones saved by another phone. */
  async function recognize(listed: DriveFile[]) {
    for (const collection of collections) {
      const file = listed.find(({ collectionId }) => collectionId === collection.id);
      if (
        file?.cardCount === collection.scans.length &&
        !isMatched(collection, file, latestSettings.current.saved) &&
        (await isStoredIn(file, collection))
      ) {
        remember(collection, file);
      }
    }
  }

  const saveAutomatically = useEffectEvent(() => {
    if (!hasChanges || activity !== null || isAsking) return;
    setAttempted(collections);
    void run('Saving changes…', async () => {
      // Those deleted from here on may still be saved below, so they wait for the next time.
      const deleted = findDeleted(latestSettings.current);
      const listed = await openAccount(await getAccount());
      if (!listed) throw new NotConnectedError();
      const { saved } = latestSettings.current;
      setConflicts(
        await saveUnsaved(unsaved, saved, listed, (collection, file) => {
          remember(collection, file);
          putFile(file);
        }),
      );
      await deleteFiles(deleted, listed);
    });
  });

  const isDue = hasChanges && activity === null && !isAsking && attempted !== collections;
  useEffect(() => {
    if (!isDue) return;
    const timer = setTimeout(() => saveAutomatically(), AUTO_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isDue, collections]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      // Android may stop the app soon after it is left, so there is no time to wait.
      if (state === 'background') saveAutomatically();
      // Whatever failed before may work now.
      if (state === 'active') setAttempted(null);
    });
    return () => subscription.remove();
  }, []);

  return {
    account,
    files,
    activity,
    failure,
    isAutoSaving,
    isUnsaved,
    hasConflict: (id: string) => isUnsaved(id) && conflicts.includes(id),
    /** Why collections are not being saved automatically, if so. */
    problem: conflicts.some(isUnsaved)
      ? 'A collection was also changed on Google Drive. Choose which version to keep.'
      : failure && hasChanges
        ? 'Your last changes are not saved to Google Drive yet.'
        : null,
    setIsAsking,
    setAutoSave: (autoSave: boolean) => {
      changeSettings({ autoSave });
      setAttempted(null);
    },
    isMatched: (collection: Collection, file: DriveFile) =>
      isMatched(collection, file, settings.saved),
    open: () =>
      run(CONNECTING, async () => {
        const deleted = findDeleted(latestSettings.current);
        const listed = await openAccount(await getAccount());
        if (!listed) return;
        await recognize(listed);
        await deleteFiles(deleted, listed);
      }),
    connect: () =>
      run(CONNECTING, async () => {
        const connected = await connectAccount();
        if (connected) {
          // It may be another account, with other files.
          changeSettings({ saved: {}, deleted: [] });
          setConflicts([]);
          setAttempted(null);
        }
        await recognize((await openAccount(connected)) ?? []);
      }),
    refresh: () =>
      run('Refreshing…', async () => {
        const deleted = findDeleted(latestSettings.current);
        const listed = await listDriveFiles();
        setFiles(listed);
        await recognize(listed);
        await deleteFiles(deleted, listed);
      }),
    disconnect: () =>
      run('Disconnecting…', async () => {
        await disconnectAccount();
        changeSettings({ autoSave: false, saved: {}, deleted: [] });
        setConflicts([]);
        setAccount(null);
        setFiles(null);
      }),
    save: (collection: Collection, existing: DriveFile | null) =>
      run(`Saving ${collection.name}…`, async () => {
        const file = await saveToDrive(collection, existing);
        remember(collection, file);
        putFile(file, existing?.fileId);
      }),
    /** Downloads a collection without changing anything. */
    read: (file: DriveFile, onRead: (collection: Collection) => void) =>
      run(`Reading ${file.name}…`, async () => onRead(await loadFromDrive(file))),
    load: (file: DriveFile) =>
      run(`Loading ${file.name}…`, async () => {
        const collection = await loadFromDrive(file);
        putOnPhone(collection);
        const { deleted } = latestSettings.current;
        changeSettings({ deleted: deleted.filter((id) => id !== collection.id) });
        remember(collection, file);
      }),
    remove: (file: DriveFile) =>
      run(`Deleting ${file.name}…`, async () => {
        await deleteFromDrive(file);
        settle(file.collectionId);
        dropFile(file);
      }),
    /** Whether deleting a collection on this phone also deletes a file on Drive. */
    hasOwnFile: (id: string) => id in settings.saved && !conflicts.includes(id),
    /** Deletes the file of a collection that is deleted on this phone, as soon as possible. */
    collectionDeleted: (id: string) => {
      const { saved, deleted } = latestSettings.current;
      // It may be being saved for the first time right now.
      if (id in saved || activity !== null) changeSettings({ deleted: [...deleted, id] });
    },
  };
}

const DriveContext = createContext<ReturnType<typeof useDriveState> | null>(null);

/** Shares Google Drive between screens, and saves to it automatically if the user wants that. */
export function DriveProvider({ children }: { children: ReactNode }) {
  return <DriveContext value={useDriveState()}>{children}</DriveContext>;
}

export function useDrive() {
  const value = use(DriveContext);
  if (!value) throw new Error('useDrive must be used inside a DriveProvider');
  return value;
}
