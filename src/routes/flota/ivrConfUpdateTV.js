const { sql, poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

module.exports = async (req, res) => {
    try {
        const body = req.body || {};
        const AikoOperador = body.AikoOperador;

        // Laravel sólo mandaba 'ACTIVO' / 'INACTIVO' (checkbox). La columna es varchar(15):
        // cualquier otro valor se rechaza en vez de dejar que el UPDATE falle por truncado.
        if (AikoOperador !== 'ACTIVO' && AikoOperador !== 'INACTIVO') {
            return res.status(400).json({ success: false, error: "AikoOperador debe ser 'ACTIVO' o 'INACTIVO'" });
        }

        const pool = await poolPromise;
        await pool.request()
            .input('AikoOperador', sql.VarChar(15), AikoOperador)
            .execute('dbo.CFR_IVRConf_UpdateTV_web');

        res.json({ success: true });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error al actualizar AikoOperador:', err);
        res.status(500).json({
            success: false,
            error: 'Error interno al actualizar la configuración del operador virtual'
        });
    }
};
