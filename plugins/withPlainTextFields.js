const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

/** The theme attribute of Android itself, and the one of the AppCompat library that React Native uses. */
const ATTRIBUTES = ['android:editTextBackground', 'editTextBackground'];

/**
 * Removes the line that Android draws at the bottom of text fields. The `underlineColorAndroid`
 * property of React Native doesn't hide it, so this takes it out of the theme.
 */
module.exports = function withPlainTextFields(config) {
  return withAndroidStyles(config, (stylesConfig) => {
    for (const name of ATTRIBUTES) {
      stylesConfig.modResults = AndroidConfig.Styles.assignStylesValue(stylesConfig.modResults, {
        add: true,
        parent: AndroidConfig.Styles.getAppThemeGroup(),
        name,
        value: '@android:color/transparent',
      });
    }
    return stylesConfig;
  });
};
