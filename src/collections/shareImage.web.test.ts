import { html2canvas } from 'html2canvas-pro';

import { shareImage } from './shareImage.web';

jest.mock('html2canvas-pro', () => ({ html2canvas: jest.fn() }));

const view = { current: null };
const draw = (image: object | null) =>
  jest.mocked(html2canvas).mockResolvedValue({
    toBlob: (onDone: (image: object | null) => void) => onDone(image),
  } as unknown as HTMLCanvasElement);

test('saves a picture of the view, without the scale of its preview', async () => {
  const link = { click: jest.fn() };
  const image = {};
  Object.assign(globalThis, { document: { createElement: () => link } });
  URL.createObjectURL = jest.fn(() => 'blob:image');
  draw(image);
  await shareImage(view);
  expect(URL.createObjectURL).toHaveBeenCalledWith(image);
  expect(link).toMatchObject({ href: 'blob:image', download: 'Digi Scanner.jpg' });
  expect(link.click).toHaveBeenCalledTimes(1);

  const parentElement = { style: { transform: 'scale(0.5)' } };
  const { onclone } = jest.mocked(html2canvas).mock.lastCall![1]!;
  void onclone!({} as Document, { parentElement } as HTMLElement);
  expect(parentElement.style.transform).toBe('none');
});

test('fails if the picture can not be made', async () => {
  draw(null);
  await expect(shareImage(view)).rejects.toThrow('too large');
});
