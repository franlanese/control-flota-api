const { poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Bases de Parámetros (docs/decisions/0020). Siguen en ZONAS: toda zona con cod_zona > 60 es una
// base y su número es cod_zona - 60. Laravel no tenía esta sección.
module.exports = async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().execute('CFR_Parametros_Bases_Lista');
        res.json({ success: true, data: result.recordset || [] });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Bases_Lista:', err);
        res.status(500).json({ success: false, error: err.message });
    }
};
