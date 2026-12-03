const { poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Réplica de ParametrosController@getTarifa. -1 en los tres valores = tarifa deshabilitada.
module.exports = async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().execute('CFR_Parametros_Tarifas_Lista');
        res.json({ success: true, data: result.recordset || [] });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Tarifas_Lista:', err);
        res.status(500).json({ success: false, error: err.message });
    }
};
