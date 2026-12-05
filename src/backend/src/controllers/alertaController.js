const alertaService = require('../services/alertaService');

const {
    generarExplicacionAlerta
} = require('../services/explicacionAlertaService');

// ==================================================
// INICIAR SEGUIMIENTO DE UNA ALERTA
// ==================================================

const iniciarSeguimiento = async (req, res) => {

    try {

        // ==================================================
        // OBTENER IDENTIFICADORES
        // ==================================================

        const alertaId = req.params.alertaId;
        const usuarioId = req.session.usuario.id_usuario;

        // ==================================================
        // INICIAR SEGUIMIENTO
        // ==================================================

        const alerta = await alertaService.iniciarSeguimiento(
            alertaId,
            usuarioId
        );

        if (!alerta) {
            return res.status(404).json({
                mensaje: 'La alerta no existe o no está pendiente'
            });
        }

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Seguimiento iniciado correctamente',
            alerta
        });

    } catch (error) {

        console.error(
            'Error al iniciar seguimiento:',
            error.message
        );

        if (error.message.includes('no es válido')) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al iniciar seguimiento'
        });
    }
};


// ==================================================
// CERRAR CASO DE UNA ALERTA
// ==================================================

const cerrarCaso = async (req, res) => {

    try {

        // ==================================================
        // OBTENER DATOS
        // ==================================================

        const alertaId = req.params.alertaId;
        const usuarioId = req.session.usuario.id_usuario;

        const { motivoCierre, observacionCierre } = req.body || {};

        // ==================================================
        // CERRAR CASO
        // ==================================================

        const alerta = await alertaService.cerrarCaso(
            alertaId,
            usuarioId,
            motivoCierre,
            observacionCierre
        );

        if (!alerta) {
            return res.status(409).json({
                mensaje: 'No fue posible cerrar el caso. Verifique que la alerta esté en seguimiento'
            });
        }

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Caso cerrado correctamente',
            alerta
        });

    } catch (error) {

        console.error('Error al cerrar caso:', error.message);

        if (
            error.message.includes('no es válido') ||
            error.message.includes('Debe ingresar')
        ) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al cerrar el caso'
        });
    }

};


// ==================================================
// REGISTRAR INTERVENCIÓN DE SEGUIMIENTO
// ==================================================


const registrarIntervencion = async (req, res) => {

    try {

        // ==================================================
        // OBTENER DATOS
        // ==================================================

        const alertaId = req.params.alertaId;
        const usuarioId = req.session.usuario.id_usuario;

        const {
            accion,
            resultado,
            clasificacionResultado
        } = req.body || {};

        // ==================================================
        // REGISTRAR INTERVENCIÓN
        // ==================================================

        const intervencion = await alertaService.registrarIntervencion(
            alertaId,
            usuarioId,
            accion,
            resultado ?? null,
            clasificacionResultado
        );

        if (!intervencion) {
            return res.status(409).json({
                mensaje: 'No fue posible registrar la intervención. Verifique que la alerta esté en seguimiento y que el usuario esté activo'
            });
        }

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(201).json({
            mensaje: 'Intervención registrada correctamente',
            intervencion
        });

    } catch (error) {

        console.error(
            'Error al registrar intervención:',
            error.message
        );

        if (
            error.message.includes('no es válido') ||
            error.message.includes('Debe ingresar') ||
            error.message.includes('Debe seleccionar')
        ) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al registrar intervención'
        });
    }
};



// ==================================================
// OBTENER HISTORIAL DE SEGUIMIENTO DE UN ESTUDIANTE
// ==================================================

const obtenerHistorialSeguimiento = async (req, res) => {

    try {

        // ==================================================
        // OBTENER IDENTIFICADOR DEL ESTUDIANTE
        // ==================================================

        const estudianteId = req.params.estudianteId;

        // ==================================================
        // CONSULTAR HISTORIAL
        // ==================================================

        const historial = await alertaService.obtenerHistorialSeguimiento(
            estudianteId
        );

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Historial de seguimiento obtenido correctamente',
            ...historial
        });

    } catch (error) {

        console.error(
            'Error al obtener historial de seguimiento:',
            error.message
        );

        if (error.message.includes('no es válido')) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al obtener historial de seguimiento'
        });
    }
};

