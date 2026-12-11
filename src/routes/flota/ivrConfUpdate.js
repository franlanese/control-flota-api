const { sql, poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');
const { waModo, llamarWa, WaError, ESTADO_WEB } = require('../../utils/whatsapp');

// Guardar del modal F7. Body: { conf?, wa? }
//   conf: modo IVR, CONFIG_SIS.Estado — 0=Sin IVR, 1=IVR Confirmación, 2=Con IVR, 3=Filtro VIP, 4=PBX
//   wa:   'activo' | 'suspendido' | 'vip' — sólo si el operador lo cambió.
//
// WhatsApp (docs/decisions/0022-whatsapp-por-url.md, D2 A): primero se llama a la URL del
// servicio; sólo si respondió OK se escribe estado_web. Si falla, el modo IVR se guarda igual y
// el error de WhatsApp vuelve en data.wa para el toast.
//
// El SP actualiza Estado y estado_web juntos, así que lo que no cambia se relee antes y se
// vuelve a escribir igual (sin SQL nuevo). Ventana de carrera de milisegundos entre la lectura y
// la escritura: aceptada.
const TIMEOUT_ACCION_MS = 8000;

module.exports = async (req, res) => {
    const body = req.body || {};
    const hayConf = body.conf !== undefined && body.conf !== null && String(body.conf).trim() !== '';
    const conf = hayConf ? Number(body.conf) : null;
    const wa = body.wa;

    if (hayConf && (!Number.isInteger(conf) || conf < 0 || conf > 4)) {
        return res.status(400).json({ success: false, error: 'conf debe ser un entero de 0 a 4' });
    }
    if (wa !== undefined && !Object.prototype.hasOwnProperty.call(ESTADO_WEB, wa)) {
        return res.status(400).json({ success: false, error: "wa debe ser 'activo', 'suspendido' o 'vip'" });
    }
    if (!hayConf && wa === undefined) {
        return res.status(400).json({ success: false, error: 'No hay nada para guardar' });
    }
    const modo = waModo();
    if (wa !== undefined && modo === 0) {
        return res.status(400).json({ success: false, error: 'WhatsApp no está habilitado en esta instalación' });
    }
    if (wa === 'vip' && modo !== 2) {
        return res.status(400).json({ success: false, error: 'El modo solo VIP sólo existe con WhatsApp Meta' });
    }

    // 1) WhatsApp primero.
    let resultadoWa = null;
    if (wa !== undefined) {
        try {
            await llamarWa(wa, TIMEOUT_ACCION_MS);
            resultadoWa = { ok: true, estado: wa };
        } catch (err) {
            if (!(err instanceof WaError)) {
                await registrarErrorWeb(err, req);
                console.error('Error al llamar al servicio de WhatsApp:', err);
            }
            resultadoWa = { ok: false, error: err instanceof WaError ? err.message : 'Error interno al llamar al servicio de WhatsApp.' };
        }
    }

    // 2) Base: Estado si vino, estado_web sólo si WhatsApp confirmó.
    if (!hayConf && !resultadoWa?.ok) {
        return res.json({ success: true, data: { wa: resultadoWa } });
    }
    try {
        const pool = await poolPromise;
        const actual = (await pool.request().execute('dbo.CFR_IVRConf_Get_web')).recordset[0] || {};
        const estado = hayConf ? conf : Number(actual.Estado) || 0;
        const estadoWeb = resultadoWa?.ok ? ESTADO_WEB[wa] : Number(actual.estado_web) || 0;

        await pool.request()
            .input('Estado', sql.Int, estado)
            .input('EstadoWeb', sql.Int, estadoWeb)
            .execute('dbo.CFR_IVRConf_Update_web');

        res.json({ success: true, data: { wa: resultadoWa } });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error al actualizar CONFIG_SIS:', err);
        res.status(500).json({
            success: false,
            error: resultadoWa?.ok
                ? 'WhatsApp se cambió, pero no se pudo guardar en la base (modo IVR / estado_web).'
                : 'Error interno al actualizar la configuración de IVR',
            data: { wa: resultadoWa },
        });
    }
};
