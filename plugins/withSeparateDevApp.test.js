const { mkdtemp, readdir, readFile, rm } = require('node:fs/promises');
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

test('gives the debug build its own label and icon', async () => {
  const platformProjectRoot = await mkdtemp(path.join(tmpdir(), 'dev-app-'));
  try {
    await config.mods.android.dangerous({
      ...config,
      modRequest: {
        projectRoot: process.cwd(),
        platformProjectRoot,
        nextMod: (nextConfig) => nextConfig,
      },
    });
    const resources = path.join(platformProjectRoot, 'app/src/debug/res');
    const strings = await readFile(path.join(resources, 'values/strings.xml'), 'utf8');
    expect(strings).toContain('<string name="app_name">Test Dev</string>');
    for (const name of ['ic_launcher', 'ic_launcher_round']) {
      const icon = await readFile(path.join(resources, `mipmap-anydpi-v26/${name}.xml`), 'utf8');
      expect(icon).toContain('@drawable/dev_icon_foreground');
    }
    expect((await readdir(path.join(resources, 'drawable-nodpi'))).sort()).toEqual([
      'dev_icon_foreground.png',
      'dev_icon_monochrome.png',
    ]);
  } finally {
    await rm(platformProjectRoot, { recursive: true });
  }
});
