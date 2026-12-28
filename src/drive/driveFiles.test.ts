import { changeCollection, createCollection } from '../collections/collection';
import { writeCollectionFile } from './collectionFile';
import {
  deleteFromDrive,
  isStoredIn,
  listDriveFiles,
  loadFromDrive,
  saveToDrive,
} from './driveFiles';
import { discardAccessToken, getAccessToken } from './googleAccount';

jest.mock('./googleAccount', () => ({ getAccessToken: jest.fn(), discardAccessToken: jest.fn() }));

const box = changeCollection(createCollection('box1', 'Böx 1'), {
  type: 'scanned',
  card: { number: 'BT1-010', name: 'Agumon' },
});
const apiFile = {
  id: 'file1',
  name: 'Böx 1.json',
  modifiedTime: '2026-12-28T12:00:00.000Z',
  trashed: false,
  properties: { collectionId: 'box1', cardCount: '1' },
};
const file = {
  fileId: 'file1',
  collectionId: 'box1',
  name: 'Böx 1',
  cardCount: 1,
  savedAt: Date.parse('2026-12-28T12:00:00.000Z'),
};

const fetchMock = jest.fn();
const answer = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  );
/** What was sent in each request, with uploads split into their JSON parts. */
const requests = () =>
  fetchMock.mock.calls.map(([address, { method = 'GET', headers, body }]) => {
    const url = new URL(address);
    const isUpload = headers['Content-Type']?.startsWith('multipart/related');
    return {
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      token: headers.Authorization,
      parts: isUpload
        ? body
            .split('--digi-scanner-part')
            .slice(1, -1)
            .map((part: string) => JSON.parse(part.split('\r\n\r\n')[1]))
        : body && [JSON.parse(body)],
    };
  });

const realFetch = globalThis.fetch;
beforeEach(() => {
  globalThis.fetch = fetchMock;
  fetchMock.mockReset();
  jest.mocked(discardAccessToken).mockReset();
  jest.mocked(getAccessToken).mockReset().mockResolvedValue('token');
});
afterAll(() => {
  globalThis.fetch = realFetch;
});

test('lists the saved collections from every page', async () => {
  answer({ files: [apiFile], nextPageToken: 'more' });
  answer({ files: [{ ...apiFile, id: 'file2' }] });
  await expect(listDriveFiles()).resolves.toEqual([file, { ...file, fileId: 'file2' }]);
  const [first, second] = requests();
  expect(first).toMatchObject({ path: '/drive/v3/files', token: 'Bearer token' });
  expect(first.query.q).toBe(
    "properties has { key='digiScannerKind' and value='collection' } and trashed = false",
  );
  expect(first.query.pageToken).toBeUndefined();
  expect(second.query.pageToken).toBe('more');
});

test('saves the first collection in a new folder', async () => {
  answer({ files: [] });
  answer({ id: 'folder1' });
  answer(apiFile);
  await expect(saveToDrive(box, null)).resolves.toEqual(file);
  const [, folder, upload] = requests();
  expect(folder).toMatchObject({
    method: 'POST',
    parts: [
      {
        name: 'Digi Scanner',
        mimeType: 'application/vnd.google-apps.folder',
        properties: { digiScannerKind: 'folder' },
      },
    ],
  });
  expect(upload).toMatchObject({
    method: 'POST',
    path: '/upload/drive/v3/files',
    query: { uploadType: 'multipart' },
    parts: [
      {
        name: 'Böx 1.json',
        parents: ['folder1'],
        properties: { digiScannerKind: 'collection', collectionId: 'box1', cardCount: '1' },
      },
      JSON.parse(writeCollectionFile(box)),
    ],
  });
});

test('uses the existing folder', async () => {
  answer({ files: [{ id: 'folder1' }] });
  answer(apiFile);
  await saveToDrive(box, null);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(requests()[1].parts[0].parents).toEqual(['folder1']);
});

test('replaces the file that a collection was saved to before', async () => {
  answer(apiFile);
  await expect(saveToDrive(box, file)).resolves.toEqual(file);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [{ method, path, parts }] = requests();
  expect({ method, path }).toEqual({ method: 'PATCH', path: '/upload/drive/v3/files/file1' });
  expect(parts[0].trashed).toBe(false);
  expect(parts[0].parents).toBeUndefined();
});

test.each([
  ['was deleted', { error: { message: 'File not found' } }, 404],
  ['is in a deleted folder', { ...apiFile, trashed: true }, 200],
])('saves a new file when the previous one %s', async (_, body, status) => {
  answer(body, status);
  answer({ files: [{ id: 'folder1' }] });
  answer({ ...apiFile, id: 'file2' });
  await expect(saveToDrive(box, file)).resolves.toEqual({ ...file, fileId: 'file2' });
});

test('does not save a second file when replacing fails', async () => {
  answer({ error: { message: 'Storage is full' } }, 403);
  await expect(saveToDrive(box, file)).rejects.toThrow('Storage is full');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('loads a collection under the name of its file', async () => {
  answer(writeCollectionFile(box));
  await expect(loadFromDrive({ ...file, name: 'Renamed' })).resolves.toEqual({
    ...box,
    name: 'Renamed',
  });
  expect(requests()[0]).toMatchObject({ path: '/drive/v3/files/file1', query: { alt: 'media' } });
});

test('compares a file with a collection', async () => {
  const other = changeCollection(box, { type: 'copyAdded' });
  for (let i = 0; i < 3; i++) answer(writeCollectionFile(box));
  answer('{"version":1,"id":"box1","name":"Böx 1","cards":[{"name":"Agumon","number":"BT1-010"}]}');
  answer('damaged');
  await expect(isStoredIn(file, box)).resolves.toBe(true);
  await expect(isStoredIn(file, other)).resolves.toBe(false);
  await expect(isStoredIn({ ...file, name: 'Renamed' }, box)).resolves.toBe(false);
  await expect(isStoredIn(file, box)).resolves.toBe(true); // Written by an earlier version.
  await expect(isStoredIn(file, box)).resolves.toBe(false);
});

test('deletes by moving to the trash', async () => {
  answer({ id: 'file1' });
  await deleteFromDrive(file);
  expect(requests()[0]).toMatchObject({
    method: 'PATCH',
    path: '/drive/v3/files/file1',
    parts: [{ trashed: true }],
  });
});

test('tries again with a new token when the old one is no longer accepted', async () => {
  jest.mocked(getAccessToken).mockResolvedValueOnce('expired');
  answer({}, 401);
  answer({ files: [] });
  await expect(listDriveFiles()).resolves.toEqual([]);
  expect(discardAccessToken).toHaveBeenCalledWith('expired');
  expect(requests()[1].token).toBe('Bearer token');
});

test.each(['not json', '{}'])('explains an error without a message: %s', async (body) => {
  answer(body, 500);
  await expect(listDriveFiles()).rejects.toThrow('Error 500');
});
