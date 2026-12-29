import { html2canvas } from 'html2canvas-pro';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/** Lets the user save a picture of a view, in its full size even if it is scaled down. */
export async function shareImage(view: RefObject<ComponentRef<typeof View> | null>): Promise<void> {
  const canvas = await html2canvas(view.current as unknown as HTMLElement, {
    logging: false,
    useCORS: true,
    // The preview around the view scales it down.
    onclone: (_document, copy) => {
      copy.parentElement!.style.transform = 'none';
    },
  });
  const image = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.9),
  );
  if (!image) throw new Error('The image is too large');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(image);
  link.download = 'Digi Scanner.jpg';
  link.click(); // Electron asks where to save it.
}
