const fs = require('node:fs/promises');
const path = require('node:path');
module.exports = async (context) => {
  const out = context.appOutDir,
    generated = path.resolve('desktop/resources/generated');
  // The vendor demonstration app is unnecessary; the product loads only app.asar.
  await fs.unlink(path.join(out, 'resources', 'default_app.asar')).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  await fs.mkdir(generated, { recursive: true });
  await fs.writeFile(
    path.join(out, 'ARLAB-INSTALLATION.txt'),
    'ARLAB-TEST-v1\r\nUnsigned test build; scene files are user-owned.\r\n',
  );
  const files = [];
  async function walk(dir, relative = '') {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw Error('Refusing installer symlink');
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(path.join(dir, entry.name), rel);
      else files.push(rel);
    }
  }
  await walk(out);
  files.sort();
  const quote = (value) => {
    if (/[\r\n\0"]/.test(value)) throw Error('Unsafe NSIS filename');
    return value.replace(/\$/g, () => '$$').replace(/\//g, '\\');
  };
  const install = [],
    remove = [],
    verify = [],
    dirs = new Set();
  for (const rel of files) {
    const dir = path.posix.dirname(rel);
    install.push(
      `SetOutPath "$INSTDIR${dir === '.' ? '' : '\\' + quote(dir)}"`,
      `File "${quote(path.join(out, rel))}"`,
    );
    remove.push(`Delete "$INSTDIR\\${quote(rel)}"`);
    let parent = dir;
    while (parent !== '.') {
      dirs.add(parent);
      parent = path.posix.dirname(parent);
    }
  }
  for (const dir of dirs) {
    verify.push(
      `StrCpy $1 "$INSTDIR\\${quote(dir)}"`,
      "System::Call 'kernel32::GetFileAttributesW(w r1)i.r2'",
      '${If} $2 <> -1',
      'IntOp $2 $2 & 0x400',
      '${If} $2 != 0',
      'SetErrorLevel 2',
      'Abort',
      '${EndIf}',
      '${EndIf}',
    );
  }
  for (const dir of [...dirs].sort((a, b) => b.length - a.length))
    remove.push(`RMDir "$INSTDIR\\${quote(dir)}"`);
  await fs.writeFile(path.join(generated, 'install-files.nsh'), install.join('\n') + '\n');
  await fs.writeFile(path.join(generated, 'uninstall-files.nsh'), remove.join('\n') + '\n');
  await fs.writeFile(path.join(generated, 'uninstall-verify.nsh'), verify.join('\n') + '\n');
  await fs.writeFile('Documentation/desktop-installer-files.json', JSON.stringify(files, null, 2));
};
