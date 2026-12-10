const http = require('http');
const fs = require('fs');
const path = require('path');

const translateHandler = require('../api/translate');
const executeHandler = require('../api/execute');
const challengesHandler = require('../api/challenges');
const web3Handler = require('../api/web3');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function createServer() {
  return http.createServer(async (req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    if (cleanUrl === '/api/translate') return translateHandler(req, res);
    if (cleanUrl === '/api/execute') return executeHandler(req, res);
    if (cleanUrl === '/api/challenges') return challengesHandler(req, res);
    if (cleanUrl === '/api/web3') return web3Handler(req, res);

    const target = cleanUrl === '/' ? '/index.html' : cleanUrl;
    const filePath = path.join(PUBLIC_DIR, path.normalize(target).replace(/^(\.\.[/\\])+/, ''));
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`BhashaCode AI Studio listening at http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
