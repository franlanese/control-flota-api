const { poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Réplica de ParametrosController@getDescuento: porcentajes de variación de CONFIG_SIS.
// NULL se devuelve como null (el campo se ve vacío, como en Laravel).
module.exports = async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().execute('CFR_Parametros_Descuentos_Obtener');
        const fila = (result.recordset || [])[0] || {};
        res.json({
            success: true,
            data: { descuento: fila.Descuento ?? null, descuentoVIP: fila.DescuentoVIP ?? null },
        });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Descuentos_Obtener:', err);
        res.status(500).json({ success: false, error: err.message });
    }
};
