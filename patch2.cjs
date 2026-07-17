const fs = require('fs');
let content = fs.readFileSync('src/pages/Scanner.tsx', 'utf8');

content = content.replace(
  /try \{ data = JSON\.parse\(text\); \} catch\(e\) \{ throw new Error\('Invalid response from server: ' \+ text\.substring\(0, 100\)\); \}/g,
  `try { data = JSON.parse(text); } catch(e) { console.error('Failed to parse JSON', text.substring(0, 100)); }`
);

fs.writeFileSync('src/pages/Scanner.tsx', content);
