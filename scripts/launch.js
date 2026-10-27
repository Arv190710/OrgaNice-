const { spawn, exec } = require('child_process');
const http = require('http');
const path = require('path');

const PORT = 3000;
const URL = `http://localhost:${PORT}/launch`;
const projectRoot = path.resolve(__dirname, '..');

function openBrowser(targetUrl) {
  const startCmd =
    process.platform === 'win32'
      ? `start "" "${targetUrl}"`
      : process.platform === 'darwin'
      ? `open "${targetUrl}"`
      : `xdg-open "${targetUrl}"`;
  exec(startCmd, (err) => {
    if (err) {
      console.error('[Organice] Failed to open browser:', err.message);
    }
  });
}

function checkServer(callback) {
  let called = false;
  const finish = (status) => {
    if (!called) {
      called = true;
      callback(status);
    }
  };

  const req = http.get(URL, (res) => {
    res.resume();
    finish(res.statusCode === 200);
  });

  req.on('error', () => finish(false));
  req.setTimeout(1200, () => {
    req.destroy();
    finish(false);
  });
}

console.log(`[Organice] Checking dev server on port ${PORT}...`);
checkServer((isRunning) => {
  if (isRunning) {
    console.log(`[Organice] Server already active. Opening ${URL}...`);
    openBrowser(URL);
    process.exit(0);
  } else {
    console.log(`[Organice] Starting Next.js development server...`);
    const dev = spawn('npm', ['run', 'dev'], {
      cwd: projectRoot,
      shell: true,
      stdio: 'inherit',
    });

    dev.on('error', (err) => {
      console.error('[Organice] Failed to start dev server:', err);
    });

    let opened = false;
    const poll = setInterval(() => {
      checkServer((ready) => {
        if (ready && !opened) {
          opened = true;
          clearInterval(poll);
          console.log(`[Organice] Dev server ready! Opening ${URL}...`);
          openBrowser(URL);
        }
      });
    }, 800);

    // Timeout safety
    setTimeout(() => {
      if (!opened) {
        clearInterval(poll);
        console.log(`[Organice] Opening browser at ${URL}...`);
        openBrowser(URL);
      }
    }, 15000);
  }
});
