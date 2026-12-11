const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const { createWebCorsProxy } = require('./dev/webCorsProxy');

const config = getDefaultConfig(__dirname);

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
