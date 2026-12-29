const withPlainTextFields = require('./withPlainTextFields');

test('replaces the background of text fields and keeps the rest of the theme', async () => {
  const config = withPlainTextFields({ name: 'test', slug: 'test' });
  const item = (name, value) => ({ $: { name }, _: value });
  const theme = {
    $: { name: 'AppTheme', parent: 'Theme.AppCompat.DayNight.NoActionBar' },
    item: [
      item('android:editTextBackground', '@drawable/rn_edit_text_material'),
      item('colorPrimary', '@color/colorPrimary'),
    ],
  };
  const { modResults } = await config.mods.android.styles({
    ...config,
    modResults: { resources: { style: [theme] } },
    modRequest: { nextMod: (nextConfig) => nextConfig },
  });
  const [{ item: items }] = modResults.resources.style;
  expect(Object.fromEntries(items.map(({ $, _ }) => [$.name, _]))).toEqual({
    'android:editTextBackground': '@android:color/transparent',
    editTextBackground: '@android:color/transparent',
    colorPrimary: '@color/colorPrimary',
  });
});
