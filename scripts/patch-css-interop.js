/**
 * RN 0.88 deprecates ImageBackground. NativeWind's css-interop imports it on
 * boot (even if unused), which spams Metro. Strip that registration.
 */
const fs = require('fs');
const path = require('path');

const targets = [
  path.join(
    __dirname,
    '..',
    'node_modules',
    'react-native-css-interop',
    'dist',
    'runtime',
    'components.js'
  ),
];

const block = /\(0, api_1\.remapProps\)\(react_native_1\.ImageBackground, \{[\s\S]*?\}\);\r?\n/;

for (const file of targets) {
  if (!fs.existsSync(file)) continue;
  const src = fs.readFileSync(file, 'utf8');
  if (!block.test(src)) continue;
  fs.writeFileSync(
    file,
    src.replace(
      block,
      '// ImageBackground omitted — RN 0.88 deprecates it; app does not use it.\n'
    )
  );
  console.log(`[patch-css-interop] patched ${path.relative(process.cwd(), file)}`);
}
