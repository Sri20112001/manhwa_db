const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const KEEP_RULE = `
# WorkManager opens its Room database implementation (WorkDatabase_Impl),
# Workers, and Startup initializers by reflection. R8 full mode removes their
# constructors, crashing the app before React Native starts.
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class * extends androidx.work.ListenableWorker { public <init>(...); }
-keep class * extends androidx.startup.Initializer { public <init>(); }
-keep class expo.modules.backgroundtask.** { *; }
-keep class expo.modules.localzip.** { *; }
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
