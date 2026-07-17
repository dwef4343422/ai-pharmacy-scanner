const http = require('http');

const options = {
  hostname: '127.0.0.1',
  port: 3000,
  path: '/api/some-unknown-route',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': '*/*'
  },
};

const req = http.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  let body = '';
  res.on('data', (chunk) => { body += chunk; });
  res.on('end', () => { console.log(body.substring(0, 100)); });
});

req.on('error', (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.write('{"test": true}');
req.end();
