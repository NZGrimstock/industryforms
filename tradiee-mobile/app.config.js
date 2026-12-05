// app.json hardcodes expo-channel-name so raw-Gradle Android builds (which
// skip EAS Build's automatic per-profile channel injection) still request
// the right channel — see the commit that added it. But that static value
// also clobbers EAS Build's injection for EAS-built profiles, so every EAS
// build (preview included) silently pulled the production OTA channel
// regardless of eas.json's per-profile "channel". EAS Build sets
// EAS_BUILD_PROFILE automatically; local/raw builds don't, so this keeps the
// original production fallback for those while restoring per-profile
// behavior for EAS builds.
module.exports = ({ config }) => ({
  ...config,
  updates: {
    ...config.updates,
    requestHeaders: {
      'expo-channel-name': process.env.EAS_BUILD_PROFILE ?? 'production',
    },
  },
})
