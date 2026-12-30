const { copyFile, mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const SUFFIX = "applicationIdSuffix '.dev'";
/** The start of the debug build type. The signing config of the same name starts differently. */
const DEBUG_BUILD_TYPE = /(\n\s*debug \{)(\n\s*)(signingConfig signingConfigs\.debug)/;

/** Every supported Android version uses adaptive icons, so no plain images are needed. */
const ICON = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@color/dev_icon_background"/>
  <foreground android:drawable="@drawable/dev_icon_foreground"/>
  <monochrome android:drawable="@drawable/dev_icon_monochrome"/>
</adaptive-icon>
`;

/**
 * Gives debug builds their own package name, label and icon on Android, so that the development app
 * can be installed next to the release build, told apart from it, and doesn't share its collections.
 */
module.exports = function withSeparateDevApp(config) {
  return withDevLabelAndIcon(withDevPackageName(config));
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
function withDevLabelAndIcon(config) {
  return withDangerousMod(config, [
    'android',
    async (androidConfig) => {
      const { projectRoot, platformProjectRoot } = androidConfig.modRequest;
      const resources = path.join(platformProjectRoot, 'app/src/debug/res');
      const values = path.join(resources, 'values');
      const icons = path.join(resources, 'mipmap-anydpi-v26');
      const images = path.join(resources, 'drawable-nodpi');
      for (const folder of [values, icons, images]) await mkdir(folder, { recursive: true });
      await writeFile(
        path.join(values, 'strings.xml'),
        `<resources>\n  <string name="app_name">${androidConfig.name} Dev</string>\n</resources>\n`,
      );
      await writeFile(
        path.join(values, 'colors.xml'),
        '<resources>\n  <color name="dev_icon_background">#7c3aed</color>\n</resources>\n',
      );
      for (const name of ['ic_launcher', 'ic_launcher_round']) {
        await writeFile(path.join(icons, `${name}.xml`), ICON);
      }
      for (const layer of ['foreground', 'monochrome']) {
        await copyFile(
          path.join(projectRoot, `assets/android-dev-icon-${layer}.png`),
          path.join(images, `dev_icon_${layer}.png`),
        );
      }
      return androidConfig;
    },
  ]);
}
