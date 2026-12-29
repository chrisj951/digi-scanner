import { Platform } from 'react-native';

/** The Windows app is the web version in a window of its own. There is no website. */
export const isWindowsApp = Platform.OS === 'web';
