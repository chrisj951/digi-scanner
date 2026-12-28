import { Platform } from 'react-native';

/** Gives access only to files that this app created. */
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

/** Whether this build of the app can connect to Google. */
export function isGoogleAvailable(): boolean {
  return Platform.OS === 'android' && Boolean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);
}

/** Loaded on demand, because its native part does not exist on every platform. */
function loadGoogle() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const google: typeof import('react-native-nitro-google-signin') = require('react-native-nitro-google-signin');
  google.GoogleOneTapSignIn.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID!,
    scopes: [DRIVE_SCOPE],
  });
  return google;
}

/** The email address of the connected account, or null. */
export async function getAccount(): Promise<string | null> {
  const { GoogleOneTapSignIn } = loadGoogle();
  const data = GoogleOneTapSignIn.getCurrentUser();
  return data && (data.user.email ?? 'Google account');
}

/** Lets the user pick an account and allow Drive access. Returns null if they cancel. */
export async function connectAccount(): Promise<string | null> {
  const { GoogleOneTapSignIn, isErrorWithCode, isSuccessResponse, statusCodes } = loadGoogle();
  await GoogleOneTapSignIn.checkPlayServices();
  const response = await GoogleOneTapSignIn.presentExplicitSignIn();
  if (!isSuccessResponse(response)) return null;
  try {
    await GoogleOneTapSignIn.requestScopes([DRIVE_SCOPE]);
  } catch (error) {
    // An account without Drive access is of no use.
    await GoogleOneTapSignIn.signOut();
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  }
  return getAccount();
}

export async function disconnectAccount(): Promise<void> {
  const { GoogleOneTapSignIn } = loadGoogle();
  await GoogleOneTapSignIn.signOut();
}

export async function getAccessToken(): Promise<string> {
  const { GoogleOneTapSignIn } = loadGoogle();
  return (await GoogleOneTapSignIn.getTokens()).accessToken;
}

/** Makes sure that a token Google no longer accepts is not handed out again. */
export async function discardAccessToken(token: string): Promise<void> {
  const { GoogleOneTapSignIn } = loadGoogle();
  await GoogleOneTapSignIn.clearCachedAccessToken(token);
}
