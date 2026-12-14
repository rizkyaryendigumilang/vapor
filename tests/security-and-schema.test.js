import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  escapeHtml,
  safeUrl,
  encodePowerShellCommand,
  buildSafePowerShellCmd,
  sanitizeWinPath,
  sanitizePriorityClass,
  sanitizeAffinityMask,
  isSafeEnvKey,
  hashPinSync,
  isHashedPin,
  verifyPin
} from '../resources/js/utils/sanitize.js';
import { StorageService } from '../resources/js/services/storage.js';
import { AuthService } from '../resources/js/services/auth.js';

describe('Security Sanitization, Safe IPC & Schema v2', () => {
  it('should escape HTML special characters to prevent XSS injection', () => {
    const payload = '<img src=x onerror="alert(\'xss\')">&';
    const escaped = escapeHtml(payload);
    assert.equal(escaped, '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
    assert.ok(!escaped.includes('<img'));
  });

  it('should validate URLs and block javascript: and data:text/html schemes', () => {
    assert.equal(safeUrl('https://recompstore.com/media/cover.jpg'), 'https://recompstore.com/media/cover.jpg');
    assert.equal(safeUrl('/icons/appIcon.png'), '/icons/appIcon.png');
    assert.equal(safeUrl('data:image/svg+xml;utf8,<svg/>', '/fallback.png').startsWith('data:image/'), true);

    assert.equal(safeUrl('javascript:alert(1)', '/fallback.png'), '/fallback.png');
    assert.equal(safeUrl('vbscript:msgbox(1)', '/fallback.png'), '/fallback.png');
    assert.equal(safeUrl('data:text/html,<script>alert(1)</script>', '/fallback.png'), '/fallback.png');
  });

  it('should encode PowerShell commands as UTF-16LE Base64 -EncodedCommand', () => {
    const script = "Start-Process 'C:\\Games\\Test.exe'";
    const b64 = encodePowerShellCommand(script);
    const decoded = Buffer.from(b64, 'base64').toString('utf16le');
    assert.equal(decoded, script);

    const cmd = buildSafePowerShellCmd(script);
    assert.ok(cmd.includes('-EncodedCommand'));
    assert.ok(!cmd.includes('Start-Process'));
  });

  it('should sanitize Windows paths and process tuning parameters against injection', () => {
    assert.equal(sanitizeWinPath('D:\\Games\\Zelda" & calc.exe'), 'D:\\Games\\Zelda  calc.exe');
    assert.equal(sanitizePriorityClass('High'), 'High');
    assert.equal(sanitizePriorityClass("High'; calc.exe; '"), 'Normal');
    assert.equal(sanitizeAffinityMask('0x00FF'), '0x00FF');
    assert.equal(sanitizeAffinityMask('0xFF; calc.exe'), '0xFFFFFFFF');
    assert.equal(isSafeEnvKey('DXVK_ASYNC'), true);
    assert.equal(isSafeEnvKey('DXVK;calc'), false);
  });

  it('should hash admin PINs and verify both hashed and legacy plaintext PINs', async () => {
    const hashed = hashPinSync('1234');
    assert.equal(isHashedPin(hashed), true);
    assert.ok(!hashed.includes('1234'));
    assert.equal(await verifyPin('1234', hashed), true);
    assert.equal(await verifyPin('9999', hashed), false);
    assert.equal(await verifyPin('1234', '1234'), true);

    const storage = new StorageService();
    await storage.init();
    assert.equal(storage.getSettings().schemaVersion, 2);
    assert.equal(isHashedPin(storage.getSettings().adminPin), true);

    const auth = new AuthService(storage);
    await auth.init(storage);
    assert.equal(auth.verifyAdminPin('1234'), true);
    const res = await auth.updateAdminPin('1234', '5678');
    assert.equal(res.success, true);
    assert.equal(isHashedPin(storage.getSettings().adminPin), true);
    assert.equal(auth.verifyAdminPin('5678'), true);
    assert.equal(auth.verifyAdminPin('1234'), false);
  });

  it('should support unified StorageService getItem/setItem persistence adapter', async () => {
    const storage = new StorageService();
    await storage.init();
    await storage.setItem('vapor_test_key', { ok: true, count: 42 });
    const loaded = await storage.getItem('vapor_test_key');
    assert.deepEqual(loaded, { ok: true, count: 42 });
  });

  it('should enforce strict Tauri CSP and avoid inline DOM event handlers in frontend assets', () => {
    const conf = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8'));
    const csp = conf?.app?.security?.csp;
    assert.equal(typeof csp, 'string');
    assert.ok(csp.includes("default-src 'self'"));
    assert.ok(csp.includes("script-src 'self'"));

    const walk = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) files.push(...walk(full));
        else if (e.name.endsWith('.js') || e.name.endsWith('.html')) files.push(full);
      }
      return files;
    };
    for (const file of walk(path.join(process.cwd(), 'resources'))) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(/\son(error|click|change|input)=/i.test(content), false, `Inline DOM handler found in ${file}`);
    }
  });

  it('should keep CI release workflow, Linux .deb script, and Windows Inno Setup aligned and typo-free', () => {
    const releaseYml = fs.readFileSync(path.join(process.cwd(), '.github/workflows/release.yml'), 'utf8');
    assert.ok(releaseYml.includes("startsWith(github.ref, 'refs/tags/v')"), 'publish-release must guard against untagged branch runs');
    assert.ok(releaseYml.includes("chore(release):"), 'prepare should skip duplicate commit runs when tagging release');

    const debSh = fs.readFileSync(path.join(process.cwd(), 'installer/build-linux-deb.sh'), 'utf8');
    assert.ok(debSh.includes('Name=Vapor Launcher'));
    assert.ok(debSh.includes('StartupWMClass=vapor-launcher'));
    assert.ok(debSh.includes('libayatana-appindicator3-1'));
    assert.equal(debSh.includes('Launche\n') || debSh.includes('launche\n'), false);

    const iss = fs.readFileSync(path.join(process.cwd(), 'installer/vapor-setup.iss'), 'utf8');
    assert.ok(iss.includes('OutputBaseFilename=vapor-launcher-v{#MyAppVersion}-windows-x64-setup'));
  });
});
