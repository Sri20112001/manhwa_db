const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const monorepoRoot = path.resolve(__dirname, '../..');
const { createWebCorsProxy } = require(path.join(monorepoRoot, 'dev/webCorsProxy'));

const config = getDefaultConfig(__dirname);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// Expo web in dev: forward /__proxy/* to the real sites so the browser does not hit CORS.
const webCorsProxy = createWebCorsProxy();
const previousEnhance = config.server?.enhanceMiddleware;
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware, server) => {
    const inner = previousEnhance ? previousEnhance(middleware, server) : middleware;
    return (req, res, next) => webCorsProxy(req, res, () => inner(req, res, next));
  },
};

module.exports = withNativeWind(config, { input: './global.css' });
