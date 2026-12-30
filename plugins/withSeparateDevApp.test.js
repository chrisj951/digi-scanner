const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const withSeparateDevApp = require('./withSeparateDevApp');

const GRADLE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.debug
        }
    }
}
`;

const config = withSeparateDevApp({ name: 'Test', slug: 'test' });

async function changeGradle(contents) {
  const { modResults } = await config.mods.android.appBuildGradle({
    ...config,
    modResults: { contents },
    modRequest: { nextMod: (nextConfig) => nextConfig },
  });
  return modResults.contents;
}

test('gives only the debug build type its own package name', async () => {
  const changed = await changeGradle(GRADLE);
  expect(changed).toBe(
    GRADLE.replace(
      `        debug {
            signingConfig`,
      `        debug {
            applicationIdSuffix '.dev'
            signingConfig`,
    ),
  );
  expect(await changeGradle(changed)).toBe(changed);
});

test('fails when Expo changes the file so that the build type is not found', async () => {
  await expect(changeGradle('android {}')).rejects.toThrow('found no debug build type');
});

test('labels the debug build', async () => {
  const platformProjectRoot = await mkdtemp(path.join(tmpdir(), 'dev-app-'));
  try {
    await config.mods.android.dangerous({
      ...config,
      modRequest: { platformProjectRoot, nextMod: (nextConfig) => nextConfig },
    });
    const strings = path.join(platformProjectRoot, 'app/src/debug/res/values/strings.xml');
    expect(await readFile(strings, 'utf8')).toContain('<string name="app_name">Test Dev</string>');
  } finally {
    await rm(platformProjectRoot, { recursive: true });
  }
});
