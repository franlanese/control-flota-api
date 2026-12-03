const { poolPromise, sql } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Edita una base: CFR_Bases y su fila espejo de ZONAS (cod_zona = 60 + nro_base) en una sola
// transacción dentro del SP (docs/decisions/0020, decisión 1). No hay alta ni baja (decisión 2).

// cod_zona es smallint: 60 + nro_base no puede pasar de 32767.
const NRO_BASE_MAX = 32767 - 60;

function numero(valor) {
    if (valor === null || valor === undefined || String(valor).trim() === '') return null;
    const n = Number(String(valor).trim());
    return Number.isFinite(n) ? n : NaN;
}

function validar(nroBase, b) {
    if (!Number.isInteger(nroBase) || nroBase < 1 || nroBase > NRO_BASE_MAX) return { error: 'Base inválida' };

    const descCorta = String(b.desc_corta ?? '').trim();
    const descLarga = String(b.desc_larga ?? '').trim();
    if (!descCorta) return { error: 'La descripción corta es obligatoria' };
    if (!descLarga) return { error: 'La descripción es obligatoria' };
    if (descCorta.length > 40) return { error: 'La descripción corta admite hasta 40 caracteres' };
    if (descLarga.length > 50) return { error: 'La descripción admite hasta 50 caracteres' };

    const lat = numero(b.latitud_centro);
    const lng = numero(b.longitud_centro);
    if (lat === null || Number.isNaN(lat) || lat < -90 || lat > 90) return { error: 'La latitud del centro debe ser un número entre -90 y 90' };
    if (lng === null || Number.isNaN(lng) || lng < -180 || lng > 180) return { error: 'La longitud del centro debe ser un número entre -180 y 180' };

    return { datos: { descCorta, descLarga, lat, lng } };
}

module.exports = async (req, res) => {
    try {
        const nroBase = Number(req.params.nro_base);
        const { error, datos: d } = validar(nroBase, req.body || {});
        if (error) return res.status(400).json({ success: false, error });

        const pool = await poolPromise;
        const result = await pool.request()
            .input('nro_base', sql.SmallInt, nroBase)
            .input('desc_corta', sql.NVarChar(40), d.descCorta)
            .input('desc_larga', sql.NVarChar(50), d.descLarga)
            .input('latitud_centro', sql.Real, d.lat)
            .input('longitud_centro', sql.Real, d.lng)
            .execute('CFR_Parametros_Bases_Actualizar');

        const resultado = ((result.recordset || [])[0] || {}).resultado;
        if (resultado === 'no_existe') {
            return res.status(404).json({ success: false, error: `La base ${nroBase} no existe` });
        }
        if (resultado === 'sin_zona') {
            // Decisión 3: la fila espejo no se inventa; se carga a mano en las dos tablas.
            return res.status(409).json({
                success: false,
                error: `La base ${nroBase} no tiene su fila en ZONAS (cod_zona ${nroBase + 60}), así que el despacho no la usa. Pedí a soporte que la cargue.`,
            });
        }

        res.json({ success: true });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Bases_Actualizar:', err);
        res.status(500).json({ success: false, error: 'Error al guardar la base. No se modificó nada.' });
    }
};
