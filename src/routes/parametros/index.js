const express = require('express');
const router = express.Router();
const { requierePermiso, soloLogin } = require('../../middleware/permisos');

// Grupo permiso:WebParametros de routes/web.php. Tarifa y porcentajes también exigen sólo
// WebParametros, igual que Laravel: WebRelojTarifa sólo oculta esa sección en la pantalla
// (docs/decisions/0019, decisión 4).
const puedeEditar = requierePermiso('WebParametros');

router.get('/sonido-alarma', soloLogin, require('./obtenerSonidoAlarma'));
router.put('/sonido-alarma', puedeEditar, require('./actualizarSonidoAlarma'));

router.get('/zonas', puedeEditar, require('./zonasLista'));               // ✔️ ParametrosController@getTable
router.put('/zonas/:cod_zona', puedeEditar, require('./zonaActualizar')); // ✔️ ParametrosController@update

// Sin equivalente en Laravel: bases separadas de ZONAS en CFR_Bases (docs/decisions/0020).
router.get('/bases', puedeEditar, require('./basesLista'));
router.put('/bases/:nro_base', puedeEditar, require('./baseActualizar'));

router.get('/tarifas', puedeEditar, require('./tarifasLista'));           // ✔️ ParametrosController@getTarifa
router.put('/tarifas/:id', puedeEditar, require('./tarifaActualizar'));   // ✔️ ParametrosController@updateTarifa

router.get('/descuentos', puedeEditar, require('./descuentosObtener'));     // ✔️ ParametrosController@getDescuento
router.put('/descuentos', puedeEditar, require('./descuentosActualizar'));  // ✔️ ParametrosController@updateDescuento

module.exports = router;
