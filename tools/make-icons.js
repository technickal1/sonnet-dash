/* Generates icons/*.png from the game's own car art. Run: node tools/make-icons.js */
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage();
  await page.setContent('<canvas id="m" width="960" height="540"></canvas><canvas id="o"></canvas>');
  await page.addScriptTag({ path: path.join(root, 'js/core.js') });
  await page.addScriptTag({ path: path.join(root, 'js/render.js') });
  const sizes = [['icon-192.png', 192, 0.0], ['icon-512.png', 512, 0.0], ['icon-maskable-512.png', 512, 0.12]];
  for (const [name, size, pad] of sizes) {
    const data = await page.evaluate(([size, pad]) => {
      RN.init(document.getElementById('m'));
      const o = document.getElementById('o'); o.width = o.height = size;
      const c = o.getContext('2d');
      const g = c.createLinearGradient(0, 0, 0, size); g.addColorStop(0, '#56B4E9'); g.addColorStop(1, '#DDF1FB');
      c.fillStyle = g; c.fillRect(0, 0, size, size);
      c.fillStyle = '#E69F00'; c.beginPath(); c.arc(size * 0.78, size * 0.22, size * 0.09, 0, 6.3); c.fill();
      const gy = size * 0.74;
      c.fillStyle = '#7A5230'; c.fillRect(0, gy, size, size - gy);
      c.fillStyle = '#4CB36B'; c.fillRect(0, gy - size * 0.02, size, size * 0.04);
      const s = size / 190 * (1 - pad * 1.2);
      RN.drawCar(c, 5, size * 0.5, gy - 16 * s - size * 0.02, -0.12, s * 1.55, 0.4, true);
      return o.toDataURL('image/png').split(',')[1];
    }, [size, pad]);
    fs.writeFileSync(path.join(root, 'icons', name), Buffer.from(data, 'base64'));
    console.log('wrote', name);
  }
  await browser.close();
})();
