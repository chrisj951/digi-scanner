import { useCallback, useEffect, useState } from 'react';

import type { Collection } from '../collections/collection.ts';
import {
  deleteFromDrive,
  DriveError,
  listDriveFiles,
  loadFromDrive,
  saveToDrive,
  type DriveFile,
} from './driveFiles.ts';
import { connectAccount, disconnectAccount, getAccount } from './googleAccount.ts';

const CONNECTING = 'Connecting…';

function describeFailure(error: unknown): string {
  return error instanceof DriveError
    ? `Google Drive refused this: ${error.message}`
    : 'Something went wrong. Check your connection and try again.';
}

async function openDrive(
  findAccount: () => Promise<string | null>,
  onAccount: (account: string | null) => void,
  onFiles: (files: DriveFile[]) => void,
) {
  const account = await findAccount();
  onAccount(account);
  if (account) onFiles(await listDriveFiles());
}

/** The connected Google account with the collections on its Drive. Does one thing at a time. */
export function useDrive() {
  const [account, setAccount] = useState<string | null>(null);
  /** Null until the list has been downloaded. */
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  /** What is happening now, if anything. */
  const [activity, setActivity] = useState<string | null>(CONNECTING);
  const [failure, setFailure] = useState<string | null>(null);

  const finish = useCallback(
    (description: string, task: Promise<void>) =>
      task
        .catch((error) => {
          console.warn('Google Drive:', description, error);
          setFailure(describeFailure(error));
        })
        .finally(() => setActivity(null)),
    [],
  );

  useEffect(() => {
    void finish(CONNECTING, openDrive(getAccount, setAccount, setFiles));
  }, [finish]);

  function run(description: string, task: () => Promise<void>) {
    setActivity(description);
    setFailure(null);
    return finish(description, task());
  }

  const without = (fileId: string) => files!.filter((file) => file.fileId !== fileId);

  return {
    account,
    files,
    activity,
    failure,
    connect: () => run(CONNECTING, () => openDrive(connectAccount, setAccount, setFiles)),
    refresh: () => run('Refreshing…', async () => setFiles(await listDriveFiles())),
    disconnect: () =>
      run('Disconnecting…', async () => {
        await disconnectAccount();
        setAccount(null);
        setFiles(null);
      }),
    save: (collection: Collection, existing: DriveFile | null) =>
      run(`Saving ${collection.name}…`, async () => {
        const saved = await saveToDrive(collection, existing);
        setFiles([saved, ...without(existing?.fileId ?? saved.fileId)]);
      }),
    load: (file: DriveFile, onLoaded: (collection: Collection) => void) =>
      run(`Loading ${file.name}…`, async () => onLoaded(await loadFromDrive(file))),
    remove: (file: DriveFile) =>
      run(`Deleting ${file.name}…`, async () => {
        await deleteFromDrive(file);
        setFiles(without(file.fileId));
      }),
  };
}
