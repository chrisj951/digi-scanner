import type { Collection } from '../collections/collection.ts';
import { readCollectionFile, writeCollectionFile } from './collectionFile.ts';
import { discardAccessToken, getAccessToken } from './googleAccount.ts';

const FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_NAME = 'Digi Scanner';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
/** Marks this app's files, so they are found even after being renamed or moved. */
const KIND = 'digiScannerKind';
const FILE_FIELDS = 'id,name,modifiedTime,trashed,properties';

/** A collection saved on Google Drive. */
export type DriveFile = {
  fileId: string;
  collectionId: string;
  name: string;
  cardCount: number;
  savedAt: number;
};

type ApiFile = {
  id: string;
  name: string;
  modifiedTime: string;
  trashed: boolean;
  properties: { collectionId: string; cardCount: string };
};

/** Google Drive answered, but refused the request. */
export class DriveError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(
  url: string,
  query: Record<string, string>,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<Response> {
  const send = async () => {
    const token = await getAccessToken();
    const response = await fetch(`${url}?${new URLSearchParams(query)}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) await discardAccessToken(token);
    return response;
  };
  let response = await send();
  if (response.status === 401) response = await send();
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new DriveError(response.status, body?.error?.message ?? `Error ${response.status}`);
  }
  return response;
}

const jsonBody = (method: string, content: object) => ({
  method,
  headers: { 'Content-Type': 'application/json; charset=UTF-8' },
  body: JSON.stringify(content),
});

function toDriveFile({ id, name, modifiedTime, properties }: ApiFile): DriveFile {
  return {
    fileId: id,
    collectionId: properties.collectionId,
    name: name.replace(/\.json$/i, ''),
    cardCount: Number(properties.cardCount),
    savedAt: Date.parse(modifiedTime),
  };
}

const ofKind = (kind: string) =>
  `properties has { key='${KIND}' and value='${kind}' } and trashed = false`;

/** Lists all saved collections, last saved first. */
export async function listDriveFiles(): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const response = await request(FILES_URL, {
      q: ofKind('collection'),
      orderBy: 'modifiedTime desc',
      pageSize: '1000',
      fields: `nextPageToken,files(${FILE_FIELDS})`,
      ...(pageToken && { pageToken }),
    });
    const page: { files: ApiFile[]; nextPageToken?: string } = await response.json();
    files.push(...page.files.map(toDriveFile));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return files;
}

async function findOrCreateFolder(): Promise<string> {
  const found = await request(FILES_URL, {
    q: ofKind('folder'),
    orderBy: 'createdTime',
    fields: 'files(id)',
  });
  const { files }: { files: { id: string }[] } = await found.json();
  if (files.length > 0) return files[0].id;

  const created = await request(
    FILES_URL,
    { fields: 'id' },
    jsonBody('POST', {
      name: FOLDER_NAME,
      mimeType: FOLDER_TYPE,
      properties: { [KIND]: 'folder' },
    }),
  );
  return (await created.json()).id;
}

async function upload(
  method: 'POST' | 'PATCH',
  url: string,
  collection: Collection,
  metadata: object,
): Promise<ApiFile> {
  const boundary = 'digi-scanner-part';
  const fullMetadata = {
    name: `${collection.name}.json`,
    mimeType: 'application/json',
    properties: {
      [KIND]: 'collection',
      collectionId: collection.id,
      cardCount: String(collection.scans.length),
    },
    ...metadata,
  };
  const parts = [JSON.stringify(fullMetadata), writeCollectionFile(collection)];
  const response = await request(
    url,
    { uploadType: 'multipart', fields: FILE_FIELDS },
    {
      method,
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: [
        ...parts.map(
          (part) =>
            `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${part}\r\n`,
        ),
        `--${boundary}--`,
      ].join(''),
    },
  );
  return response.json();
}

/** Replaces the existing file. Returns null if it is gone. */
async function replaceFile(fileId: string, collection: Collection): Promise<ApiFile | null> {
  try {
    // It may have been moved to the trash since it was listed.
    const file = await upload('PATCH', `${UPLOAD_URL}/${fileId}`, collection, { trashed: false });
    // It is still in the trash if its folder is.
    return file.trashed ? null : file;
  } catch (error) {
    if (error instanceof DriveError && error.status === 404) return null;
    throw error;
  }
}

/** Saves a collection, replacing the file it was saved to before, if any. */
export async function saveToDrive(
  collection: Collection,
  existing: DriveFile | null,
): Promise<DriveFile> {
  const replaced = existing && (await replaceFile(existing.fileId, collection));
  if (replaced) return toDriveFile(replaced);
  const folder = await findOrCreateFolder();
  return toDriveFile(await upload('POST', UPLOAD_URL, collection, { parents: [folder] }));
}

/** Whether a file has exactly this collection in it. */
export async function isStoredIn(
  { fileId, name }: DriveFile,
  collection: Collection,
): Promise<boolean> {
  const response = await request(`${FILES_URL}/${fileId}`, { alt: 'media' });
  const content = await response.text();
  try {
    const stored = { ...readCollectionFile(content), name };
    return writeCollectionFile(stored) === writeCollectionFile(collection);
  } catch {
    return false; // Someone edited the file.
  }
}

/** Downloads a collection, under the name that its file has now. */
export async function loadFromDrive({ fileId, name }: DriveFile): Promise<Collection> {
  const response = await request(`${FILES_URL}/${fileId}`, { alt: 'media' });
  return { ...readCollectionFile(await response.text()), name };
}

/** Moves a file to the trash, where Google keeps it for 30 days. */
export async function deleteFromDrive({ fileId }: DriveFile): Promise<void> {
  await request(`${FILES_URL}/${fileId}`, { fields: 'id' }, jsonBody('PATCH', { trashed: true }));
}
