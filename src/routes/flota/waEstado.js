const { registrarErrorWeb } = require('../../utils/errorWeb');
const { waModo, leerEstadoWa, WaError } = require('../../utils/whatsapp');

// Estado de WhatsApp para la barra de /flota y el modal F7. Sale SÓLO de la URL de estado del
// servicio, nunca de CONFIG_SIS.estado_web (docs/decisions/0022-whatsapp-por-url.md, D3).
// Se consulta cada 5 s por operador, directo al servicio (D4 A). Timeout de 4 s, menor que el
// intervalo, y el front no lanza una consulta nueva mientras la anterior no terminó.
const TIMEOUT_ESTADO_MS = 4000;

module.exports = async (req, res) => {
    if (waModo() === 0) return res.json({ success: true, data: { estado: 'sin' } });
    try {
        const data = await leerEstadoWa(TIMEOUT_ESTADO_MS);
        res.json({ success: true, data });
    } catch (err) {
        // Un servicio caído es esperable y con el polling se repetiría cada 5 s por operador:
        // no se registra en el log de errores, sólo se informa.
        if (err instanceof WaError) return res.status(502).json({ success: false, error: err.message });
        await registrarErrorWeb(err, req);
        console.error('Error al leer estado de WhatsApp:', err);
        res.status(500).json({ success: false, error: 'Error interno al leer el estado de WhatsApp' });
    }
};