// ==================================================
// OBTENER RESUMEN DE ALERTAS ACTIVAS POR NIVEL
// ==================================================

const obtenerResumenAlertas = async (req, res) => {

    try {

        const resumen = await alertaService.obtenerResumenAlertas();

        return res.status(200).json({
            mensaje: 'Resumen de alertas obtenido correctamente',
            resumen: resumen
        });

    } catch (error) {

        console.error(
            'Error al obtener resumen de alertas:',
            error.message
        );

        return res.status(500).json({
            mensaje: 'Error al obtener resumen de alertas'
        });
    }
};


// ==================================================
// OBTENER ESTUDIANTES CON ALERTAS ACTIVAS
// ==================================================

const obtenerEstudiantesConAlertas = async (req, res) => {

    try {

        const estudiantes = await alertaService.obtenerEstudiantesConAlertas();

        return res.status(200).json({
            mensaje: 'Estudiantes con alertas obtenidos correctamente',
            total: estudiantes.length,
            estudiantes: estudiantes
        });

    } catch (error) {

        console.error(
            'Error al obtener estudiantes con alertas:',
            error.message
        );

        return res.status(500).json({
            mensaje: 'Error al obtener estudiantes con alertas'
        });
    }
};


 // ==================================================
 // OBTENER TODOS LOS ESTUDIANTES
 // ==================================================

const obtenerTodosLosEstudiantes = async (req, res) => {

    try {

        // ==================================================
        // CONSULTAR ESTUDIANTES
        // ==================================================

        const estudiantes = await alertaService.obtenerTodosLosEstudiantes();

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Listado general de estudiantes obtenido correctamente',
            total: estudiantes.length,
            estudiantes: estudiantes
        });

    } catch (error) {

        console.error(
            'Error al obtener todos los estudiantes:',
            error.message
        );

        return res.status(500).json({
            mensaje: 'Error al obtener el listado general de estudiantes'
        });
    }
};



 // ==================================================
 // OBTENER FICHA INDIVIDUAL DE UN ESTUDIANTE
 // ==================================================

 const obtenerFichaEstudiante = async (req, res) => {

     try {

         const { estudianteId } = req.params;

         const estudiante = await alertaService.obtenerFichaEstudiante(estudianteId);

         if (!estudiante) {
             return res.status(404).json({
                 mensaje: 'Estudiante no encontrado'
             });
         }

         return res.status(200).json({
             mensaje: 'Ficha del estudiante obtenida correctamente',
             estudiante
         });

     } catch (error) {

         console.error('Error al obtener ficha del estudiante:', error);

         return res.status(500).json({
             mensaje: 'Error interno al obtener la ficha del estudiante'
         });
     }
 };

// ==================================================
// OBTENER ANTECEDENTES ESCOLARES DE UN ESTUDIANTE
// ==================================================

const obtenerAntecedentesEscolares = async (req, res) => {

    try {

        // ==================================================
        // OBTENER IDENTIFICADOR DEL ESTUDIANTE
        // ==================================================

        const { estudianteId } = req.params;

        // ==================================================
        // CONSULTAR ANTECEDENTES ESCOLARES
        // ==================================================

        const antecedentes =
            await alertaService.obtenerAntecedentesEscolares(
                estudianteId
            );

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Antecedentes escolares obtenidos correctamente',
            antecedentes
        });

    } catch (error) {

        console.error(
            'Error al obtener antecedentes escolares:',
            error.message
        );

        if (error.message.includes('no es válido')) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al obtener antecedentes escolares'
        });
    }
};


// ==================================================
// OBTENER HISTORIAL DE ALERTAS DE UN ESTUDIANTE
// ==================================================

const obtenerHistorialAlertas = async (req, res) => {

    try {

        // ==================================================
        // OBTENER IDENTIFICADOR DEL ESTUDIANTE
        // ==================================================

        const estudianteId = req.params.estudianteId;

        // ==================================================
        // CONSULTAR HISTORIAL
        // ==================================================

        const alertas = await alertaService.obtenerHistorialAlertas(
            estudianteId
        );

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Historial de alertas obtenido correctamente',
            total: alertas.length,
            alertas
        });

    } catch (error) {

        console.error(
            'Error al obtener historial de alertas:',
            error.message
        );

        if (error.message.includes('no es válido')) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al obtener el historial de alertas'
        });
    }
};


 // ==================================================
 // OBTENER HISTORIAL DE NIVELES DE ALERTA
 // HU-018: HISTORIAL Y EVOLUCIÓN
 // ==================================================

