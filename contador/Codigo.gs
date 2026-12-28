/* Contador de lecturas de la Revista HAAL.
   Guarda solo totales por día, por número y por artículo: ni nombres, ni teléfonos, ni direcciones.
   1. Ejecutar "instalar" una vez: crea la planilla "Lecturas Revista HAAL" en tu Drive, con tu clave.
   2. Implementar > Nueva implementación > Aplicación web. Ejecutar como: Yo. Acceso: Cualquier usuario.
   Claves de la planilla: n20 es el número 20 de haal.cl y a282 es el artículo 282. */

const TITULOS = ['Fecha', 'Texto', 'Lecturas', 'Lectores nuevos', 'Leídas hasta el final', 'Aperturas'];
const MAX_FILAS_DIA = 500;

function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('PLANILLA')) return;
  const libro = SpreadsheetApp.create('Lecturas Revista HAAL');
  const datos = libro.getSheets()[0].setName('Lecturas');
  datos.appendRow(TITULOS);
  datos.setFrozenRows(1);
  datos.getRange('A:A').setNumberFormat('@');
  const ajustes = libro.insertSheet('Clave');
  ajustes.getRange('B1').setNumberFormat('@');
  ajustes.getRange('A1:B1').setValues([['Clave para ver las lecturas en la app (la puedes cambiar)', Utilities.getUuid().slice(0, 8)]]);
  props.setProperty('PLANILLA', libro.getId());
}

function libro_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('PLANILLA')); }

// Google puede convertir la fecha escrita en una fecha de verdad: se vuelve a leer como AAAA-MM-DD.
function dia_(v, libro) { return v instanceof Date ? Utilities.formatDate(v, libro.getSpreadsheetTimeZone(), 'yyyy-MM-dd') : String(v); }

function doPost(e) {
  let r;
  try {
    const p = JSON.parse(e.postData.contents);
    r = p.accion === 'ver' ? ver_(p.clave) : contar_(p.eventos);
  } catch (err) { r = {ok: false, error: 'pedido'}; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

// eventos: [{texto: 'n20' o 'a282', tipo: 'apertura', 'lectura' o 'final', nuevo: true si ese equipo no lo había abierto antes}]
function contar_(eventos) {
  const bien = Array.isArray(eventos) && eventos.length > 0 && eventos.length <= 4 &&
    eventos.every(v => v && /^(n\d{1,3}|a\d{1,5})$/.test(v.texto) && ['apertura', 'lectura', 'final'].includes(v.tipo));
  if (!bien) return {ok: false, error: 'pedido'};
  const candado = LockService.getScriptLock();
  candado.waitLock(15000);
  try {
    const libro = libro_(), hoja = libro.getSheetByName('Lecturas');
    const hoy = Utilities.formatDate(new Date(), 'America/Santiago', 'yyyy-MM-dd');
    // las filas de hoy están siempre al final: basta con leer las últimas
    const ultima = hoja.getLastRow(), desde = Math.max(2, ultima - MAX_FILAS_DIA + 1);
    const filas = ultima < 2 ? [] : hoja.getRange(desde, 1, ultima - desde + 1, 6).getValues();
    const deHoy = {};
    filas.forEach((f, i) => { if (dia_(f[0], libro) === hoy) deHoy[f[1]] = {fila: desde + i, v: [Number(f[2]), Number(f[3]), Number(f[4]), Number(f[5])]}; });
    let n = Object.keys(deHoy).length, fin = ultima;
    for (const {texto, tipo, nuevo} of eventos) {
      let x = deHoy[texto];
      if (!x) {
        if (n >= MAX_FILAS_DIA) return {ok: false, error: 'lleno'};
        n++; x = deHoy[texto] = {fila: ++fin, v: [0, 0, 0, 0]};
        hoja.appendRow([hoy, texto, 0, 0, 0, 0]);
      }
      if (tipo === 'apertura') x.v[3]++; else if (tipo === 'final') x.v[2]++; else { x.v[0]++; if (nuevo === true) x.v[1]++; }
      hoja.getRange(x.fila, 3, 1, 4).setValues([x.v]);
    }
    SpreadsheetApp.flush();
    return {ok: true};
  } finally { candado.releaseLock(); }
}

function ver_(clave) {
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get('fallos') || 0);
  if (fallos >= 10) return {ok: false, error: 'espera'};
  const libro = libro_();
  const buena = String(libro.getSheetByName('Clave').getRange('B1').getValue()).trim();
  if (!buena || String(clave || '').trim() !== buena) {
    cache.put('fallos', String(fallos + 1), 900);
    return {ok: false, error: 'clave'};
  }
  const totales = {}, dias = {};
  for (const f of libro.getSheetByName('Lecturas').getDataRange().getValues().slice(1)) {
    const t = totales[f[1]] = totales[f[1]] || [0, 0, 0, 0], d = dia_(f[0], libro);
    t[0] += Number(f[2]); t[1] += Number(f[3]); t[2] += Number(f[4]); t[3] += Number(f[5] || 0);
    if (String(f[1])[0] === 'n') dias[d] = (dias[d] || 0) + Number(f[5] || 0);
  }
  return {ok: true, totales, dias};
}
