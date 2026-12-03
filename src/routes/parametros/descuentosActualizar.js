const { poolPromise, sql } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Réplica de ParametrosController@updateDescuento, con una diferencia: cada botón "Aplicar" manda
// sólo su campo. Un campo ausente no se toca; uno presente pero vacío se guarda como 0 (Laravel).
// Validación de Laravel: numérico y máximo 100, sin mínimo (decisión 5: fiel). Entero porque la
// columna es smallint y la pantalla no deja escribir decimales.
function leer(body, campo) {
    if (!Object.prototype.hasOwnProperty.call(body, campo)) return { valor: null };
    const v = body[campo];
    if (v === null || String(v).trim() === '') return { valor: 0 };
    const n = Number(String(v).trim());
    if (!Number.isInteger(n)) return { error: 'El porcentaje debe ser un número entero' };
    if (n > 100) return { error: 'El porcentaje no puede ser mayor a 100' };
    if (n < -32768) return { error: 'El porcentaje es demasiado bajo' };
    return { valor: n };
}

module.exports = async (req, res) => {
    try {
        const body = req.body || {};
        const desc = leer(body, 'descuento');
        const vip = leer(body, 'descuentoVIP');
        const error = desc.error || vip.error;
        if (error) return res.status(400).json({ success: false, error });
        if (desc.valor === null && vip.valor === null) {
            return res.status(400).json({ success: false, error: 'No se indicó ningún porcentaje' });
        }

        const pool = await poolPromise;
        await pool.request()
            .input('Descuento', sql.SmallInt, desc.valor)
            .input('DescuentoVIP', sql.SmallInt, vip.valor)
            .execute('CFR_Parametros_Descuentos_Actualizar');

        res.json({ success: true });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Descuentos_Actualizar:', err);
        res.status(500).json({ success: false, error: 'Hubo un error al actualizar el porcentaje' });
    }
};
