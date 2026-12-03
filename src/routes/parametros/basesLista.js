const { poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Bases de CFR_Bases (separadas de ZONAS, docs/decisions/0020). Laravel no tenía esta pantalla:
// las bases eran las filas de ZONAS con cod_zona > 60. tiene_zona = 0 → falta la fila espejo en
// ZONAS (cod_zona = 60 + nro_base) que usa el despacho, y no se puede guardar (decisión 3).
module.exports = async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().execute('CFR_Parametros_Bases_Lista');
        const data = (result.recordset || []).map(b => ({ ...b, tiene_zona: b.tiene_zona === 1 }));
        res.json({ success: true, data });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Bases_Lista:', err);
        res.status(500).json({ success: false, error: err.message });
    }
};
