
const {
    analizarObservaciones
} = require('./src/services/analisisObservacionesService');

const {
    validarAnalisisObservaciones
} = require('./src/services/validacionObservacionesService');

const {
    evaluarAM05
} = require('./src/services/alertaService');

const alertaRepository =
    require('./src/repositories/alertaRepository');

// ==============================================
// ATEDA - PRUEBA POSITIVA AZ-08 + AM-05
// ==============================================

const anio = new Date().getFullYear();

const observaciones = [
    {
        observacion_id: 'PRUEBA_AM05_001',
        estudiante_id: 'EST_PRUEBA_AM05',
        fecha: `${anio}-08-05`,
        dimension: 'Académica',
        caracter: 'Atención',
        texto: 'El estudiante presenta dificultades para organizar los pasos necesarios en la resolución de problemas de Matemática y requiere orientación frecuente del docente.'
    },
    {
        observacion_id: 'PRUEBA_AM05_002',
        estudiante_id: 'EST_PRUEBA_AM05',
        fecha: `${anio}-08-20`,
        dimension: 'Académica',
        caracter: 'Atención',
        texto: 'El estudiante continúa necesitando apoyo para ordenar los pasos al resolver problemas matemáticos, incluso después de recibir instrucciones del docente.'
    }
];

const ejecutarPrueba = async () => {

    const obtenerOriginal =
        alertaRepository.obtenerObservacionesDocentes;

    try {

        console.log('====================================');
        console.log('PRUEBA POSITIVA AM-05');
        console.log('====================================');

        console.log('Observaciones simuladas:', observaciones.length);
        console.log('Diferencia entre fechas: 15 días');

        // 1. Análisis semántico real con Qwen
        const analisis =
            await analizarObservaciones(observaciones);

        console.log('\nANÁLISIS DE QWEN:');
        console.log(JSON.stringify(analisis, null, 4));

        // 2. Validación AZ-08
        const cumpleAZ08 =
            validarAnalisisObservaciones(
                analisis,
                observaciones
            );

        console.log('\nAZ-08 válida:', cumpleAZ08);

        if (!cumpleAZ08) {
            console.log(
                'PRUEBA NO SUPERADA: Qwen no identificó ' +
                'evidencia recurrente suficiente.'
            );
            process.exitCode = 1;
            return;
        }

        // 3. Simular únicamente la lectura del repositorio
        alertaRepository.obtenerObservacionesDocentes =
            async () => observaciones;

        // 4. Evaluar AM-05 con los grupos producidos por Qwen
        const detecciones = await evaluarAM05([
            {
                estudiante_id: 'EST_PRUEBA_AM05',
                regla: 'AZ-08',
                nivel: 'Azul',
                motivo: analisis.descripcion,
                observaciones_id: analisis.observaciones_id,
                grupos_recurrentes:
                    analisis.grupos_recurrentes || [],
                fecha: `${anio}-08-20`
            }
        ]);

        console.log('\nDETECCIONES AM-05:');
        console.log(JSON.stringify(detecciones, null, 4));

        const aprobada =
            detecciones.length === 1 &&
            detecciones[0].regla === 'AM-05' &&
            detecciones[0].nivel === 'Amarillo' &&
            detecciones[0].estudiante_id === 'EST_PRUEBA_AM05' &&
            detecciones[0].observaciones_id.includes(
                'PRUEBA_AM05_001'
            ) &&
            detecciones[0].observaciones_id.includes(
                'PRUEBA_AM05_002'
            );

        console.log('\n====================================');
        console.log(
            aprobada
                ? 'PRUEBA POSITIVA AM-05: APROBADA'
                : 'PRUEBA POSITIVA AM-05: NO APROBADA'
        );
        console.log('====================================');

        if (!aprobada) {
            process.exitCode = 1;
        }

    } catch (error) {

        console.error('ERROR EN PRUEBA AM-05:', error);
        process.exitCode = 1;

    } finally {

        alertaRepository.obtenerObservacionesDocentes =
            obtenerOriginal;
    }
};

ejecutarPrueba();
