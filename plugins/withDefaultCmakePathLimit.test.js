const withDefaultCmakePathLimit = require('./withDefaultCmakePathLimit');

const KEY = 'expo.android.cmakeObjectPathMax';

async function applyTo(properties) {
  const config = withDefaultCmakePathLimit({ name: 'test', slug: 'test' });
  const result = await config.mods.android.gradleProperties({
    ...config,
    modResults: properties,
    modRequest: { nextMod: (nextConfig) => nextConfig },
  });
  return result.modResults;
}

test('adds the setting and keeps other properties', async () => {
  const other = { type: 'property', key: 'newArchEnabled', value: 'true' };
  const comment = { type: 'comment', value: KEY };
  expect(await applyTo([comment, other])).toEqual([
    comment,
    other,
    { type: 'property', key: KEY, value: '0' },
  ]);
});

test('replaces an existing value instead of duplicating it', async () => {
  expect(await applyTo([{ type: 'property', key: KEY, value: '1024' }])).toEqual([
    { type: 'property', key: KEY, value: '0' },
  ]);
});
