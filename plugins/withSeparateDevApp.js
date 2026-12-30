const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const SUFFIX = "applicationIdSuffix '.dev'";
/** The start of the debug build type. The signing config of the same name starts differently. */
const DEBUG_BUILD_TYPE = /(\n\s*debug \{)(\n\s*)(signingConfig signingConfigs\.debug)/;

/**
 * Gives debug builds their own package name and label on Android, so that the development app can
 * be installed next to the release build and doesn't share its collections.
 */
module.exports = function withSeparateDevApp(config) {
  return withDevLabel(withDevPackageName(config));
};

function withDevPackageName(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    const { contents } = gradleConfig.modResults;
    // The file is still the changed one when `android/` is not generated from scratch.
    if (contents.includes(SUFFIX)) return gradleConfig;
    if (!DEBUG_BUILD_TYPE.test(contents)) {
      throw new Error('withSeparateDevApp: found no debug build type in android/app/build.gradle');
    }
    gradleConfig.modResults.contents = contents.replace(DEBUG_BUILD_TYPE, `$1$2${SUFFIX}$2$3`);
    return gradleConfig;
  });
}

/** Resources of the debug build type take precedence over the ones in `main`. */
function withDevLabel(config) {
  return withDangerousMod(config, [
    'android',
    async (androidConfig) => {
      const folder = path.join(
        androidConfig.modRequest.platformProjectRoot,
        'app/src/debug/res/values',
      );
      await mkdir(folder, { recursive: true });
      await writeFile(
        path.join(folder, 'strings.xml'),
        `<resources>\n  <string name="app_name">${androidConfig.name} Dev</string>\n</resources>\n`,
      );
      return androidConfig;
    },
  ]);
}
