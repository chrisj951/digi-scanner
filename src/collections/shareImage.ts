import { shareAsync } from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Lets the user save or send a picture of a view, in its full size even if it is scaled down. */
export async function shareImage(view: RefObject<ComponentRef<typeof View> | null>): Promise<void> {
  const uri = await captureRef(view, { format: 'jpg', quality: 0.9 });
  await shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'Share image' });
}
