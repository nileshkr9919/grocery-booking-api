const {NxAppWebpackPlugin} = require('@nx/webpack/app-plugin');
const {join} = require('path');

module.exports = {
  output: {
    path: join(__dirname, '../../dist/apps/cart-service'),
  },
  devtool: process.env.NODE_ENV === 'development' ? 'source-map' : false,
  externals: ['ioredis'],
  plugins: [
    new NxAppWebpackPlugin({
      target: 'node',
      compiler: 'tsc',
      main: './src/main.ts',
      tsConfig: './tsconfig.app.json',
      assets: [],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: true,
      sourceMap: process.env.NODE_ENV === 'development',
      typeCheck: false,
    }),
  ],
};
