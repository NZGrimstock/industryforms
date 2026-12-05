const { withEntitlementsPlist } = require('@expo/config-plugins')

// Apple's Tap to Pay on iPhone capability being enabled for the App ID in
// the Developer Portal is not enough on its own — the compiled app's own
// entitlements file has to explicitly request it too, or iOS denies the
// ProximityReader session at runtime with "Operation not permitted. Verify
// the app has the necessary entitlements..." (2026-08-25). Neither Expo nor
// @stripe/stripe-terminal-react-native's config plugin add this for iOS —
// the Stripe plugin only sets Info.plist usage-description strings.
module.exports = function withTapToPayEntitlement(config) {
  return withEntitlementsPlist(config, config => {
    config.modResults['com.apple.developer.proximity-reader.payment.acceptance'] = true
    return config
  })
}
