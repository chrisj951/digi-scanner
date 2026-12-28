import { Platform } from 'react-native';

import {
  connectAccount,
  disconnectAccount,
  discardAccessToken,
  getAccessToken,
  getAccount,
  isGoogleAvailable,
} from './googleAccount';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const CLIENT_ID = 'test.apps.googleusercontent.com';

const mockGoogle = {
  configure: jest.fn(),
  checkPlayServices: jest.fn(),
  presentExplicitSignIn: jest.fn(),
  requestScopes: jest.fn(),
  getCurrentUser: jest.fn(),
  getTokens: jest.fn(),
  clearCachedAccessToken: jest.fn(),
  signOut: jest.fn(),
};

jest.mock('react-native-nitro-google-signin', () => ({
  GoogleOneTapSignIn: mockGoogle,
  isSuccessResponse: ({ type }: { type: string }) => type === 'success',
  isErrorWithCode: (error: object) => 'code' in error,
  statusCodes: { SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED' },
}));

beforeEach(() => {
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = CLIENT_ID;
  jest.replaceProperty(Platform, 'OS', 'android');
  Object.values(mockGoogle).forEach((method) => method.mockReset());
  mockGoogle.presentExplicitSignIn.mockResolvedValue({ type: 'success' });
  mockGoogle.getCurrentUser.mockReturnValue({ user: { email: 'tamer@example.com' } });
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  jest.restoreAllMocks();
});

test('is available only on Android with a client ID', () => {
  expect(isGoogleAvailable()).toBe(true);
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  expect(isGoogleAvailable()).toBe(false);
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = CLIENT_ID;
  jest.replaceProperty(Platform, 'OS', 'ios');
  expect(isGoogleAvailable()).toBe(false);
});

test('connects an account with access to its own Drive files only', async () => {
  await expect(connectAccount()).resolves.toBe('tamer@example.com');
  expect(mockGoogle.configure).toHaveBeenCalledWith({
    webClientId: CLIENT_ID,
    scopes: [DRIVE_SCOPE],
  });
  expect(mockGoogle.requestScopes).toHaveBeenCalledWith([DRIVE_SCOPE]);
  expect(mockGoogle.signOut).not.toHaveBeenCalled();
});

test('does nothing when no account is picked', async () => {
  mockGoogle.presentExplicitSignIn.mockResolvedValue({ type: 'cancelled' });
  await expect(connectAccount()).resolves.toBeNull();
  expect(mockGoogle.requestScopes).not.toHaveBeenCalled();
});

test('signs out again when Drive access is not allowed', async () => {
  mockGoogle.requestScopes.mockRejectedValue({ code: 'SIGN_IN_CANCELLED' });
  await expect(connectAccount()).resolves.toBeNull();
  expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
});

test.each([{ code: 'DEVELOPER_ERROR' }, new Error('Offline')])(
  'reports when asking for access fails: %p',
  async (error) => {
    mockGoogle.requestScopes.mockRejectedValue(error);
    await expect(connectAccount()).rejects.toBe(error);
    expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
  },
);

test('knows the connected account', async () => {
  await expect(getAccount()).resolves.toBe('tamer@example.com');
  mockGoogle.getCurrentUser.mockReturnValue({ user: { email: null } });
  await expect(getAccount()).resolves.toBe('Google account');
  mockGoogle.getCurrentUser.mockReturnValue(null);
  await expect(getAccount()).resolves.toBeNull();
});

test('hands out and discards access tokens', async () => {
  mockGoogle.getTokens.mockResolvedValue({ idToken: 'id', accessToken: 'token' });
  await expect(getAccessToken()).resolves.toBe('token');
  await discardAccessToken('token');
  expect(mockGoogle.clearCachedAccessToken).toHaveBeenCalledWith('token');
});

test('disconnects', async () => {
  await disconnectAccount();
  expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
});
