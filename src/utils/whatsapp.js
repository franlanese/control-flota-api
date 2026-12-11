// Servicio externo de WhatsApp (bot "wax"). Laravel no lo usaba: es comportamiento nuevo
// (docs/decisions/0022-whatsapp-por-url.md).
//
// La URL se arma con http://{CONF_WA_IP}:{CONF_WA_PUERTO}{ruta}, donde la ruta (con su query:
// password, msgautomatico, msgvip) se carga en Configuración. La URL completa NUNCA sale del API
// (D1): los mensajes de error que se devuelven al front no la incluyen.

// 0 = Sin WhatsApp, 1 = WhatsApp Endata (sin VIP), 2 = WhatsApp Meta (con VIP).
const waModo = () => {
    const v = process.env.CONF_WA_MODO;
    return v === '2' ? 2 : v === '1' ? 1 : 0;
};

// Rutas configurables por acción.
const RUTAS = {
    estado: 'CONF_ESTADO_URL',
    activo: 'CONF_ACTIVAR_URL',
    suspendido: 'CONF_DESACTIVAR_URL',
    vip: 'CONF_VIP_URL',
};

// Codifica sólo lo que no puede ir crudo en una URL (espacios, acentos, emojis...) y deja como
// está todo lo que ya es válido, incluido un %XX que el admin haya escrito a mano: encodeURI()
// lo convertiría en %25XX. Un "&" o "#" dentro de un mensaje no se puede distinguir de la
// sintaxis de la URL, así que esos caracteres no pueden ir en los textos.
const codificar = (s) => s.replace(/[^A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]/gu, c => encodeURIComponent(c));

class WaError extends Error {}

function armarUrl(accion) {
    const ip = (process.env.CONF_WA_IP || '').trim();
    const puerto = (process.env.CONF_WA_PUERTO || '').trim();
    let ruta = (process.env[RUTAS[accion]] || '').trim();
    if (!ip || !ruta) return null;
    if (!ruta.startsWith('/')) ruta = '/' + ruta;
    return `http://${ip}${puerto ? ':' + puerto : ''}${codificar(ruta)}`;
}

// GET a la ruta de la acción. Lanza WaError con un mensaje apto para mostrar al operador.
async function llamarWa(accion, timeoutMs) {
    const url = armarUrl(accion);
    if (!url) throw new WaError('El servicio de WhatsApp no está configurado (IP o ruta vacía).');
    let resp;
    try {
        resp = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
        if (err.name === 'TimeoutError') throw new WaError('El servicio de WhatsApp no respondió a tiempo.');
        throw new WaError('No se pudo conectar con el servicio de WhatsApp.');
    }
    if (!resp.ok) throw new WaError(`El servicio de WhatsApp respondió ${resp.status}.`);
    return resp;
}

// Estado real del bot. Respuesta del servicio:
//   { suspendido, soloVip, mensajeAviso, mensajeVip }
// suspendido manda sobre soloVip.
async function leerEstadoWa(timeoutMs) {
    const resp = await llamarWa('estado', timeoutMs);
    let j;
    try { j = await resp.json(); } catch { throw new WaError('El servicio de WhatsApp devolvió un estado ilegible.'); }
    const estado = j?.suspendido === true ? 'suspendido' : j?.soloVip === true ? 'vip' : 'activo';
    return { estado, mensajeAviso: j?.mensajeAviso ?? null, mensajeVip: j?.mensajeVip ?? null };
}

// Valor que se guarda en CONFIG_SIS.estado_web después de que el servicio confirmó (D2 A).
// 3 = Solo VIP es nuevo: antes sólo existían 0/1/2.
const ESTADO_WEB = { activo: 1, suspendido: 2, vip: 3 };

module.exports = { waModo, llamarWa, leerEstadoWa, WaError, ESTADO_WEB };
