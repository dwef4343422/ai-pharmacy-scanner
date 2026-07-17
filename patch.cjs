const fs = require('fs');
let content = fs.readFileSync('src/pages/Scanner.tsx', 'utf8');

content = content.replace(
  /const data = await res\.json\(\);/g,
  `const text = await res.text();
                    let data: any = {};
                    try { data = JSON.parse(text); } catch(e) { console.warn('Non-JSON response', text.substring(0, 100)); }`
);

content = content.replace(
  /const data = await response\.json\(\);/g,
  `const text = await response.text();
        let data: any = {};
        try { data = JSON.parse(text); } catch(e) { throw new Error('Invalid response from server: ' + text.substring(0, 100)); }`
);

content = content.replace(
  /const errData = await response\.json\(\)\.catch\(\(\) => \(\{\}\)\);/g,
  `const errText = await response.text().catch(() => "");
        let errData: any = {};
        try { errData = JSON.parse(errText); } catch(e) {}`
);

fs.writeFileSync('src/pages/Scanner.tsx', content);
