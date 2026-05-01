const fs = require('fs');
const path = require('path');

const filePath = path.join(
  __dirname,
  'node_modules/fork-ts-checker-webpack-plugin/node_modules/ajv-keywords/keywords/_formatLimit.js'
);

try {
  let content = fs.readFileSync(filePath, 'utf8');
  
  if (!content.includes('ajv._formats || ajv.formats')) {
    content = content.replace(
      'function extendFormats(ajv) {\n  var formats = ajv._formats;',
      'function extendFormats(ajv) {\n  var formats = ajv._formats || ajv.formats;\n  if (!formats) return;'
    );
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('✓ Patched ajv-keywords for fork-ts-checker compatibility');
  }
} catch (err) {
  console.warn('⚠ Could not patch ajv-keywords (may not be installed yet)');
}
