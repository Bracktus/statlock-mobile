// BASE_PATH is the folder the web app is served from, e.g. /deadlock-stats on GitHub Pages.
module.exports = ({ config }) =>
  process.env.BASE_PATH
    ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.BASE_PATH } }
    : config;
