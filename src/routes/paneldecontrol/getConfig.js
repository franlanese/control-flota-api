// Flags de la instalación (.env) que el front necesita para mostrar u ocultar cosas. En Laravel
// Blade los imprimía como constantes JS en layouts/app.blade.php (__6horas, __ivr, __telvirtual).
// soloLogin: cualquier usuario logueado los puede leer (no exponen nada sensible).
// Mismo criterio que config('...') != 0 en PHP: sin definir, vacío o '0' = apagado.
const bit = (v) => v != null && v !== '' && v !== '0';

module.exports = async (req, res) => {
    res.json({
        success: true,
        data: {
            usar6Horas: process.env.CONF_6HORAS === '1',
            ivrActivo:  bit(process.env.CONF_IVR),
            // config('configuracion.AIKO'): muestra el checkbox "Telefonista virtual" del modal F7.
            aikoActivo: bit(process.env.CONF_AIKO),
            // 0 = Sin WhatsApp, 1 = Endata (sin VIP), 2 = Meta (con VIP). Sólo el modo: las rutas
            // del servicio no salen del API (docs/decisions/0022-whatsapp-por-url.md).
            waModo: require('../../utils/whatsapp').waModo()
        }
    });
};
