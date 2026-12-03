const { poolPromise, sql } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Réplica de ParametrosController@updateTarifa: los tres valores son obligatorios y numéricos.
// Fiel a Laravel (docs/decisions/0019, decisión 5): no hay límites; -1 es la marca de
// "deshabilitada" (y de campo vacío) y los importes negativos que eso produce son intencionales.
const CAMPOS = ['BajadaBandera', 'ValorFichaDist', 'ValorFichaTiempo'];

module.exports = async (req, res) => {
    try {
        const idTarifa = Number(req.params.id);
        if (!Number.isInteger(idTarifa) || idTarifa < 0 || idTarifa > 32767) {
            return res.status(400).json({ success: false, error: 'Tarifa inválida' });
        }

        const b = req.body || {};
        const valores = {};
        for (const campo of CAMPOS) {
            const v = b[campo];
            const n = (v === null || v === undefined || String(v).trim() === '') ? NaN : Number(v);
            if (!Number.isFinite(n)) {
                return res.status(400).json({ success: false, error: `${campo} es obligatorio y debe ser numérico` });
            }
            valores[campo] = n;
        }

        const pool = await poolPromise;
        const result = await pool.request()
            .input('IdTarifa', sql.SmallInt, idTarifa)
            .input('BajadaBandera', sql.Float, valores.BajadaBandera)
            .input('ValorFichaDist', sql.Float, valores.ValorFichaDist)
            .input('ValorFichaTiempo', sql.Float, valores.ValorFichaTiempo)
            .execute('CFR_Parametros_Tarifas_Actualizar');

        if (!((result.recordset || [])[0] || {}).actualizadas) {
            return res.status(404).json({ success: false, error: `La tarifa ${idTarifa} no existe` });
        }
        res.json({ success: true, data: { IdTarifa: idTarifa, ...valores } });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Tarifas_Actualizar:', err);
        res.status(500).json({ success: false, error: 'Error al actualizar la tarifa.' });
    }
};
