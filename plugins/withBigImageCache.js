const { AndroidConfig, withAppDelegate, withMainApplication } = require('expo/config-plugins');

/** Room for every art of every card, which took about 1 GB in December 2026. */
const MAX_BYTES = 1024 * 1024 * 1024;
/** Used once the phone has too little space left for the above. */
const MAX_BYTES_ON_LOW_SPACE = 40 * 1024 * 1024;

const KOTLIN_IMPORTS = [
  'com.facebook.cache.disk.DiskCacheConfig',
  'com.facebook.imagepipeline.backends.okhttp3.OkHttpImagePipelineConfigFactory',
  'com.facebook.imagepipeline.core.DownsampleMode',
  'com.facebook.react.modules.network.OkHttpClientProvider',
  'com.facebook.react.shell.MainPackageConfig',
];
/** The same as the defaults of React Native in `FrescoModule.kt`, except for the disk cache. */
const KOTLIN_CONFIG = `
  private fun bigImageCache(): MainPackageConfig {
    val diskCache = DiskCacheConfig.newBuilder(this)
      .setMaxCacheSize(${MAX_BYTES}L)
      .setMaxCacheSizeOnLowDiskSpace(${MAX_BYTES_ON_LOW_SPACE}L)
      .build()
    val images = OkHttpImagePipelineConfigFactory.newBuilder(this, OkHttpClientProvider.createClient())
      .setDownsampleMode(DownsampleMode.AUTO)
      .setMainDiskCacheConfig(diskCache)
    images.experiment().setBinaryXmlEnabled(true)
    return MainPackageConfig(images.build())
  }
`;
const SWIFT_START = 'let delegate = ReactNativeDelegate()';
const SWIFT_CACHE = `URLCache.shared = URLCache(memoryCapacity: ${20 * 1024 * 1024}, diskCapacity: ${MAX_BYTES}, directory: nil)`;

/**
 * Lets the phone keep all images of cards that were ever loaded. By default, Android only keeps
 * 40 MB of them, or about 340 images, and iOS even less. They stay in the cache folder, so the
 * system can still delete them when it needs the space.
 */
module.exports = function withBigImageCache(config) {
  return withBigCacheOnIos(withBigCacheOnAndroid(config));
};

function withBigCacheOnAndroid(config) {
  return withMainApplication(config, (applicationConfig) => {
    const { modResults } = applicationConfig;
    // The file is still the changed one when `android/` is not generated from scratch.
    if (modResults.contents.includes('bigImageCache()')) return applicationConfig;
    const contents = replaceOnce(
      replaceOnce(modResults.contents, 'PackageList(this)', 'PackageList(this, bigImageCache())'),
      '\n  override fun onCreate() {',
      `${KOTLIN_CONFIG}\n  override fun onCreate() {`,
    );
    modResults.contents = AndroidConfig.CodeMod.addImports(contents, KOTLIN_IMPORTS, false);
    return applicationConfig;
  });
}

function withBigCacheOnIos(config) {
  return withAppDelegate(config, (delegateConfig) => {
    const { modResults } = delegateConfig;
    if (modResults.contents.includes(SWIFT_CACHE)) return delegateConfig;
    modResults.contents = replaceOnce(
      modResults.contents,
      SWIFT_START,
      `${SWIFT_CACHE}\n\n    ${SWIFT_START}`,
    );
    return delegateConfig;
  });
}

function replaceOnce(contents, text, replacement) {
  if (contents.split(text).length !== 2) {
    throw new Error(`withBigImageCache: expected this once in the generated project: ${text}`);
  }
  return contents.replace(text, () => replacement);
}
