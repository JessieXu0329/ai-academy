const fs = require('fs');
const filepath = 'd:/ai-academy/frontend/src/views/Tools/index.vue';
let c = fs.readFileSync(filepath, 'utf8');

// Find the broken section - look for the filter with incomplete split
const marker = "if (activeCategory.value !== '全部') {";
const idx = c.indexOf(marker);
if (idx === -1) { console.log('marker not found'); process.exit(1); }

// Find end of this if block
const blockEnd = c.indexOf('}', idx + marker.length);
if (blockEnd === -1) { console.log('block end not found'); process.exit(1); }

// Replace only lines 125-126 (0-indexed from idx+idx offset)
const before = c.substring(0, idx);
const afterBlock = c.substring(blockEnd + 1);

const fixed = before + marker + '\n' +
  "    list = list.filter((tool) => { const cats = (tool.category || '').split(',').map(s => s.trim()); return cats.includes(activeCategory.value); }\n" +
  afterBlock;

fs.writeFileSync(filepath, fixed);
console.log('Fixed!');
