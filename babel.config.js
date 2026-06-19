module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // react-native-worklets/plugin (required by Reanimated 4) is added
    // automatically by babel-preset-expo in SDK 56 when reanimated is installed.
  };
};
