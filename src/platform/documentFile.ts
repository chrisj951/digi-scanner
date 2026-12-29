import { File, Paths } from 'expo-file-system';

/** A file that the app keeps on this device. */
export function documentFile(name: string): File {
  return new File(Paths.document, name);
}
