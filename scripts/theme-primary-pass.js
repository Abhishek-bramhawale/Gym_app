const fs = require('fs');
const path = require('path');

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      walk(p, out);
    } else if (/\.tsx?$/.test(ent.name)) out.push(p);
  }
  return out;
}

const skip = new Set([
  path.normalize('src/lib/theme-presets.ts'),
  path.normalize('src/constants/theme.ts'),
]);

const files = walk(path.join(__dirname, '..', 'src'));
let changed = 0;

for (const file of files) {
  const rel = path.relative(path.join(__dirname, '..'), file);
  if (skip.has(path.normalize(rel))) continue;

  let src = fs.readFileSync(file, 'utf8');
  const orig = src;
  const hasTheme = src.includes('useAppTheme') || src.includes('colors.');

  if (hasTheme) {
    src = src
      .replace(/color:\s*'#E0301E'/g, 'color: colors.primary')
      .replace(/color:\s*"#E0301E"/g, 'color: colors.primary')
      .replace(/backgroundColor:\s*'#E0301E'/g, 'backgroundColor: colors.primary')
      .replace(/backgroundColor:\s*"#E0301E"/g, 'backgroundColor: colors.primary')
      .replace(/borderColor:\s*'#E0301E'/g, 'borderColor: colors.primary')
      .replace(/borderColor:\s*"#E0301E"/g, 'borderColor: colors.primary')
      .replace(/shadowColor:\s*'#E0301E'/g, 'shadowColor: colors.primary')
      .replace(/shadowColor:\s*"#E0301E"/g, 'shadowColor: colors.primary')
      .replace(/tintColor="#E0301E"/g, 'tintColor={colors.primary}')
      .replace(/colors=\{\["#E0301E"\]\}/g, 'colors={[colors.primary]}')
      .replace(/ActivityIndicator color="#E0301E"/g, 'ActivityIndicator color={colors.primary}')
      .replace(/true:\s*'#E0301E'/g, 'true: colors.primary')
      .replace(/true:\s*"#E0301E"/g, 'true: colors.primary')
      .replace(/color="#E0301E"/g, 'color={colors.primary}')
      .replace(/color=\{'#E0301E'\}/g, 'color={colors.primary}')
      .replace(/return '#E0301E'/g, 'return colors.primary')
      .replace(/bg: '#E0301E'/g, 'bg: colors.primary')
      .replace(/\? '#E0301E'/g, '? colors.primary')
      .replace(/: '#E0301E'/g, ': colors.primary');
  }

  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed += 1;
    console.log('updated', rel);
  }
}

console.log('changed', changed);
