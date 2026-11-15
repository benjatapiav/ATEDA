
const express = require('express');

const {
    iniciarSeguimiento,
    cerrarCaso,
    registrarIntervencion,
    obtenerHistorialSeguimiento,
    obtenerHistorialAlertas,
    obtenerHistorialNivelesAlerta,
    obtenerResumenAlertas,
    obtenerEstudiantesConAlertas,
    obtenerTodosLosEstudiantes,
    obtenerFichaEstudiante,
    obtenerAntecedentesEscolares,
    ejecutarMotorAlertas
} = require('../controllers/alertaController');

const {
    requiereAutenticacion,
    requiereRoles
} = require('../middlewares/authMiddleware');

const router = express.Router();

// ==================================================
// PERMISOS DE SEGUIMIENTO
// ==================================================

const permiteSeguimiento = requiereRoles(
    'Administrador',
    'Psicopedagogo'
);

// ==================================================
// LISTADO GENERAL DE ESTUDIANTES
// ==================================================

router.get(
    '/estudiantes/todos',
    requiereAutenticacion,
    obtenerTodosLosEstudiantes
);

// ==================================================
// ESTUDIANTES CON ALERTAS ACTIVAS
// ==================================================

router.get(
    '/estudiantes',
    requiereAutenticacion,
    obtenerEstudiantesConAlertas
);

// ==================================================
// FICHA INDIVIDUAL
// ==================================================

router.get(
    '/estudiantes/:estudianteId',
    requiereAutenticacion,
    obtenerFichaEstudiante
);

// ==================================================
// ANTECEDENTES ESCOLARES DEL ESTUDIANTE
// ==================================================

router.get(
    '/estudiantes/:estudianteId/antecedentes',
    requiereAutenticacion,
    obtenerAntecedentesEscolares
);

// ==================================================
// RESUMEN DE ALERTAS
// ==================================================

router.get(
    '/resumen',
    requiereAutenticacion,
    obtenerResumenAlertas
);

// ==================================================
// INICIAR SEGUIMIENTO
// ==================================================

router.patch(
    '/:alertaId/iniciar-seguimiento',
    requiereAutenticacion,
    permiteSeguimiento,
    iniciarSeguimiento
);

// ==================================================
// CERRAR CASO
// ==================================================

router.patch(
    '/:alertaId/cerrar-caso',
    requiereAutenticacion,
    permiteSeguimiento,
    cerrarCaso
);

// ==================================================
// REGISTRAR INTERVENCIÓN
// ==================================================

router.post(
    '/:alertaId/intervenciones',
    requiereAutenticacion,
    permiteSeguimiento,
    registrarIntervencion
);

// ==================================================
// HISTORIAL DE SEGUIMIENTO
// ==================================================

router.get(
    '/estudiantes/:estudianteId/seguimientos',
    requiereAutenticacion,
    requiereRoles(
        'Administrador',
        'Psicopedagogo',
        'Docente',
        'UTP',
        'Dirección'
    ),
    obtenerHistorialSeguimiento
);

// ==================================================
// HISTORIAL DE ALERTAS DEL ESTUDIANTE
// ==================================================

router.get(
    '/estudiantes/:estudianteId/alertas',
    requiereAutenticacion,
    requiereRoles(
        'Administrador',
        'Psicopedagogo',
        'Docente',
        'UTP',
        'Dirección'
    ),
    obtenerHistorialAlertas
);

 // ==================================================
 // HISTORIAL DE CAMBIOS DE NIVEL DE ALERTA
 // HU-018: HISTORIAL Y EVOLUCIÓN
 // ==================================================


router.get(
    '/estudiantes/:estudianteId/historial-niveles',
    requiereAutenticacion,
    requiereRoles(
        'Administrador',
        'Psicopedagogo',
        'Docente',
        'UTP',
        'Dirección'
    ),
    obtenerHistorialNivelesAlerta
);


// ==================================================
// EJECUTAR MOTOR GENERAL DE ALERTAS
// ==================================================

router.post(
    '/motor/ejecutar',
    requiereAutenticacion,
    requiereRoles('Administrador'),
    ejecutarMotorAlertas
);
// ==================================================
// EXPORTAR RUTAS
// ==================================================

module.exports = router;
