#!/usr/bin/env node
// Genera la copia PARA COMPARTIR del aplicativo (la versión de trabajo no se toca):
//   1) comprime y codifica todo el código: no se puede leer ni "buscar y reemplazar" textos
//      como el crédito de Región Tijuana con un editor de texto
//   2) quita los comentarios del HTML y del CSS
//   3) calcula la huella SHA-256 del archivo final y la guarda junto a él (.sha256.txt)
//      para poder comprobar después si una copia que circula es la oficial
//
// Uso:  node tools/proteger.js "<entrada.html>" "<salida.html>" [versión]
// Ej.:  node tools/proteger.js "REGIONES/Reporte Folios iCash - Regiones.html" "REGIONES/COMPARTIR/Reporte Folios iCash - Regiones.html"
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');

const [, , entrada, salida, version] = process.argv;
if (!entrada || !salida) {
  console.error('Uso: node tools/proteger.js <entrada.html> <salida.html> [versión]');
  process.exit(1);
}

let html = fs.readFileSync(entrada, 'utf8');
if (version) html = html.split('__APP_VERSION__').join(version);

// 1) el script principal (el último <script> en línea) se comprime con gzip y se guarda en base64;
//    el navegador lo descomprime al abrir (DecompressionStream, incluido en Chrome y Edge) y lo ejecuta
const ini = html.lastIndexOf('<script>'), fin = html.indexOf('</script>', ini);
if (ini < 0 || fin < 0) throw new Error('No encontré el <script> principal del aplicativo');
const codigo = html.slice(ini + '<script>'.length, fin);
const z = zlib.gzipSync(Buffer.from(codigo, 'utf8'), { level: 9 }).toString('base64');
const cargador = '<script>(()=>{const z="' + z + '",b=Uint8Array.from(atob(z),c=>c.charCodeAt(0));' +
  'new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text().then(t=>Function(t)())})()</script>';
html = html.slice(0, ini) + cargador + html.slice(fin + '</script>'.length);

// 2) sin comentarios
html = html.replace(/<!--[\s\S]*?-->/g, '');
html = html.replace(/<style>([\s\S]*?)<\/style>/g, (m, css) =>
  '<style>' + css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n+/g, '\n') + '</style>');

fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, html, 'utf8');

// 3) huella digital del archivo final
const sha = crypto.createHash('sha256').update(fs.readFileSync(salida)).digest('hex');
fs.writeFileSync(salida + '.sha256.txt', sha + '  ' + path.basename(salida) + '\n', 'utf8');

console.log('Listo:          ' + salida);
console.log('Tamaño:         ' + Math.round(fs.statSync(salida).size / 1024) + ' KB');
console.log('Huella SHA-256: ' + sha);
