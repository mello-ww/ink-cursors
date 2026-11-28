const fileName = (r) => r.file + (r.animated ? '.ani' : '.cur');

/**
 * Builds install.inf: copies the cursors to %SystemRoot%\Cursors\<scheme> and registers
 * the scheme under HKCU\Control Panel\Cursors\Schemes without applying it. CRLF line endings.
 */
export function buildInf(roles, scheme = 'Ink') {
  const path = (r) => `%10%\\%CUR_DIR%\\${fileName(r)}`;
  const lines = [
    `; "${scheme}" cursor pack - right-click this file, then Install`,
    '[Version]',
    'signature="$CHICAGO$"',
    '',
    '[DefaultInstall]',
    'CopyFiles = Scheme.Cur',
    'AddReg = Scheme.Reg',
    '',
    '[DestinationDirs]',
    'Scheme.Cur = 10,"%CUR_DIR%"',
    '',
    '[Scheme.Reg]',
    // Only the scheme is registered: picking it in Pointers is then a real change,
    // and Apply reloads the cursors (an INF cannot do that itself).
    `HKCU,"Control Panel\\Cursors\\Schemes","%SCHEME_NAME%",0x00020000,"${roles.map(path).join(',')}"`,
    '',
    '[Scheme.Cur]',
    ...roles.map(fileName),
    '',
    '[Strings]',
    `CUR_DIR = "Cursors\\${scheme}"`,
    `SCHEME_NAME = "${scheme}"`,
    '',
  ];
  return lines.join('\r\n');
}
