const { poolPromise, sql } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Réplica de ParametrosController@update. Todo el guardado (ZONAS_HORARIOS, ZONAS y ZONAS_ALED)
// ocurre en una sola transacción dentro del SP (docs/decisions/0019, decisión 1).

const SMALLINT_MAX = 32767;

function entero(valor) {
    if (valor === null || valor === undefined || String(valor).trim() === '') return null;
    const n = Number(String(valor).trim());
    return Number.isInteger(n) ? n : NaN;
}

function numero(valor) {
    if (valor === null || valor === undefined || String(valor).trim() === '') return null;
    const n = Number(String(valor).trim());
    return Number.isFinite(n) ? n : NaN;
}

function validar(codZona, b) {
    if (!Number.isInteger(codZona) || codZona < 0 || codZona > SMALLINT_MAX) return { error: 'Zona inválida' };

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

    const radio = entero(b.radio_zona);
    const radioBusq = entero(b.RadioBusqBase);
    const tiempo = entero(b.tiempo_anticip_lanzamiento_age);
    if (radio === null || Number.isNaN(radio)) return { error: 'El radio de zona debe ser un número entero' };
    if (radioBusq === null || Number.isNaN(radioBusq)) return { error: 'El radio de búsqueda base debe ser un número entero' };
    if (tiempo === null || Number.isNaN(tiempo)) return { error: 'El tiempo de lanzamiento anticipado debe ser un número entero' };
    // Mismo mensaje y mínimos que Laravel.
    if (radio < 300 || radioBusq < 300 || tiempo < 5) {
        return { error: 'Radio zona o Radio Busqueda base no puede ser menor a 300, tiempo de lanzamiento no puede ser menor a 5' };
    }
    // Topes de las columnas (radio_zona se guarda /10 en un int; los otros dos son smallint).
    if (radio > 3000000) return { error: 'El radio de zona es demasiado grande' };
    if (radioBusq > SMALLINT_MAX) return { error: `El radio de búsqueda base no puede superar ${SMALLINT_MAX}` };
    if (tiempo > SMALLINT_MAX) return { error: `El tiempo de lanzamiento no puede superar ${SMALLINT_MAX}` };

    const lista = b.aledanas ?? [];
    if (!Array.isArray(lista) || lista.some(c => !Number.isInteger(c) || c < 0 || c > SMALLINT_MAX)) {
        return { error: 'La lista de zonas aledañas es inválida' };
    }
    if (lista.length > 200) return { error: 'Demasiadas zonas aledañas' };

    return {
        datos: { descCorta, descLarga, lat, lng, radio, radioBusq, tiempo, aledanas: lista.join(',') },
    };
}

module.exports = async (req, res) => {
    try {
        const codZona = Number(req.params.cod_zona);
        const { error, datos: d } = validar(codZona, req.body || {});
        if (error) return res.status(400).json({ success: false, error });

        const pool = await poolPromise;
        const result = await pool.request()
            .input('cod_zona', sql.SmallInt, codZona)
            .input('desc_corta', sql.NVarChar(40), d.descCorta)
            .input('desc_larga', sql.NVarChar(50), d.descLarga)
            .input('latitud_centro', sql.Real, d.lat)
            .input('longitud_centro', sql.Real, d.lng)
            .input('radio_zona', sql.Int, d.radio)
            .input('RadioBusqBase', sql.SmallInt, d.radioBusq)
            .input('tiempo_lanzamiento', sql.SmallInt, d.tiempo)
            .input('aledanas', sql.VarChar(4000), d.aledanas)
            .execute('CFR_Parametros_Zonas_Actualizar');

        const resultado = ((result.recordset || [])[0] || {}).resultado;
        if (resultado === 'no_existe') {
            return res.status(404).json({ success: false, error: `La zona ${codZona} no existe` });
        }
        if (resultado === 'sin_horario') {
            // Decisión 3: no se inventa la fila; se corrige a mano en la base.
            return res.status(409).json({
                success: false,
                error: `La zona ${codZona} no tiene configuración de radios (falta su fila en ZONAS_HORARIOS). Pedí a soporte que la cargue.`,
            });
        }

        res.json({ success: true });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Zonas_Actualizar:', err);
        res.status(500).json({ success: false, error: 'Error al guardar la zona. No se modificó nada.' });
    }
};