const obtenerHistorialNivelesAlerta = async (req, res) => {

    try {

        // ==================================================
        // OBTENER IDENTIFICADOR DEL ESTUDIANTE
        // ==================================================

        const estudianteId = req.params.estudianteId;

        // ==================================================
        // CONSULTAR HISTORIAL DE NIVELES
        // ==================================================

        const historial = await alertaService.obtenerHistorialNivelesAlerta(
            estudianteId
        );

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(200).json({
            mensaje: 'Historial de niveles obtenido correctamente',
            total: historial.length,
            historial
        });

    } catch (error) {

        console.error(
            'Error al obtener historial de niveles:',
            error.message
        );

        if (error.message.includes('no es válido')) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(500).json({
            mensaje: 'Error al obtener el historial de niveles'
        });
    }
};

// ==================================================
// EJECUTAR MOTOR GENERAL DE ALERTAS
// ==================================================

const ejecutarMotorAlertas = async (req, res) => {

    try {

        const resultado =
            await alertaService.registrarAlertasGenerales();

        return res.status(200).json({
    mensaje: resultado.evaluacionCompleta
        ? 'Motor de alertas ejecutado correctamente'
        : 'Motor de alertas ejecutado parcialmente. Algunas reglas quedaron pendientes.',
    ...resultado
        });

    } catch (error) {

        console.error(
            'Error al ejecutar motor de alertas:',
            error
        );

        return res.status(500).json({
            mensaje: 'Error al ejecutar el motor de alertas'
        });
    }
};




 // ==================================================
 // HU-015 - GENERAR EXPLICACIÓN DE ALERTA
 // ==================================================

const obtenerExplicacionAlerta = async (req, res) => {

    try {

        const { estudianteId } = req.params;
        const { alertaId } = req.body || {};

        if (!estudianteId || !alertaId) {
            return res.status(400).json({
                mensaje: 'Debe indicar el estudiante y la alerta'
            });
        }

        const resultado = await generarExplicacionAlerta(
            estudianteId,
            alertaId
        );

        return res.status(200).json({
            mensaje: 'Explicación generada correctamente',
            ...resultado
        });

    } catch (error) {

        console.error(
            'Error al generar explicación:',
            error.message
        );

        if (
            error.message.includes('no válidos') ||
            error.message.includes('no existe una alerta') ||
            error.message.includes('no tiene evidencias')
        ) {
            return res.status(400).json({
                mensaje: error.message
            });
        }

        return res.status(503).json({
            mensaje: 'No fue posible generar la explicación en este momento'
        });
    }
};


 // ==================================================
 // HU-009 - REGISTRAR OBSERVACIÓN DOCENTE
 // ==================================================

const registrarObservacionDocente = async (req, res) => {

    try {

        // ==================================================
        // OBTENER IDENTIFICADORES
        // ==================================================

        const { estudianteId } = req.params;

        const usuarioId = req.session.usuario.id_usuario;

        // ==================================================
        // OBTENER DATOS DE LA OBSERVACIÓN
        // ==================================================

        const {
            dimension,
            caracter,
            texto
        } = req.body;

        // ==================================================
        // REGISTRAR OBSERVACIÓN
        // ==================================================

        const observacion =
            await alertaService.registrarObservacionDocente({
                estudianteId,
                usuarioId,
                dimension,
                caracter,
                texto
            });

        // ==================================================
        // RESPUESTA
        // ==================================================

        return res.status(201).json({
            mensaje: 'Observación docente registrada correctamente',
            observacion
        });

    } catch (error) {

        console.error(
            'Error al registrar observación docente:',
            error.message
        );

        return res.status(500).json({
            mensaje: 'No fue posible registrar la observación docente'
        });
    }
};

// ==================================================
// EXPORTAR FUNCIONES
// ==================================================


module.exports = {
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
    obtenerExplicacionAlerta,
    registrarObservacionDocente,
    ejecutarMotorAlertas
};