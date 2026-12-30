/** @jest-environment node */
const { answerFromCardServer } = require('./cardServer');

const ORIGIN = 'app://test';
const IMAGE = 'https://cards.test/BT1-010.png';
const load = jest.fn();
const cacheModes = () => load.mock.calls.map(([, { cache }]) => cache);
beforeEach(() => load.mockReset());

test('takes images from the cache, however old they are', async () => {
  load.mockResolvedValue(new Response('image', { headers: { 'Content-Type': 'image/png' } }));
  const answer = await answerFromCardServer({ method: 'GET', url: IMAGE }, ORIGIN, load);
  expect(await answer.text()).toBe('image');
  expect(answer.headers.get('Content-Type')).toBe('image/png');
  expect(answer.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  expect(load.mock.calls).toEqual([
    [IMAGE, { method: 'GET', cache: 'force-cache', bypassCustomProtocolHandlers: true }],
  ]);
});

test('asks the server again for an image that was missing', async () => {
  load.mockResolvedValueOnce(new Response(null, { status: 404 }));
  load.mockResolvedValueOnce(new Response('image'));
  const answer = await answerFromCardServer({ method: 'GET', url: IMAGE }, ORIGIN, load);
  expect(answer.status).toBe(200);
  expect(cacheModes()).toEqual(['force-cache', 'no-cache']);
});

test('does not reuse old card lists, or answers to whether an image exists', async () => {
  load.mockImplementation(async () => new Response(null, { status: 404 }));
  const list = { method: 'GET', url: 'https://cards.test/cards.json?name=a.png' };
  const lookup = { method: 'HEAD', url: IMAGE };
  expect((await answerFromCardServer(list, ORIGIN, load)).status).toBe(404);
  expect((await answerFromCardServer(lookup, ORIGIN, load)).status).toBe(404);
  expect(cacheModes()).toEqual(['default', 'default']);
});
