const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const KEEP_RULE = `
# WorkManager opens its Room database implementation (WorkDatabase_Impl) by reflection.
# R8 full mode removes its no-arg constructor, crashing the app in InitializationProvider
# before React Native starts. Keep the class and its constructor in release builds.
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
`;

module.exports = function withWorkManagerProguard(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const rulesPath = path.join(
        config.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro',
      );
      const existing = fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, 'utf8') : '';
      if (!existing.includes('androidx.work.impl.WorkDatabase_Impl')) {
        fs.mkdirSync(path.dirname(rulesPath), { recursive: true });
        fs.writeFileSync(rulesPath, `${existing.trimEnd()}\n${KEEP_RULE}`);
      }
      return config;
    },
  ]);
};
