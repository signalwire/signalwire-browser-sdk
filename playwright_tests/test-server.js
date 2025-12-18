const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8765;

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript', // ES module files
  '.map': 'application/json',
};

const server = http.createServer((req, res) => {
  // Route requests
  let filePath;
  if (req.url === '/' || req.url === '/index.html') {
    filePath = path.join(__dirname, 'test-page.html');
  } else if (req.url.startsWith('/dist/')) {
    // Serve browser bundle and sourcemaps from verto-webrtc package dist directory
    filePath = path.join(__dirname, '..', 'packages', 'verto-webrtc', req.url);
  } else {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  // Determine content type
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  // Read and serve file
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

server.listen(PORT, 'localhost', () => {
  console.log(`Test server running at http://localhost:${PORT}/`);
});
