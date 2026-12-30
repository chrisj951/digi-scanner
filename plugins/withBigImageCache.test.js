const withBigImageCache = require('./withBigImageCache');

const MAIN_APPLICATION = `package com.test

import android.app.Application

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(context = applicationContext, packageList = PackageList(this).packages)
  }

  override fun onCreate() {
    super.onCreate()
  }
}
`;
const APP_DELEGATE = `class AppDelegate: ExpoAppDelegate {
    let delegate = ReactNativeDelegate()
}
`;

async function apply(platform, mod, contents) {
  const config = withBigImageCache({ name: 'test', slug: 'test' });
  const { modResults } = await config.mods[platform][mod]({
    ...config,
    modResults: { contents },
    modRequest: { nextMod: (nextConfig) => nextConfig },
  });
  return modResults.contents;
}

test('gives images 1 GB on Android, once', async () => {
  const changed = await apply('android', 'mainApplication', MAIN_APPLICATION);
  expect(changed).toContain('PackageList(this, bigImageCache()).packages');
  expect(changed).toContain('import com.facebook.cache.disk.DiskCacheConfig\n');
  expect(changed).toContain('.setMaxCacheSize(1073741824L)');
  expect(changed).toContain('  }\n\n  override fun onCreate() {');
  expect(await apply('android', 'mainApplication', changed)).toBe(changed);
});

test('gives images 1 GB on iOS before the app starts, once', async () => {
  const changed = await apply('ios', 'appDelegate', APP_DELEGATE);
  expect(changed).toMatch(
    /URLCache\.shared = .*diskCapacity: 1073741824.*\n\n {4}let delegate = ReactNativeDelegate\(\)/,
  );
  expect(await apply('ios', 'appDelegate', changed)).toBe(changed);
});

test('fails if the generated project has changed', async () => {
  await expect(apply('ios', 'appDelegate', 'class AppDelegate {}')).rejects.toThrow(
    'expected this once',
  );
});
