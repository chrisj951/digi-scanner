const { existsSync } = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * Metro picks `name.web.ts` over `name.ts` only for imports without an extension, but imports of
 * `.ts` files have one here. This does the same for them. Android and iOS are not affected.
 */
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName.startsWith('.') && moduleName.endsWith('.ts')) {
    const webName = moduleName.replace(/\.ts$/, '.web.ts');
    if (existsSync(path.resolve(path.dirname(context.originModulePath), webName))) {
      return context.resolveRequest(context, webName, platform);
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
