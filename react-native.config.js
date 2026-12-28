module.exports = {
  dependencies: {
    // Signing in to Google is only set up for Android, and would need more configuration on iOS.
    'react-native-nitro-google-signin': { platforms: { ios: null } },
  },
};
