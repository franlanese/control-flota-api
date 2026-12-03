const { poolPromise } = require('../../../db');
const { registrarErrorWeb } = require('../../utils/errorWeb');

// Réplica de ParametrosController@getTable + los datos que index() pasaba a los modales de zona.
// Cada zona trae sus aledañas visibles en orden (sin la propia zona) y, aparte, los códigos de las
// que no tienen zona principal: no se muestran para editar y el guardado las conserva al final
// (docs/decisions/0019, decisión 2).
module.exports = async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().execute('CFR_Parametros_Zonas_Lista');
        const [zonas = [], aledanas = []] = result.recordsets;

        const porZona = new Map();
        for (const a of aledanas) {
            if (!porZona.has(a.cod_zona_pivot)) porZona.set(a.cod_zona_pivot, { visibles: [], ocultas: [] });
            const grupo = porZona.get(a.cod_zona_pivot);
            if (a.desc_corta !== null && a.desc_corta !== undefined) {
                grupo.visibles.push({ cod_zona: a.cod_zona_aled, desc_corta: a.desc_corta });
            } else {
                grupo.ocultas.push(a.cod_zona_aled);
            }
        }

        const data = zonas.map(z => {
            const grupo = porZona.get(z.cod_zona) || { visibles: [], ocultas: [] };
            return {
                ...z,
                tiene_horario: z.tiene_horario === 1,
                aledanas: grupo.visibles,
                aledanas_ocultas: grupo.ocultas,
            };
        });

        res.json({ success: true, data });
    } catch (err) {
        await registrarErrorWeb(err, req);
        console.error('Error en CFR_Parametros_Zonas_Lista:', err);
        res.status(500).json({ success: false, error: err.message });
    }
};
