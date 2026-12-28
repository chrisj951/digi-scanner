const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'expo.android.cmakeObjectPathMax';

/**
 * Expo raises CMake's path limit to 1024, which breaks native builds on Windows
 * unless long paths are enabled. "0" restores CMake's own per-platform limit, so
 * it shortens paths that Windows can't handle.
 */
module.exports = function withDefaultCmakePathLimit(config) {
  return withGradleProperties(config, (gradleConfig) => {
    gradleConfig.modResults = gradleConfig.modResults.filter(
      (item) => !(item.type === 'property' && item.key === KEY),
    );
    gradleConfig.modResults.push({ type: 'property', key: KEY, value: '0' });
    return gradleConfig;
  });
};
