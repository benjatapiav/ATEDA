
const alertaRepository = require('../repositories/alertaRepository');
const { analizarObservaciones } = require('./analisisObservacionesService');
const { validarAnalisisObservaciones } = require('./validacionObservacionesService');
const pool = require('../config/database');

// ==================================================
// AZ-01: CALIFICACIÓN INFERIOR A 3.0
// ==================================================

const evaluarAZ01 = async () => {

    const calificaciones = await alertaRepository.buscarCalificacionesCriticas();

    return calificaciones.map(calificacion => ({
        estudiante_id: calificacion.estudiante_id,
        regla: 'AZ-01',
        nivel: 'Azul',
        motivo: `Calificación ${calificacion.nota} en ${calificacion.asignatura}`,
        calificacion_id: calificacion.calificacion_id,
        evaluacion_id: calificacion.evaluacion_id,
        fecha: calificacion.fecha
    }));
};

// ==================================================
// IDENTIFICAR SEMESTRE ACADÉMICO
// ==================================================

const obtenerSemestre = (fecha) => {

    const fechaEvaluacion = new Date(fecha);
    const anio = fechaEvaluacion.getUTCFullYear();
    const mes = fechaEvaluacion.getUTCMonth() + 1;

    return {
        anio,
        semestre: mes <= 6 ? 1 : 2
    };
};

// ==================================================
// AZ-02: CAÍDA DESDE ALTO RENDIMIENTO
// ==================================================


const evaluarAZ02 = async () => {

    const historial = await alertaRepository.obtenerHistorialAcademico();
    const grupos = new Map();
    const resultados = [];

    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE Y ASIGNATURA
    // ==================================================

    for (const registro of historial) {

        const clave = `${registro.estudiante_id}|${registro.asignatura_id}`;

        if (!grupos.has(clave)) {
            grupos.set(clave, []);
        }

        grupos.get(clave).push(registro);
    }

    // ==================================================
    // 2. PROCESAR CADA ESTUDIANTE Y ASIGNATURA
    // ==================================================

    for (const registros of grupos.values()) {

        const semestres = new Map();

        // Construir el historial académico por semestre.
        // Se conservan años anteriores para las comparaciones.

        for (const registro of registros) {

            const periodo = obtenerSemestre(registro.fecha);
            const clave = `${periodo.anio}-${periodo.semestre}`;

            if (!semestres.has(clave)) {
                semestres.set(clave, []);
            }

            semestres.get(clave).push(registro);
        }

        // ==================================================
        // 3. EVALUAR CALIFICACIONES CRÍTICAS DEL AÑO ACTUAL
        // ==================================================

        for (const registro of registros) {

            if (Number(registro.nota) >= 3.5) {
                continue;
            }

            const periodo = obtenerSemestre(registro.fecha);

            // Solo generar detecciones del año escolar actual.
            if (periodo.anio !== anioActual) {
                continue;
            }

            // Identificar el semestre inmediatamente anterior.
            const semestreAnterior = periodo.semestre === 1
                ? `${periodo.anio - 1}-2`
                : `${periodo.anio}-1`;

            const notasAnteriores =
                semestres.get(semestreAnterior) || [];

            if (notasAnteriores.length === 0) {
                continue;
            }

            // ==================================================
            // 4. CALCULAR PROMEDIO DEL SEMESTRE ANTERIOR
            // ==================================================

            const suma = notasAnteriores.reduce(
                (total, nota) => total + Number(nota.nota),
                0
            );

            const promedioAnterior =
                suma / notasAnteriores.length;

            // ==================================================
            // 5. GENERAR DETECCIÓN AZ-02
            // ==================================================

            if (promedioAnterior > 6.0) {

                resultados.push({
                    estudiante_id: registro.estudiante_id,
                    regla: 'AZ-02',
                    nivel: 'Azul',

                    motivo:
                        `Caída de rendimiento en ${registro.asignatura}: ` +
                        `promedio anterior ${promedioAnterior.toFixed(2)}, ` +
                        `nueva nota ${registro.nota}`,

                    calificacion_id: registro.calificacion_id,
                    evaluacion_id: registro.evaluacion_id,
                    fecha: registro.fecha
                });
            }
        }
    }

    return resultados;
};



 // ==================================================
 // AZ-03: DOS EVALUACIONES CON NOTAS INFERIORES A 3.5
 // MISMA ASIGNATURA, AÑO ACTUAL Y SEMESTRE
 // ==================================================

const evaluarAZ03 = async () => {

    const historial = await alertaRepository.obtenerHistorialAcademico();

    const grupos = new Map();
    const resultados = [];

    // Obtener el año actual.
    const anioActual = new Date().getFullYear();

    // ==================================================
    // AGRUPAR CALIFICACIONES
    // ==================================================

    for (const registro of historial) {

        // Considerar solamente notas inferiores a 3.5.
        if (Number(registro.nota) >= 3.5) {
            continue;
        }

        // Identificar año y semestre de la evaluación.
        const periodo = obtenerSemestre(registro.fecha);

        // Excluir años anteriores.
        if (periodo.anio !== anioActual) {
            continue;
        }

        // Agrupar por estudiante, asignatura y semestre.
        const clave = [
            registro.estudiante_id,
            registro.asignatura_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, new Map());
        }

        // Una evaluación se cuenta una sola vez,
        // aunque tenga más de una calificación.
        grupos.get(clave).set(registro.evaluacion_id, registro);
    }

    // ==================================================
    // IDENTIFICAR DOS O MÁS EVALUACIONES
    // ==================================================

    for (const evaluaciones of grupos.values()) {

        if (evaluaciones.size < 2) {
            continue;
        }

        const registros = Array.from(evaluaciones.values());

        // Ordenar cronológicamente.
        registros.sort(
            (a, b) => new Date(a.fecha) - new Date(b.fecha)
        );

        const ultimoRegistro = registros[registros.length - 1];
        const periodo = obtenerSemestre(ultimoRegistro.fecha);

        // ==================================================
        // GENERAR DETECCIÓN
        // ==================================================

        resultados.push({
            estudiante_id: registros[0].estudiante_id,
            regla: 'AZ-03',
            nivel: 'Azul',

            motivo:
                `Dos o más evaluaciones con calificaciones inferiores ` +
                `a 3.5 en ${registros[0].asignatura}, ` +
                `semestre ${periodo.semestre} de ${periodo.anio}`,

            calificaciones_id: registros.map(
                registro => registro.calificacion_id
            ),

            evaluaciones_id: registros.map(
                registro => registro.evaluacion_id
            ),

            anio: periodo.anio,
            semestre: periodo.semestre,
            fecha: ultimoRegistro.fecha
        });
    }

    return resultados;
};


// ==================================================
// AZ-04: NOTAS BAJAS EN DOS TRONCALES EN 30 DÍAS
// ==================================================

const evaluarAZ04 = async () => {

    const historial = await alertaRepository.obtenerHistorialAcademico();
    const estudiantes = new Map();
    const resultados = [];

    // Reunir notas bajas por estudiante.
    const anioActual = new Date().getFullYear();

    for (const registro of historial) {

    // Descartar calificaciones iguales o superiores a 3.5
    if (Number(registro.nota) >= 3.5) {
        continue;
    }

    // AZ-04: considerar solamente el año escolar actual
    const anioEvaluacion = new Date(registro.fecha).getFullYear();

    if (anioEvaluacion !== anioActual) {
        continue;
    }

    if (!estudiantes.has(registro.estudiante_id)) {
            estudiantes.set(registro.estudiante_id, []);
        }

        estudiantes.get(registro.estudiante_id).push(registro);
    }

    // Comparar asignaturas diferentes.
    for (const [estudianteId, registros] of estudiantes) {

        registros.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));

        for (let i = 0; i < registros.length; i++) {

            const primera = registros[i];

            for (let j = i + 1; j < registros.length; j++) {

                const segunda = registros[j];

                if (primera.asignatura_id === segunda.asignatura_id) {
                    continue;
                }

                // ==================================================
                // VALIDAR MISMO SEMESTRE ACADÉMICO
                // ==================================================

                const periodoPrimera = obtenerSemestre(primera.fecha);
                const periodoSegunda = obtenerSemestre(segunda.fecha);

                if (
                    periodoPrimera.anio !== periodoSegunda.anio ||
                    periodoPrimera.semestre !== periodoSegunda.semestre
                ) {
                    continue;
                }

                const diferenciaDias =
                    (new Date(segunda.fecha) - new Date(primera.fecha))
                    / (1000 * 60 * 60 * 24);

                if (diferenciaDias > 30) {
                    break;
                }

                resultados.push({
                    estudiante_id: estudianteId,
                    regla: 'AZ-04',
                    nivel: 'Azul',
                    motivo: `Calificaciones inferiores a 3.5 en ${primera.asignatura} y ${segunda.asignatura}, dentro de ${diferenciaDias} días`,
                    calificaciones_id: [
                        primera.calificacion_id,
                        segunda.calificacion_id
                    ],
                    evaluaciones_id: [
                        primera.evaluacion_id,
                        segunda.evaluacion_id
                    ],
                    fecha: segunda.fecha
                });
            }
        }
    }

    return resultados;
};

// ==================================================
// AZ-05: UNA TRONCAL Y DOS NO TRONCALES EN 30 DÍAS
// ==================================================


const evaluarAZ05 = async () => {

    const calificaciones = await alertaRepository.obtenerCalificacionesPorTipo();
    const estudiantes = new Map();
    const resultados = [];

    const anioActual = new Date().getFullYear();
    const MILISEGUNDOS_DIA = 1000 * 60 * 60 * 24;

    // ==================================================
    // 1. FILTRAR CALIFICACIONES DEL AÑO ACTUAL
    // ==================================================

    for (const registro of calificaciones) {

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        if (Number(registro.nota) >= 3.5) {
            continue;
        }

        if (!estudiantes.has(registro.estudiante_id)) {
            estudiantes.set(registro.estudiante_id, []);
        }

        estudiantes.get(registro.estudiante_id).push(registro);
    }

    // ==================================================
    // 2. EVALUAR CALIFICACIONES POR ESTUDIANTE
    // ==================================================

    for (const [estudianteId, registros] of estudiantes) {

        registros.sort(
            (a, b) => new Date(a.fecha) - new Date(b.fecha)
        );

        // Evitar reutilizar las mismas evaluaciones
        // en múltiples detecciones AZ-05.
        const evaluacionesUtilizadas = new Set();

        for (let i = 0; i < registros.length; i++) {

            const inicio = new Date(registros[i].fecha);
            const periodoInicio = obtenerSemestre(registros[i].fecha);

            // ==================================================
            // 3. CONSTRUIR VENTANA DE 30 DÍAS
            // ==================================================

            const ventana = registros.filter(registro => {

                const diferenciaDias =
                    (new Date(registro.fecha) - inicio)
                    / MILISEGUNDOS_DIA;

                const periodoRegistro = obtenerSemestre(registro.fecha);

                return (
                    diferenciaDias >= 0 &&
                    diferenciaDias <= 30 &&
                    periodoRegistro.anio === periodoInicio.anio &&
                    periodoRegistro.semestre === periodoInicio.semestre &&
                    !evaluacionesUtilizadas.has(
                        String(registro.evaluacion_id)
                    )
                );
            });

            // ==================================================
            // 4. SEPARAR TRONCALES Y NO TRONCALES
            // ==================================================

            const troncales = ventana.filter(
                registro => registro.clasificacion === 'Troncal'
            );

            const noTroncales = ventana.filter(
                registro => registro.clasificacion === 'No troncal'
            );

            if (troncales.length === 0 || noTroncales.length < 2) {
                continue;
            }

            // ==================================================
            // 5. SELECCIONAR EVALUACIONES DISTINTAS
            // ==================================================

            const troncal = troncales[0];

            const noTroncalesSeleccionadas = [];
            const evaluacionesSeleccionadas = new Set([
                String(troncal.evaluacion_id)
            ]);

            for (const registro of noTroncales) {

                const evaluacionId = String(registro.evaluacion_id);

                if (evaluacionesSeleccionadas.has(evaluacionId)) {
                    continue;
                }

                noTroncalesSeleccionadas.push(registro);
                evaluacionesSeleccionadas.add(evaluacionId);

                if (noTroncalesSeleccionadas.length === 2) {
                    break;
                }
            }

            if (noTroncalesSeleccionadas.length < 2) {
                continue;
            }

            const seleccion = [
                troncal,
                ...noTroncalesSeleccionadas
            ];

            // ==================================================
            // 6. REGISTRAR EVALUACIONES UTILIZADAS
            // ==================================================

            for (const registro of seleccion) {

                evaluacionesUtilizadas.add(
                    String(registro.evaluacion_id)
                );
            }

            // ==================================================
            // 7. DETERMINAR FECHA DE DETECCIÓN
            // ==================================================

            const fechaDeteccion = seleccion.reduce(
                (ultima, registro) =>
                    new Date(registro.fecha) > new Date(ultima)
                        ? registro.fecha
                        : ultima,
                seleccion[0].fecha
            );

            // ==================================================
            // 8. GENERAR DETECCIÓN AZ-05
            // ==================================================

            resultados.push({

                estudiante_id: estudianteId,
                regla: 'AZ-05',
                nivel: 'Azul',

                motivo:
                    'Una calificación inferior a 3.5 en una asignatura ' +
                    'troncal y dos en asignaturas no troncales, ' +
                    'correspondientes a evaluaciones distintas, ' +
                    'dentro de un período de 30 días',

                calificaciones_id: seleccion.map(
                    registro => registro.calificacion_id
                ),

                evaluaciones_id: seleccion.map(
                    registro => registro.evaluacion_id
                ),

                fecha: fechaDeteccion
            });
        }
    }

    return resultados;
};


// ==================================================
// AZ-06: CUATRO NOTAS BAJAS EN DOS NO TRONCALES
// ==================================================


const evaluarAZ06 = async () => {

    const calificaciones = await alertaRepository.obtenerCalificacionesPorTipo();
    const estudiantes = new Map();
    const resultados = [];

    const anioActual = new Date().getFullYear();
    const MILISEGUNDOS_DIA = 1000 * 60 * 60 * 24;

    // ==================================================
    // 1. FILTRAR CALIFICACIONES NO TRONCALES
    // ==================================================

    for (const registro of calificaciones) {

        if (registro.clasificacion !== 'No troncal') {
            continue;
        }

        if (Number(registro.nota) >= 3.5) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        if (!estudiantes.has(registro.estudiante_id)) {
            estudiantes.set(registro.estudiante_id, []);
        }

        estudiantes.get(registro.estudiante_id).push(registro);
    }

    // ==================================================
    // 2. EVALUAR CALIFICACIONES POR ESTUDIANTE
    // ==================================================

    for (const [estudianteId, registros] of estudiantes) {

        registros.sort(
            (a, b) => new Date(a.fecha) - new Date(b.fecha)
        );

        // Evitar reutilizar evaluaciones en detecciones
        // AZ-06 posteriores del mismo estudiante.
        const evaluacionesUtilizadas = new Set();

        for (let i = 0; i < registros.length; i++) {

            const inicio = new Date(registros[i].fecha);
            const periodoInicio = obtenerSemestre(registros[i].fecha);

            // ==================================================
            // 3. CONSTRUIR VENTANA DE 30 DÍAS
            // ==================================================

            const ventana = registros.filter(registro => {

                const diferenciaDias =
                    (new Date(registro.fecha) - inicio)
                    / MILISEGUNDOS_DIA;

                const periodoRegistro = obtenerSemestre(registro.fecha);

                return (
                    diferenciaDias >= 0 &&
                    diferenciaDias <= 30 &&
                    periodoRegistro.anio === periodoInicio.anio &&
                    periodoRegistro.semestre === periodoInicio.semestre &&
                    !evaluacionesUtilizadas.has(
                        String(registro.evaluacion_id)
                    )
                );
            });

            // ==================================================
            // 4. CONSERVAR EVALUACIONES DISTINTAS
            // ==================================================

            const evaluaciones = new Map();

            for (const registro of ventana) {

                const evaluacionId = String(registro.evaluacion_id);

                if (!evaluaciones.has(evaluacionId)) {
                    evaluaciones.set(evaluacionId, registro);
                }
            }

            const registrosUnicos = Array.from(
                evaluaciones.values()
            );

            if (registrosUnicos.length < 4) {
                continue;
            }

            // ==================================================
            // 5. COMPROBAR DOS ASIGNATURAS DIFERENTES
            // ==================================================

            const asignaturas = new Set(
                registrosUnicos.map(
                    registro => String(registro.asignatura_id)
                )
            );

            if (asignaturas.size < 2) {
                continue;
            }

            // ==================================================
            // 6. SELECCIONAR CUATRO EVALUACIONES
            // ==================================================

            const seleccion = [];
            const asignaturasSeleccionadas = new Set();

            // Primero seleccionar evaluaciones que representen
            // dos asignaturas diferentes.
            for (const registro of registrosUnicos) {

                const asignaturaId = String(registro.asignatura_id);

                if (asignaturasSeleccionadas.has(asignaturaId)) {
                    continue;
                }

                seleccion.push(registro);
                asignaturasSeleccionadas.add(asignaturaId);

                if (asignaturasSeleccionadas.size === 2) {
                    break;
                }
            }

            // Completar las cuatro evaluaciones.
            const idsSeleccionados = new Set(
                seleccion.map(
                    registro => String(registro.evaluacion_id)
                )
            );

            for (const registro of registrosUnicos) {

                if (seleccion.length === 4) {
                    break;
                }

                const evaluacionId = String(registro.evaluacion_id);

                if (idsSeleccionados.has(evaluacionId)) {
                    continue;
                }

                seleccion.push(registro);
                idsSeleccionados.add(evaluacionId);
            }

            if (seleccion.length < 4) {
                continue;
            }

            // ==================================================
            // 7. REGISTRAR EVALUACIONES UTILIZADAS
            // ==================================================

            for (const registro of seleccion) {

                evaluacionesUtilizadas.add(
                    String(registro.evaluacion_id)
                );
            }

            // ==================================================
            // 8. DETERMINAR FECHA DE DETECCIÓN
            // ==================================================

            const fechaDeteccion = seleccion.reduce(
                (ultima, registro) =>
                    new Date(registro.fecha) > new Date(ultima)
                        ? registro.fecha
                        : ultima,
                seleccion[0].fecha
            );

            // ==================================================
            // 9. GENERAR DETECCIÓN AZ-06
            // ==================================================

            resultados.push({

                estudiante_id: estudianteId,
                regla: 'AZ-06',
                nivel: 'Azul',

                motivo:
                    'Cuatro calificaciones inferiores a 3.5 ' +
                    'en al menos dos asignaturas no troncales, ' +
                    'correspondientes a evaluaciones distintas, ' +
                    'dentro de un período de 30 días',

                calificaciones_id: seleccion.map(
                    registro => registro.calificacion_id
                ),

                evaluaciones_id: seleccion.map(
                    registro => registro.evaluacion_id
                ),

                fecha: fechaDeteccion
            });
        }
    }

    return resultados;
};


// ==================================================
// AZ-07: ASISTENCIA MENSUAL INFERIOR AL 85 %
// ==================================================

const evaluarAZ07 = async () => {

    const asistencias = await alertaRepository.obtenerAsistenciasBajas();

    return asistencias.map(registro => ({
        estudiante_id: registro.estudiante_id,
        regla: 'AZ-07',
        nivel: 'Azul',
        motivo: `Asistencia de ${registro.porcentaje_asistencia}% en ${registro.mes}/${registro.anio}, inferior al 85%`,
        asistencia_id: registro.asistencia_id,
        anio: registro.anio,
        mes: registro.mes,
        porcentaje_asistencia: Number(registro.porcentaje_asistencia)
    }));
};



 // ==================================================
 // AZ-08: DIFICULTAD EDUCATIVA PERSISTENTE
 // EN OBSERVACIONES DOCENTES
 // ==================================================

 const evaluarAZ08 = async () => {

    const anioEscolar = new Date().getFullYear();

    const observaciones =
        await alertaRepository.obtenerObservacionesDocentes(anioEscolar);

    const estudiantes = new Map();
    const resultados = [];

    // ==================================================
    // AGRUPAR OBSERVACIONES POR ESTUDIANTE
    // ==================================================

    for (const observacion of observaciones) {

        if (!estudiantes.has(observacion.estudiante_id)) {
            estudiantes.set(observacion.estudiante_id, []);
        }

        estudiantes.get(observacion.estudiante_id).push(observacion);
    }

    // ==================================================
    // ANALIZAR Y VALIDAR CADA ESTUDIANTE
    // ==================================================

    for (const [estudianteId, registros] of estudiantes) {

        let analisis;

        try {

            analisis = await analizarObservaciones(registros);

        } catch (error) {

            console.error(
                `[AZ-08] Error al analizar estudiante ${estudianteId}:`,
                error.message
            );

            throw new Error(
                `AZ-08 incompleta: falló el análisis del estudiante ${estudianteId}`,
                { cause: error }
            );
        }

        if (!validarAnalisisObservaciones(analisis, registros)) {
            continue;
        }

        // ==================================================
        // CONSERVAR EVIDENCIAS VALIDADAS
        // ==================================================

        const evidencia = registros.filter(observacion =>
            analisis.observaciones_id.includes(observacion.observacion_id)
        );

        // ==================================================
        // IDENTIFICAR FECHA DE LA ÚLTIMA EVIDENCIA
        // ==================================================

        const ultimaFecha = evidencia.reduce((ultima, observacion) => {
            return new Date(observacion.fecha) > new Date(ultima)
                ? observacion.fecha
                : ultima;
        }, evidencia[0].fecha);

        // ==================================================
        // GENERAR RESULTADO DE AZ-08
        // ==================================================

        resultados.push({
            estudiante_id: estudianteId,
            regla: 'AZ-08',
            nivel: 'Azul',
            motivo: analisis.descripcion.trim(),
            observaciones_id: analisis.observaciones_id,
            grupos_recurrentes: analisis.grupos_recurrentes || [],
            fecha: ultimaFecha
        });
    }

    return resultados;
};

 
 // ==================================================
 // AZ-09: DESCENSO CONSECUTIVO DE CALIFICACIONES
 // ==================================================


 // ==================================================
 // AZ-09: DESCENSO CONSECUTIVO DE CALIFICACIONES
 // DENTRO DE UN MISMO SEMESTRE ACADÉMICO
 // ==================================================


const evaluarAZ09 = async () => {

    const historial = await alertaRepository.obtenerHistorialAcademico();
    const grupos = new Map();
    const resultados = [];

    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE, ASIGNATURA Y SEMESTRE
    // ==================================================

    for (const registro of historial) {

        const periodo = obtenerSemestre(registro.fecha);

        // Solo analizar el año escolar actual.
        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            registro.estudiante_id,
            registro.asignatura_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, []);
        }

        grupos.get(clave).push(registro);
    }

    // ==================================================
    // 2. ANALIZAR CADA GRUPO SEMESTRAL
    // ==================================================

    for (const registros of grupos.values()) {

        registros.sort((a, b) => {

            const diferencia =
                new Date(a.fecha) - new Date(b.fecha);

            if (diferencia !== 0) {
                return diferencia;
            }

            return String(a.evaluacion_id).localeCompare(
                String(b.evaluacion_id)
            );
        });

        // ==================================================
        // 3. AGRUPAR CALIFICACIONES POR EVALUACIÓN
        // ==================================================

        const evaluaciones = new Map();

        for (const registro of registros) {

            const evaluacionId = String(registro.evaluacion_id);

            if (!evaluaciones.has(evaluacionId)) {

                evaluaciones.set(evaluacionId, {
                    estudiante_id: registro.estudiante_id,
                    asignatura: registro.asignatura,
                    evaluacion_id: registro.evaluacion_id,
                    fecha: registro.fecha,
                    calificaciones: []
                });
            }

            evaluaciones.get(evaluacionId).calificaciones.push({
                calificacion_id: registro.calificacion_id,
                nota: Number(registro.nota)
            });
        }

        // ==================================================
        // 4. CALCULAR PROMEDIO POR EVALUACIÓN
        // ==================================================

        const registrosUnicos = [];

        for (const evaluacion of evaluaciones.values()) {

            const calificaciones = evaluacion.calificaciones;

            if (
                calificaciones.length === 0 ||
                calificaciones.some(
                    calificacion => !Number.isFinite(calificacion.nota)
                )
            ) {
                continue;
            }

            const suma = calificaciones.reduce(
                (total, calificacion) =>
                    total + calificacion.nota,
                0
            );

            registrosUnicos.push({
                ...evaluacion,
                nota: suma / calificaciones.length,
                calificaciones_id: calificaciones.map(
                    calificacion => calificacion.calificacion_id
                )
            });
        }

        if (registrosUnicos.length < 3) {
            continue;
        }

        // ==================================================
        // 5. COMPARAR TRES EVALUACIONES CONSECUTIVAS
        // ==================================================

        // Evitar reutilizar evaluaciones en detecciones
        // AZ-09 posteriores del mismo grupo.
        const evaluacionesUtilizadas = new Set();

        for (let i = 0; i <= registrosUnicos.length - 3; i++) {

            const primera = registrosUnicos[i];
            const segunda = registrosUnicos[i + 1];
            const tercera = registrosUnicos[i + 2];

            const ids = [
                primera.evaluacion_id,
                segunda.evaluacion_id,
                tercera.evaluacion_id
            ].map(String);

            if (
                ids.some(id => evaluacionesUtilizadas.has(id))
            ) {
                continue;
            }

            // Debe existir descenso estricto.
            if (
                segunda.nota >= primera.nota ||
                tercera.nota >= segunda.nota
            ) {
                continue;
            }

            // ==================================================
            // 6. VALIDAR CAÍDA ACUMULADA
            // ==================================================

            const caida = primera.nota - tercera.nota;

            if (caida < 1.5 - 0.000000001) {
                continue;
            }

            const periodo = obtenerSemestre(primera.fecha);

            // ==================================================
            // 7. REGISTRAR EVALUACIONES UTILIZADAS
            // ==================================================

            for (const id of ids) {
                evaluacionesUtilizadas.add(id);
            }

            // ==================================================
            // 8. GENERAR DETECCIÓN AZ-09
            // ==================================================

            resultados.push({

                estudiante_id: primera.estudiante_id,
                regla: 'AZ-09',
                nivel: 'Azul',

                motivo:
                    `Descenso consecutivo en ${primera.asignatura}, ` +
                    `semestre ${periodo.semestre} de ${periodo.anio}: ` +
                    `${primera.nota.toFixed(2)} → ` +
                    `${segunda.nota.toFixed(2)} → ` +
                    `${tercera.nota.toFixed(2)}. ` +
                    `Caída acumulada de ${caida.toFixed(2)} puntos`,

                calificaciones_id: [
                    ...primera.calificaciones_id,
                    ...segunda.calificaciones_id,
                    ...tercera.calificaciones_id
                ],

                evaluaciones_id: [
                    primera.evaluacion_id,
                    segunda.evaluacion_id,
                    tercera.evaluacion_id
                ],

                anio: periodo.anio,
                semestre: periodo.semestre,
                fecha: tercera.fecha
            });
        }
    }

    return resultados;
};

// ==================================================
// AM-01: BAJO RENDIMIENTO PERSISTENTE
// TRES EVALUACIONES DISTINTAS BAJO 3.5
// MISMA ASIGNATURA TRONCAL Y SEMESTRE
// ==================================================

const evaluarAM01 = async () => {

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE, ASIGNATURA Y SEMESTRE
    // ==================================================

    for (const registro of historial) {

        const nota = Number(registro.nota);

        if (!Number.isFinite(nota) || nota >= 3.5) {
            continue;
        }

        if (
            !registro.estudiante_id ||
            registro.asignatura_id == null ||
            registro.evaluacion_id == null ||
            registro.calificacion_id == null ||
            !registro.fecha
        ) {
            continue;
        }

        const fecha = new Date(registro.fecha);

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            registro.estudiante_id,
            registro.asignatura_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: registro.estudiante_id,
                asignatura_id: registro.asignatura_id,
                asignatura: registro.asignatura,
                anio: periodo.anio,
                semestre: periodo.semestre,
                evaluaciones: new Map()
            });
        }

        const grupo = grupos.get(clave);
        const evaluacionId = String(registro.evaluacion_id);

        if (!grupo.evaluaciones.has(evaluacionId)) {
            grupo.evaluaciones.set(evaluacionId, {
                evaluacion_id: registro.evaluacion_id,
                fecha: registro.fecha,
                calificaciones_id: new Set()
            });
        }

        grupo.evaluaciones
            .get(evaluacionId)
            .calificaciones_id
            .add(registro.calificacion_id);
    }

    // ==================================================
    // 2. IDENTIFICAR TRES EVALUACIONES DISTINTAS
    // ==================================================

    for (const grupo of grupos.values()) {

        const evaluaciones = [...grupo.evaluaciones.values()]
            .sort((a, b) =>
                new Date(a.fecha) - new Date(b.fecha)
            );

        if (evaluaciones.length < 3) {
            continue;
        }

        // Una detección por asignatura y semestre.
        // Conservar todas las evaluaciones que cumplen.
        const ultima = evaluaciones[evaluaciones.length - 1];

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            asignatura_id: grupo.asignatura_id,
            asignatura: grupo.asignatura,
            regla: 'AM-01',
            nivel: 'Amarillo',
            motivo:
                `${evaluaciones.length} evaluaciones con notas ` +
                `inferiores a 3.5 en ${grupo.asignatura}, ` +
                `semestre ${grupo.semestre} de ${grupo.anio}`,

            calificaciones_id: [
                ...new Set(
                    evaluaciones.flatMap(evaluacion =>
                        [...evaluacion.calificaciones_id]
                    )
                )
            ],

            evaluaciones_id: evaluaciones.map(
                evaluacion => evaluacion.evaluacion_id
            ),

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: ultima.fecha
        });
    }

    return resultados;
};



 // ==================================================
 // AM-02: AGRAVAMIENTO DE DESCENSO ACADÉMICO
 // AZ-09 + CUARTA EVALUACIÓN DESCENDENTE
 // CAÍDA ACUMULADA MÍNIMA DE 2.0 PUNTOS
 // ==================================================

const evaluarAM02 = async (deteccionesAZ09) => {

    if (!Array.isArray(deteccionesAZ09)) {
        throw new TypeError(
            'AM-02 requiere un arreglo de detecciones AZ-09'
        );
    }

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const anioActual = new Date().getFullYear();
    const grupos = new Map();
    const resultados = [];

    // ==================================================
    // 1. AGRUPAR CALIFICACIONES POR EVALUACIÓN
    // ==================================================

    for (const registro of historial) {

        if (
            registro.estudiante_id == null ||
            registro.asignatura_id == null ||
            registro.evaluacion_id == null ||
            registro.calificacion_id == null ||
            registro.fecha == null
        ) {
            continue;
        }

        const fecha = new Date(registro.fecha);
        const nota = Number(registro.nota);

        if (
            !Number.isFinite(fecha.getTime()) ||
            !Number.isFinite(nota)
        ) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = JSON.stringify([
            String(registro.estudiante_id),
            String(registro.asignatura_id),
            periodo.anio,
            periodo.semestre
        ]);

        if (!grupos.has(clave)) {
            grupos.set(clave, new Map());
        }

        const evaluaciones = grupos.get(clave);
        const evaluacionId = String(registro.evaluacion_id);

        if (!evaluaciones.has(evaluacionId)) {
            evaluaciones.set(evaluacionId, {
                estudiante_id: String(registro.estudiante_id),
                asignatura_id: String(registro.asignatura_id),
                asignatura: registro.asignatura,
                evaluacion_id: evaluacionId,
                fecha,
                notas: [],
                calificaciones_id: []
            });
        }

        const evaluacion = evaluaciones.get(evaluacionId);

        evaluacion.notas.push(nota);
        evaluacion.calificaciones_id.push(
            String(registro.calificacion_id)
        );
    }

    // ==================================================
    // 2. CONSTRUIR HISTORIAL ORDENADO
    // ==================================================

    const historiales = new Map();
    const indices = new Map();

    for (const [clave, evaluaciones] of grupos) {

        const registros = [...evaluaciones.values()]
            .map(evaluacion => ({
                ...evaluacion,
                nota: evaluacion.notas.reduce(
                    (suma, nota) => suma + nota, 0
                ) / evaluacion.notas.length
            }))
            .sort((a, b) =>
                a.fecha - b.fecha ||
                a.evaluacion_id.localeCompare(b.evaluacion_id)
            );

        historiales.set(clave, registros);

        for (let i = 0; i < registros.length; i++) {
            indices.set(
                JSON.stringify([
                    clave,
                    registros[i].evaluacion_id
                ]),
                i
            );
        }
    }

    // ==================================================
    // 3. EVALUAR DETECCIONES AZ-09
    // ==================================================

    const episodiosRegistrados = new Set();
    const evaluacionesUtilizadas = new Set();

    for (const deteccion of deteccionesAZ09) {

        if (
            !deteccion ||
            deteccion.regla !== 'AZ-09' ||
            deteccion.estudiante_id == null ||
            !Array.isArray(deteccion.evaluaciones_id) ||
            deteccion.evaluaciones_id.length !== 3
        ) {
            continue;
        }

        const estudianteId = String(deteccion.estudiante_id);
        const idsAZ09 = deteccion.evaluaciones_id.map(String);

        if (new Set(idsAZ09).size !== 3) {
            continue;
        }

        // Buscar el grupo académico al que pertenecen
        // las tres evaluaciones de AZ-09.

        for (const [clave, registros] of historiales) {

            const periodo = JSON.parse(clave);

            if (periodo[0] !== estudianteId) {
                continue;
            }

            if (registros.length < 4) {
                continue;
            }

            const posiciones = idsAZ09.map(id =>
                indices.get(JSON.stringify([clave, id]))
            );

            if (posiciones.some(pos => pos === undefined)) {
                continue;
            }

            const [i, j, k] = posiciones;

            // Las tres evaluaciones de AZ-09 deben
            // ser consecutivas y estar en orden.

            if (j !== i + 1 || k !== j + 1) {
                continue;
            }

            const cuarta = registros[k + 1];

            if (!cuarta) {
                continue;
            }

            const primera = registros[i];
            const segunda = registros[j];
            const tercera = registros[k];

            // La cuarta evaluación debe ser posterior
            // a la tercera, no del mismo día.

            if (cuarta.fecha <= tercera.fecha) {
                continue;
            }

            // Confirmar descenso estricto.

            if (
                segunda.nota >= primera.nota ||
                tercera.nota >= segunda.nota ||
                cuarta.nota >= tercera.nota
            ) {
                continue;
            }

            const caida = primera.nota - cuarta.nota;

            if (caida < 2.0 - 0.000000001) {
                continue;
            }

            const seleccion = [
                primera,
                segunda,
                tercera,
                cuarta
            ];

            const clavesEvidencias = seleccion.map(
                evaluacion =>
                    `${estudianteId}|${evaluacion.evaluacion_id}`
            );

            // No reutilizar evaluaciones de episodios
            // AM-02 anteriores de esta ejecución.

            if (clavesEvidencias.some(
                id => evaluacionesUtilizadas.has(id)
            )) {
                continue;
            }

            const claveEpisodio = JSON.stringify([
                estudianteId,
                ...seleccion.map(e => e.evaluacion_id)
            ]);

            if (episodiosRegistrados.has(claveEpisodio)) {
                continue;
            }

            // ==================================================
            // 4. GENERAR DETECCIÓN AM-02
            // ==================================================

            resultados.push({
                estudiante_id: estudianteId,
                regla: 'AM-02',
                nivel: 'Amarillo',

                motivo:
                    `Agravamiento de descenso académico en ` +
                    `${primera.asignatura}: ` +
                    seleccion.map(e => e.nota.toFixed(2)).join(' → ') +
                    `. Caída acumulada de ${caida.toFixed(2)} puntos`,

                regla_origen: 'AZ-09',
                asignatura_id: primera.asignatura_id,

                evaluaciones_id: seleccion.map(
                    evaluacion => evaluacion.evaluacion_id
                ),

                calificaciones_id: [
                    ...new Set(seleccion.flatMap(
                        evaluacion => evaluacion.calificaciones_id
                    ))
                ],

                anio: anioActual,
                semestre: periodo[3],
                fecha: cuarta.fecha.toISOString().slice(0, 10)
            });

            episodiosRegistrados.add(claveEpisodio);

            for (const id of clavesEvidencias) {
                evaluacionesUtilizadas.add(id);
            }

            break;
        }
    }

    return resultados;
};

// ==================================================
// AM-04: ASISTENCIA BAJA PERSISTENTE
// DOS MESES CONSECUTIVOS INFERIORES AL 85%
// ==================================================


const evaluarAM04 = async () => {

    const asistencias =
        await alertaRepository.obtenerAsistenciasBajas();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR REGISTROS MENSUALES
    // ==================================================

    for (const registro of asistencias) {

        const anio = Number(registro.anio);
        const mes = Number(registro.mes);
        const porcentaje = Number(
            registro.porcentaje_asistencia
        );

        if (
            registro.estudiante_id == null ||
            registro.asistencia_id == null ||
            anio !== anioActual ||
            !Number.isInteger(mes) ||
            mes < 1 ||
            mes > 12 ||
            !Number.isFinite(porcentaje)
        ) {
            continue;
        }

        const diasClase = Number(registro.dias_clase);
        const diasPresentes = Number(registro.dias_presentes);

        const porcentajeReal =
            registro.dias_clase != null &&
            registro.dias_presentes != null &&
            Number.isFinite(diasClase) &&
            Number.isFinite(diasPresentes) &&
            diasClase > 0
                ? (diasPresentes / diasClase) * 100
                : porcentaje;

        const estudianteId = String(
            registro.estudiante_id
        );

        if (!grupos.has(estudianteId)) {
            grupos.set(estudianteId, new Map());
        }

        const meses = grupos.get(estudianteId);

        if (meses.has(mes)) {
            throw new Error(
                `AM-04: registros duplicados para ` +
                `estudiante ${estudianteId}, mes ${mes}/${anio}`
            );
        }

        meses.set(mes, {
            asistencia_id: registro.asistencia_id,
            mes,
            anio,
            porcentaje: porcentajeReal
        });
    }

    // ==================================================
    // 2. IDENTIFICAR EPISODIOS INDEPENDIENTES
    // ==================================================

    for (const [estudianteId, meses] of grupos) {

        const ordenados = [...meses.values()]
            .sort((a, b) => a.mes - b.mes);

        let episodio = [];

        const registrarEpisodio = () => {

            if (episodio.length < 2) {
                return;
            }

            const primero = episodio[0];
            const ultimo = episodio[episodio.length - 1];

            resultados.push({
                estudiante_id: estudianteId,
                regla: 'AM-04',
                nivel: 'Amarillo',

                motivo:
                    `Asistencia inferior al 85% durante ` +
                    `${episodio.length} meses consecutivos, ` +
                    `desde ${primero.mes}/${anioActual} ` +
                    `hasta ${ultimo.mes}/${anioActual}.`,

                asistencias_id: episodio.map(
                    registro => registro.asistencia_id
                ),

                anio: anioActual,

                meses: episodio.map(
                    registro => registro.mes
                ),

                fecha: new Date(
                    Date.UTC(anioActual, ultimo.mes, 0)
                ).toISOString().slice(0, 10)
            });
        };

        // ==================================================
        // 3. RECORRER LOS MESES EN ORDEN
        // ==================================================

        for (const actual of ordenados) {

            if (actual.porcentaje >= 85) {

                registrarEpisodio();
                episodio = [];

                continue;
            }

            if (episodio.length === 0) {

                episodio = [actual];

                continue;
            }

            const anterior = episodio[
                episodio.length - 1
            ];

            if (actual.mes === anterior.mes + 1) {

                episodio.push(actual);

            } else {

                registrarEpisodio();

                episodio = [actual];
            }
        }

        // Registrar el último episodio del año.
        registrarEpisodio();
    }

    return resultados;
};



// ==================================================
// AM-03: DETECCIONES AZULES EN DOS ASIGNATURAS
// TRONCALES DISTINTAS DENTRO DE 30 DÍAS
// ==================================================

const evaluarAM03 = async (deteccionesAzules) => {

    if (!Array.isArray(deteccionesAzules)) {
        throw new TypeError(
            'AM-03 requiere un arreglo de detecciones Azules'
        );
    }

    const reglasAcademicas = new Set([
        'AZ-01',
        'AZ-02',
        'AZ-03',
        'AZ-04',
        'AZ-09'
    ]);

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const evaluaciones = new Map();
    const calificaciones = new Map();

    // ==================================================
    // 1. CONSTRUIR ÍNDICES DE EVIDENCIAS
    // ==================================================

    for (const registro of historial) {

        if (
            registro.estudiante_id == null ||
            registro.evaluacion_id == null ||
            registro.asignatura_id == null
        ) {
            continue;
        }

        const estudianteId = String(registro.estudiante_id);

        const referencia = {
            asignatura_id: String(registro.asignatura_id),
            asignatura: registro.asignatura
        };

        evaluaciones.set(
            JSON.stringify([
                estudianteId,
                String(registro.evaluacion_id)
            ]),
            referencia
        );

        if (registro.calificacion_id != null) {
            calificaciones.set(
                JSON.stringify([
                    estudianteId,
                    String(registro.calificacion_id)
                ]),
                referencia
            );
        }
    }

    // ==================================================
    // 2. IDENTIFICAR DETECCIONES ACADÉMICAS
    // ==================================================

    const estudiantes = new Map();
    const anioActual = new Date().getFullYear();

    for (const deteccion of deteccionesAzules) {

        if (
            !deteccion ||
            !reglasAcademicas.has(deteccion.regla) ||
            deteccion.estudiante_id == null ||
            deteccion.fecha == null
        ) {
            continue;
        }

        const fecha = new Date(deteccion.fecha);

        if (
            !Number.isFinite(fecha.getTime()) ||
            fecha.getUTCFullYear() !== anioActual
        ) {
            continue;
        }

        const estudianteId = String(deteccion.estudiante_id);

        const evaluacionesId = [
            ...(deteccion.evaluacion_id != null
                ? [deteccion.evaluacion_id]
                : []),
            ...(deteccion.evaluaciones_id || [])
        ].map(String);

        const calificacionesId = [
            ...(deteccion.calificacion_id != null
                ? [deteccion.calificacion_id]
                : []),
            ...(deteccion.calificaciones_id || [])
        ].map(String);

        const referencias = [];

        for (const id of evaluacionesId) {
            referencias.push(
                evaluaciones.get(
                    JSON.stringify([estudianteId, id])
                )
            );
        }

        for (const id of calificacionesId) {
            referencias.push(
                calificaciones.get(
                    JSON.stringify([estudianteId, id])
                )
            );
        }

        if (
            referencias.length === 0 ||
            referencias.some(referencia => !referencia)
        ) {
            continue;
        }

        const asignaturasId = new Set(
            referencias.map(
                referencia => referencia.asignatura_id
            )
        );

        if (asignaturasId.size !== 1) {
            continue;
        }

        const referencia = referencias[0];

        if (!estudiantes.has(estudianteId)) {
            estudiantes.set(estudianteId, []);
        }

        estudiantes.get(estudianteId).push({
            fecha,
            asignatura_id: referencia.asignatura_id,
            asignatura: referencia.asignatura,
            regla: deteccion.regla,
            evaluaciones_id: evaluacionesId,
            calificaciones_id: calificacionesId
        });
    }

    // ==================================================
    // 3. AGRUPAR DETECCIONES EN EPISODIOS
    // ==================================================

    const resultados = [];
    const MILISEGUNDOS_DIA = 24 * 60 * 60 * 1000;

    for (const [estudianteId, registros] of estudiantes) {

        registros.sort((a, b) => a.fecha - b.fecha);

        const episodios = [];
        let episodioActual = [];

        for (const registro of registros) {

            if (episodioActual.length === 0) {
                episodioActual.push(registro);
                continue;
            }

            const primeraFecha = episodioActual[0].fecha;

            const diferenciaDias =
                (registro.fecha - primeraFecha) /
                MILISEGUNDOS_DIA;

            if (diferenciaDias <= 30) {
                episodioActual.push(registro);
            } else {
                episodios.push(episodioActual);
                episodioActual = [registro];
            }
        }

        if (episodioActual.length > 0) {
            episodios.push(episodioActual);
        }

        // ==================================================
        // 4. EVALUAR CADA EPISODIO
        // ==================================================

        for (const episodio of episodios) {

            const asignaturas = new Map();
            const reglasOrigen = new Set();
            const evaluacionesId = new Set();
            const calificacionesId = new Set();

            for (const registro of episodio) {

                asignaturas.set(
                    registro.asignatura_id,
                    registro.asignatura
                );

                reglasOrigen.add(registro.regla);

                for (const id of registro.evaluaciones_id) {
                    evaluacionesId.add(id);
                }

                for (const id of registro.calificaciones_id) {
                    calificacionesId.add(id);
                }
            }

            // Se requieren al menos dos asignaturas.
            if (asignaturas.size < 2) {
                continue;
            }

            const asignaturasOrdenadas = [
                ...asignaturas.entries()
            ].sort((a, b) => a[0].localeCompare(b[0]));

            const ultimaFecha =
                episodio[episodio.length - 1].fecha;

            // ==================================================
            // 5. GENERAR UNA DETECCIÓN POR EPISODIO
            // ==================================================

            resultados.push({
                estudiante_id: estudianteId,
                regla: 'AM-03',
                nivel: 'Amarillo',

                motivo:
                    'Detecciones académicas Azules en ' +
                    asignaturasOrdenadas
                        .map(([, nombre]) => nombre)
                        .join(', ') +
                    ', dentro de un período de 30 días',

                asignaturas_id:
                    asignaturasOrdenadas.map(([id]) => id),

                reglas_origen: [...reglasOrigen],

                evaluaciones_id: [...evaluacionesId],

                calificaciones_id: [...calificacionesId],

                fecha: ultimaFecha.toISOString().slice(0, 10)
            });
        }
    }

    return resultados;
};

const evaluarAM05 = async (deteccionesAZ08) => {

    if (!Array.isArray(deteccionesAZ08)) {
        throw new TypeError(
            'AM-05 requiere un arreglo de detecciones AZ-08'
        );
    }

    const anioEscolar = new Date().getFullYear();

    const observaciones =
        await alertaRepository.obtenerObservacionesDocentes(anioEscolar);

    const observacionesPorEstudiante = new Map();

    // ==================================================
    // INDEXAR OBSERVACIONES POR ESTUDIANTE E IDENTIFICADOR
    // ==================================================

    for (const observacion of observaciones) {

        const estudianteId = String(observacion.estudiante_id);
        const observacionId = String(observacion.observacion_id);

        if (!observacionesPorEstudiante.has(estudianteId)) {
            observacionesPorEstudiante.set(estudianteId, new Map());
        }

        observacionesPorEstudiante
            .get(estudianteId)
            .set(observacionId, observacion);
    }

    const resultados = [];
    const MILISEGUNDOS_DIA = 24 * 60 * 60 * 1000;

    // ==================================================
    // EVALUAR DETECCIONES AZ-08
    // ==================================================

    for (const deteccion of deteccionesAZ08) {

        if (
            deteccion.regla !== 'AZ-08' ||
            deteccion.estudiante_id == null ||
            !Array.isArray(deteccion.grupos_recurrentes)
        ) {
            continue;
        }

        const estudianteId = String(deteccion.estudiante_id);

        const registros =
            observacionesPorEstudiante.get(estudianteId);

        if (!registros) {
            continue;
        }

        const evidenciasUtilizadas = new Set();

        // ==================================================
        // EVALUAR CADA GRUPO SEMÁNTICO POR SEPARADO
        // ==================================================

        for (const grupo of deteccion.grupos_recurrentes) {

            if (
                !grupo ||
                !Array.isArray(grupo.observaciones_id)
            ) {
                continue;
            }

            const evidencias = [
                ...new Set(grupo.observaciones_id.map(String))
            ]
                .map(id => registros.get(id))
                .filter(Boolean)
                .map(observacion => {

                    const fecha = new Date(observacion.fecha);

                    return {
                        observacion_id: String(
                            observacion.observacion_id
                        ),
                        fecha,
                        texto: observacion.texto
                    };
                })
                .filter(observacion =>
                    Number.isFinite(observacion.fecha.getTime()) &&
                    observacion.fecha.getUTCFullYear() === anioEscolar
                )
                .sort((a, b) => a.fecha - b.fecha);

            if (evidencias.length < 2) {
                continue;
            }

            // ==================================================
            // IDENTIFICAR EPISODIOS INDEPENDIENTES
            // ==================================================

            let ultimaFechaEpisodio = null;

            for (let i = 0; i < evidencias.length; i++) {

                const primera = evidencias[i];

                if (
                    evidenciasUtilizadas.has(primera.observacion_id)
                ) {
                    continue;
                }

                for (let j = i + 1; j < evidencias.length; j++) {

                    const segunda = evidencias[j];

                    const diferenciaDias =
                        (segunda.fecha - primera.fecha) /
                        MILISEGUNDOS_DIA;

                    if (diferenciaDias > 30) {
                        break;
                    }

                    if (
                        primera.fecha.toISOString().slice(0, 10) ===
                        segunda.fecha.toISOString().slice(0, 10)
                    ) {
                        continue;
                    }

                    if (
                        evidenciasUtilizadas.has(segunda.observacion_id)
                    ) {
                        continue;
                    }

                    if (ultimaFechaEpisodio !== null) {

                        const diasDesdeUltimo =
                            (segunda.fecha - ultimaFechaEpisodio) /
                            MILISEGUNDOS_DIA;

                        if (diasDesdeUltimo <= 30) {
                            continue;
                        }
                    }

                    resultados.push({
                        estudiante_id: estudianteId,
                        regla: 'AM-05',
                        nivel: 'Amarillo',
                        motivo:
                            'Se identificaron observaciones docentes ' +
                            'relacionadas en fechas diferentes dentro ' +
                            'de un período de 30 días.',
                        observaciones_id: [
                            primera.observacion_id,
                            segunda.observacion_id
                        ],
                        fecha: segunda.fecha
                            .toISOString()
                            .slice(0, 10)
                    });

                    evidenciasUtilizadas.add(
                        primera.observacion_id
                    );

                    evidenciasUtilizadas.add(
                        segunda.observacion_id
                    );

                    ultimaFechaEpisodio = segunda.fecha;

                    break;
                }
            }
        }
    }

    return resultados;
};



 // ==================================================
 // AM-06: COMBINACIÓN DE INDICADORES DE RIESGO
 // ALERTA AZUL ACADÉMICA + ASISTENCIA BAJA O AZ-08
 // ==================================================

const evaluarAM06 = async (deteccionesAzules) => {

    if (!Array.isArray(deteccionesAzules)) {
        throw new TypeError(
            'AM-06 requiere un arreglo de detecciones Azules'
        );
    }

    const anioActual = new Date().getFullYear();

    const reglasAcademicas = new Set([
        'AZ-01',
        'AZ-02',
        'AZ-03',
        'AZ-04',
        'AZ-05',
        'AZ-06',
        'AZ-09'
    ]);

    const estudiantes = new Map();
    const resultados = [];

    // ==================================================
    // 1. AGRUPAR DETECCIONES POR ESTUDIANTE
    // ==================================================

    for (const deteccion of deteccionesAzules) {

        if (
            !deteccion ||
            deteccion.estudiante_id == null
        ) {
            continue;
        }

        const estudianteId = String(deteccion.estudiante_id);

        if (!estudiantes.has(estudianteId)) {
            estudiantes.set(estudianteId, {
                academicas: [],
                asistencias: [],
                observaciones: []
            });
        }

        const grupo = estudiantes.get(estudianteId);

        // ==================================================
        // 2. IDENTIFICAR DETECCIONES ACADÉMICAS
        // ==================================================

        if (reglasAcademicas.has(deteccion.regla)) {

            const fecha = new Date(deteccion.fecha);

            if (
                Number.isFinite(fecha.getTime()) &&
                fecha.getUTCFullYear() === anioActual
            ) {
                grupo.academicas.push(deteccion);
            }

            continue;
        }

        // ==================================================
        // 3. IDENTIFICAR ASISTENCIA INFERIOR AL 85 %
        // ==================================================

        if (deteccion.regla === 'AZ-07') {

            const anio = Number(deteccion.anio);
            const mes = Number(deteccion.mes);
            const porcentaje =
                Number(deteccion.porcentaje_asistencia);

            if (
                anio === anioActual &&
                Number.isInteger(mes) &&
                mes >= 1 &&
                mes <= 12 &&
                Number.isFinite(porcentaje) &&
                porcentaje < 85 &&
                deteccion.asistencia_id != null
            ) {
                grupo.asistencias.push(deteccion);
            }

            continue;
        }

        // ==================================================
        // 4. IDENTIFICAR OBSERVACIONES RECURRENTES
        // ==================================================

        if (deteccion.regla === 'AZ-08') {

            const fecha = new Date(deteccion.fecha);

            if (
                Number.isFinite(fecha.getTime()) &&
                fecha.getUTCFullYear() === anioActual &&
                Array.isArray(deteccion.observaciones_id) &&
                deteccion.observaciones_id.length >= 2 &&
                Array.isArray(deteccion.grupos_recurrentes) &&
                deteccion.grupos_recurrentes.length > 0
            ) {
                grupo.observaciones.push(deteccion);
            }
        }
    }

    // ==================================================
    // 5. EVALUAR COMBINACIÓN DE INDICADORES
    // ==================================================

    for (const [estudianteId, grupo] of estudiantes) {

        if (grupo.academicas.length === 0) {
            continue;
        }

        if (
            grupo.asistencias.length === 0 &&
            grupo.observaciones.length === 0
        ) {
            continue;
        }

        // ==================================================
        // 6. CONSOLIDAR EVIDENCIAS
        // ==================================================

        const reglasOrigen = [
            ...new Set([
                ...grupo.academicas.map(d => d.regla),
                ...grupo.asistencias.map(d => d.regla),
                ...grupo.observaciones.map(d => d.regla)
            ])
        ];

        const calificacionesId = [
            ...new Set(
                grupo.academicas.flatMap(d => [
                    ...(d.calificacion_id != null
                        ? [d.calificacion_id]
                        : []),
                    ...(Array.isArray(d.calificaciones_id)
                        ? d.calificaciones_id
                        : [])
                ]).map(String)
            )
        ];

        const evaluacionesId = [
            ...new Set(
                grupo.academicas.flatMap(d => [
                    ...(d.evaluacion_id != null
                        ? [d.evaluacion_id]
                        : []),
                    ...(Array.isArray(d.evaluaciones_id)
                        ? d.evaluaciones_id
                        : [])
                ]).map(String)
            )
        ];

        const asistenciasId = [
            ...new Set(
                grupo.asistencias
                    .map(d => String(d.asistencia_id))
            )
        ];

        const observacionesId = [
            ...new Set(
                grupo.observaciones.flatMap(d =>
                    d.observaciones_id.map(String)
                )
            )
        ];

        // ==================================================
        // 7. DETERMINAR FECHA DE DETECCIÓN
        // ==================================================

        const fechas = [
            ...grupo.academicas.map(d => new Date(d.fecha)),
            ...grupo.observaciones.map(d => new Date(d.fecha)),
            ...grupo.asistencias.map(d =>
                new Date(Date.UTC(
                    Number(d.anio),
                    Number(d.mes),
                    0
                ))
            )
        ];

        const ultimaFecha = new Date(
            Math.max(...fechas.map(fecha => fecha.getTime()))
        );

        // ==================================================
        // 8. GENERAR DETECCIÓN AM-06
        // ==================================================

        const factores = [];

        if (grupo.asistencias.length > 0) {
            factores.push('asistencia mensual inferior al 85%');
        }

        if (grupo.observaciones.length > 0) {
            factores.push('observaciones docentes recurrentes');
        }

        resultados.push({
            estudiante_id: estudianteId,
            regla: 'AM-06',
            nivel: 'Amarillo',

            motivo:
                'Se identificó una combinación de riesgo ' +
                'académico con ' +
                factores.join(' y ') +
                ' durante el año escolar actual.',

            reglas_origen: reglasOrigen,
            calificaciones_id: calificacionesId,
            evaluaciones_id: evaluacionesId,
            asistencias_id: asistenciasId,
            observaciones_id: observacionesId,

            anio: anioActual,
            fecha: ultimaFecha.toISOString().slice(0, 10)
        });
    }

    return resultados;
};


const evaluarNA01 = async () => {

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE, ASIGNATURA Y SEMESTRE
    // ==================================================

    for (const registro of historial) {

        const nota = Number(registro.nota);

        if (!Number.isFinite(nota) || nota >= 3.5) {
            continue;
        }

        if (
            !registro.estudiante_id ||
            registro.asignatura_id == null ||
            registro.evaluacion_id == null ||
            registro.calificacion_id == null ||
            !registro.fecha
        ) {
            continue;
        }

        const fecha = new Date(registro.fecha);

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            registro.estudiante_id,
            registro.asignatura_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: registro.estudiante_id,
                asignatura_id: registro.asignatura_id,
                asignatura: registro.asignatura,
                anio: periodo.anio,
                semestre: periodo.semestre,
                evaluaciones: new Map()
            });
        }

        const grupo = grupos.get(clave);
        const evaluacionId = String(registro.evaluacion_id);

        if (!grupo.evaluaciones.has(evaluacionId)) {
            grupo.evaluaciones.set(evaluacionId, {
                evaluacion_id: registro.evaluacion_id,
                fecha: registro.fecha,
                calificaciones_id: new Set()
            });
        }

        grupo.evaluaciones
            .get(evaluacionId)
            .calificaciones_id
            .add(registro.calificacion_id);
    }

    // ==================================================
    // 2. IDENTIFICAR CUATRO EVALUACIONES DISTINTAS
    // ==================================================

    for (const grupo of grupos.values()) {

        const evaluaciones = [...grupo.evaluaciones.values()]
            .sort((a, b) =>
                new Date(a.fecha) - new Date(b.fecha)
            );

        if (evaluaciones.length < 4) {
            continue;
        }

        // Una detección por asignatura y semestre.
        // Conservar todas las evaluaciones que cumplen.
        const ultima = evaluaciones[evaluaciones.length - 1];

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            asignatura_id: grupo.asignatura_id,
            asignatura: grupo.asignatura,
            regla: 'NA-01',
            nivel: 'Naranja',

            motivo:
                `${evaluaciones.length} evaluaciones con notas ` +
                `inferiores a 3.5 en ${grupo.asignatura}, ` +
                `semestre ${grupo.semestre} de ${grupo.anio}`,

            calificaciones_id: [
                ...new Set(
                    evaluaciones.flatMap(evaluacion =>
                        [...evaluacion.calificaciones_id]
                    )
                )
            ],

            evaluaciones_id: evaluaciones.map(
                evaluacion => evaluacion.evaluacion_id
            ),

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: ultima.fecha
        });
    }

    return resultados;
};


const evaluarNA02 = async () => {

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE, SEMESTRE Y ASIGNATURA
    // ==================================================

    for (const registro of historial) {

        const nota = Number(registro.nota);

        if (!Number.isFinite(nota) || nota >= 3.5) {
            continue;
        }

        if (
            !registro.estudiante_id ||
            registro.asignatura_id == null ||
            registro.evaluacion_id == null ||
            registro.calificacion_id == null ||
            !registro.fecha
        ) {
            continue;
        }

        const fecha = new Date(registro.fecha);

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            registro.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: registro.estudiante_id,
                anio: periodo.anio,
                semestre: periodo.semestre,
                asignaturas: new Map()
            });
        }

        const grupo = grupos.get(clave);
        const asignaturaId = String(registro.asignatura_id);

        if (!grupo.asignaturas.has(asignaturaId)) {
            grupo.asignaturas.set(asignaturaId, {
                asignatura_id: registro.asignatura_id,
                asignatura: registro.asignatura,
                evaluaciones: new Map()
            });
        }

        const asignatura = grupo.asignaturas.get(asignaturaId);
        const evaluacionId = String(registro.evaluacion_id);

        if (!asignatura.evaluaciones.has(evaluacionId)) {
            asignatura.evaluaciones.set(evaluacionId, {
                evaluacion_id: registro.evaluacion_id,
                fecha: registro.fecha,
                calificaciones_id: new Set()
            });
        }

        asignatura.evaluaciones
            .get(evaluacionId)
            .calificaciones_id
            .add(registro.calificacion_id);
    }

    // ==================================================
    // 2. IDENTIFICAR ASIGNATURAS CON TRES EVALUACIONES
    // ==================================================

    for (const grupo of grupos.values()) {

        const asignaturasCumplen = [
            ...grupo.asignaturas.values()
        ].filter(asignatura =>
            asignatura.evaluaciones.size >= 3
        );

        if (asignaturasCumplen.length < 2) {
            continue;
        }

        // ==================================================
        // 3. CONSOLIDAR EVIDENCIAS
        // ==================================================

        const evaluaciones = asignaturasCumplen.flatMap(
            asignatura => [...asignatura.evaluaciones.values()]
        );

        evaluaciones.sort((a, b) =>
            new Date(a.fecha) - new Date(b.fecha)
        );

        const ultima = evaluaciones[evaluaciones.length - 1];

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            regla: 'NA-02',
            nivel: 'Naranja',

            motivo:
                `Tres o más evaluaciones con notas inferiores ` +
                `a 3.5 en cada una de las siguientes asignaturas: ` +
                asignaturasCumplen
                    .map(asignatura => asignatura.asignatura)
                    .join(', ') +
                `, semestre ${grupo.semestre} de ${grupo.anio}`,

            asignaturas_id: asignaturasCumplen.map(
                asignatura => asignatura.asignatura_id
            ),

            evaluaciones_id: evaluaciones.map(
                evaluacion => evaluacion.evaluacion_id
            ),

            calificaciones_id: [
                ...new Set(
                    evaluaciones.flatMap(evaluacion =>
                        [...evaluacion.calificaciones_id]
                    )
                )
            ],

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: ultima.fecha
        });
    }

    return resultados;
};

const evaluarNA03 = async () => {

    const asistencias =
        await alertaRepository.obtenerAsistenciasBajas();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR REGISTROS MENSUALES
    // ==================================================

    for (const registro of asistencias) {

        const anio = Number(registro.anio);
        const mes = Number(registro.mes);
        const porcentaje = Number(
            registro.porcentaje_asistencia
        );

        if (
            registro.estudiante_id == null ||
            registro.asistencia_id == null ||
            anio !== anioActual ||
            !Number.isInteger(mes) ||
            mes < 1 ||
            mes > 12 ||
            !Number.isFinite(porcentaje)
        ) {
            continue;
        }

        const diasClase = Number(registro.dias_clase);
        const diasPresentes = Number(registro.dias_presentes);

        const porcentajeReal =
            registro.dias_clase != null &&
            registro.dias_presentes != null &&
            Number.isFinite(diasClase) &&
            Number.isFinite(diasPresentes) &&
            diasClase > 0
                ? (diasPresentes / diasClase) * 100
                : porcentaje;

        const estudianteId = String(
            registro.estudiante_id
        );

        if (!grupos.has(estudianteId)) {
            grupos.set(estudianteId, new Map());
        }

        const meses = grupos.get(estudianteId);

        if (meses.has(mes)) {
            throw new Error(
                `NA-03: registros duplicados para ` +
                `estudiante ${estudianteId}, mes ${mes}/${anio}`
            );
        }

        meses.set(mes, {
            asistencia_id: registro.asistencia_id,
            mes,
            anio,
            porcentaje: porcentajeReal
        });
    }

    // ==================================================
    // 2. IDENTIFICAR EPISODIOS INDEPENDIENTES
    // ==================================================

    for (const [estudianteId, meses] of grupos) {

        const ordenados = [...meses.values()]
            .sort((a, b) => a.mes - b.mes);

        let episodio = [];

        const registrarEpisodio = () => {

            if (episodio.length < 3) {
                return;
            }

            const primero = episodio[0];
            const ultimo = episodio[episodio.length - 1];

            resultados.push({
                estudiante_id: estudianteId,
                regla: 'NA-03',
                nivel: 'Naranja',

                motivo:
                    `Asistencia inferior al 85% durante ` +
                    `${episodio.length} meses consecutivos, ` +
                    `desde ${primero.mes}/${anioActual} ` +
                    `hasta ${ultimo.mes}/${anioActual}.`,

                asistencias_id: episodio.map(
                    registro => registro.asistencia_id
                ),

                anio: anioActual,

                meses: episodio.map(
                    registro => registro.mes
                ),

                fecha: new Date(
                    Date.UTC(anioActual, ultimo.mes, 0)
                ).toISOString().slice(0, 10)
            });
        };

        // ==================================================
        // 3. RECORRER LOS MESES EN ORDEN
        // ==================================================

        for (const actual of ordenados) {

            if (actual.porcentaje >= 85) {

                registrarEpisodio();
                episodio = [];

                continue;
            }

            if (episodio.length === 0) {

                episodio = [actual];

                continue;
            }

            const anterior = episodio[
                episodio.length - 1
            ];

            if (actual.mes === anterior.mes + 1) {

                episodio.push(actual);

            } else {

                registrarEpisodio();
                episodio = [actual];
            }
        }

        // Registrar el último episodio del año.
        registrarEpisodio();
    }

    return resultados;
};

const evaluarNA04 = async (deteccionesAmarillas = []) => {

    const resultados = [];
    const grupos = new Map();
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. IDENTIFICAR ALERTAS AMARILLAS RELEVANTES
    // ==================================================

    const reglasAcademicas = new Set([
        'AM-01',
        'AM-02',
        'AM-03'
    ]);

    for (const alerta of deteccionesAmarillas) {

        const esAcademica = reglasAcademicas.has(alerta.regla);
        const esAsistencia = alerta.regla === 'AM-04';

        if (!esAcademica && !esAsistencia) {
            continue;
        }

        if (!alerta.estudiante_id || !alerta.fecha) {
            continue;
        }

        const fecha = new Date(alerta.fecha);

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const periodo = obtenerSemestre(alerta.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            alerta.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: alerta.estudiante_id,
                anio: periodo.anio,
                semestre: periodo.semestre,
                academicas: [],
                asistencias: []
            });
        }

        const grupo = grupos.get(clave);

        if (esAcademica) {
            grupo.academicas.push(alerta);
        }

        if (esAsistencia) {
            grupo.asistencias.push(alerta);
        }
    }

    // ==================================================
    // 2. IDENTIFICAR COINCIDENCIAS
    // ==================================================

    for (const grupo of grupos.values()) {

        if (
            grupo.academicas.length === 0 ||
            grupo.asistencias.length === 0
        ) {
            continue;
        }

        const alertasOrigen = [
            ...grupo.academicas,
            ...grupo.asistencias
        ];

        const fechas = alertasOrigen
            .map(alerta => new Date(alerta.fecha))
            .sort((a, b) => a - b);

        const ultimaFecha = fechas[fechas.length - 1]
            .toISOString()
            .slice(0, 10);

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            regla: 'NA-04',
            nivel: 'Naranja',

            motivo:
                `Coincidencia de dificultades académicas ` +
                `y asistencia persistente durante el ` +
                `semestre ${grupo.semestre} de ${grupo.anio}`,

            reglas_origen: [
                ...new Set(
                    alertasOrigen.map(alerta => alerta.regla)
                )
            ],

            evaluaciones_id: [
                ...new Set(
                    alertasOrigen.flatMap(
                        alerta => alerta.evaluaciones_id || []
                    )
                )
            ],

            calificaciones_id: [
                ...new Set(
                    alertasOrigen.flatMap(
                        alerta => alerta.calificaciones_id || []
                    )
                )
            ],

            asistencias_id: [
                ...new Set(
                    alertasOrigen.flatMap(
                        alerta => alerta.asistencias_id || []
                    )
                )
            ],

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: ultimaFecha
        });
    }

    return resultados;
};

const evaluarNA05 = async (
    deteccionesAZ08 = [],
    deteccionesAmarillas = []
) => {

    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. IDENTIFICAR ALERTAS AMARILLAS ACADÉMICAS
    // ==================================================

    const reglasAcademicas = new Set([
        'AM-01',
        'AM-02',
        'AM-03'
    ]);

    const academicasPorEstudiante = new Map();

    for (const alerta of deteccionesAmarillas) {

        if (!reglasAcademicas.has(alerta.regla)) {
            continue;
        }

        if (!academicasPorEstudiante.has(alerta.estudiante_id)) {
            academicasPorEstudiante.set(alerta.estudiante_id, []);
        }

        academicasPorEstudiante
            .get(alerta.estudiante_id)
            .push(alerta);
    }

    // ==================================================
    // 2. OBTENER OBSERVACIONES ORIGINALES
    // ==================================================

    const observaciones =
        await alertaRepository.obtenerObservacionesDocentes(anioActual);

    const observacionesPorId = new Map();

    for (const observacion of observaciones) {

        observacionesPorId.set(
            String(observacion.observacion_id),
            observacion
        );
    }

    // ==================================================
    // 3. COMPROBAR EVIDENCIAS DE AZ-08
    // ==================================================

    for (const alertaAZ08 of deteccionesAZ08) {

        const estudianteId = alertaAZ08.estudiante_id;

        const academicas =
            academicasPorEstudiante.get(estudianteId) || [];

        if (academicas.length === 0) {
            continue;
        }

        const evidencias = [
            ...new Set(alertaAZ08.observaciones_id || [])
        ]
            .map(id => observacionesPorId.get(String(id)))
            .filter(observacion =>
                observacion &&
                String(observacion.estudiante_id) === String(estudianteId)
            );

        const fechasDistintas = new Set(
            evidencias
                .map(observacion =>
                    new Date(observacion.fecha)
                        .toISOString()
                        .slice(0, 10)
                )
        );

        if (fechasDistintas.size < 3) {
            continue;
        }

        // ==================================================
        // 4. RELACIONAR CON ALERTAS ACADÉMICAS
        // ==================================================

        const fechaObservaciones = new Date(alertaAZ08.fecha);
        const periodoObservaciones =
            obtenerSemestre(alertaAZ08.fecha);

        const academicasCoincidentes = academicas.filter(alerta => {

            if (!alerta.fecha) {
                return false;
            }

            const periodoAcademico =
                obtenerSemestre(alerta.fecha);

            return (
                periodoAcademico.anio === periodoObservaciones.anio &&
                periodoAcademico.semestre === periodoObservaciones.semestre
            );
        });

        if (academicasCoincidentes.length === 0) {
            continue;
        }

        const ultimaFechaAcademica = academicasCoincidentes
            .map(alerta => new Date(alerta.fecha))
            .sort((a, b) => b - a)[0];

        const fechaFinal = new Date(
            Math.max(
                fechaObservaciones.getTime(),
                ultimaFechaAcademica.getTime()
            )
        );

        resultados.push({
            estudiante_id: estudianteId,
            regla: 'NA-05',
            nivel: 'Naranja',

            motivo:
                `Tres o más observaciones docentes recurrentes ` +
                `en fechas distintas, asociadas a dificultades ` +
                `académicas detectadas durante el mismo semestre.`,

            reglas_origen: [
                'AZ-08',
                ...new Set(
                    academicasCoincidentes.map(
                        alerta => alerta.regla
                    )
                )
            ],

            observaciones_id: evidencias.map(
                observacion => observacion.observacion_id
            ),

            evaluaciones_id: [
                ...new Set(
                    academicasCoincidentes.flatMap(
                        alerta => alerta.evaluaciones_id || []
                    )
                )
            ],

            calificaciones_id: [
                ...new Set(
                    academicasCoincidentes.flatMap(
                        alerta => alerta.calificaciones_id || []
                    )
                )
            ],

            anio: periodoObservaciones.anio,
            semestre: periodoObservaciones.semestre,

            fecha: fechaFinal.toISOString().slice(0, 10)
        });
    }

    return resultados;
};


const evaluarRO01 = async () => {

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE, SEMESTRE Y ASIGNATURA
    // ==================================================

    for (const registro of historial) {

        const nota = Number(registro.nota);

        if (!Number.isFinite(nota) || nota >= 3.5) {
            continue;
        }

        if (
            !registro.estudiante_id ||
            registro.asignatura_id == null ||
            registro.evaluacion_id == null ||
            registro.calificacion_id == null ||
            !registro.fecha
        ) {
            continue;
        }

        const fecha = new Date(registro.fecha);

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            registro.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: registro.estudiante_id,
                anio: periodo.anio,
                semestre: periodo.semestre,
                asignaturas: new Map()
            });
        }

        const grupo = grupos.get(clave);
        const asignaturaId = String(registro.asignatura_id);

        if (!grupo.asignaturas.has(asignaturaId)) {
            grupo.asignaturas.set(asignaturaId, {
                asignatura_id: registro.asignatura_id,
                asignatura: registro.asignatura,
                evaluaciones: new Map()
            });
        }

        const asignatura = grupo.asignaturas.get(asignaturaId);
        const evaluacionId = String(registro.evaluacion_id);

        if (!asignatura.evaluaciones.has(evaluacionId)) {
            asignatura.evaluaciones.set(evaluacionId, {
                evaluacion_id: registro.evaluacion_id,
                fecha: registro.fecha,
                calificaciones_id: new Set()
            });
        }

        asignatura.evaluaciones
            .get(evaluacionId)
            .calificaciones_id
            .add(registro.calificacion_id);
    }

    // ==================================================
    // 2. IDENTIFICAR TRES ASIGNATURAS CON TRES EVALUACIONES
    // ==================================================

    for (const grupo of grupos.values()) {

        const asignaturasCumplen = [
            ...grupo.asignaturas.values()
        ].filter(asignatura =>
            asignatura.evaluaciones.size >= 3
        );

        if (asignaturasCumplen.length < 3) {
            continue;
        }

        // ==================================================
        // 3. CONSOLIDAR EVIDENCIAS
        // ==================================================

        const evaluaciones = asignaturasCumplen.flatMap(
            asignatura => [...asignatura.evaluaciones.values()]
        );

        evaluaciones.sort((a, b) =>
            new Date(a.fecha) - new Date(b.fecha)
        );

        const ultima = evaluaciones[evaluaciones.length - 1];

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            regla: 'RO-01',
            nivel: 'Rojo',

            motivo:
                `Tres o más asignaturas con al menos tres ` +
                `evaluaciones con notas inferiores a 3.5: ` +
                asignaturasCumplen
                    .map(asignatura => asignatura.asignatura)
                    .join(', ') +
                `, semestre ${grupo.semestre} de ${grupo.anio}`,

            asignaturas_id: asignaturasCumplen.map(
                asignatura => asignatura.asignatura_id
            ),

            evaluaciones_id: evaluaciones.map(
                evaluacion => evaluacion.evaluacion_id
            ),

            calificaciones_id: [
                ...new Set(
                    evaluaciones.flatMap(evaluacion =>
                        [...evaluacion.calificaciones_id]
                    )
                )
            ],

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: ultima.fecha
        });
    }

    return resultados;
};


const evaluarRO02 = async () => {

    const historial =
        await alertaRepository.obtenerHistorialAcademico();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR POR ESTUDIANTE, SEMESTRE Y ASIGNATURA
    // ==================================================

    for (const registro of historial) {

        const nota = Number(registro.nota);

        if (!Number.isFinite(nota) || nota >= 3.5) {
            continue;
        }

        if (
            !registro.estudiante_id ||
            registro.asignatura_id == null ||
            registro.evaluacion_id == null ||
            registro.calificacion_id == null ||
            !registro.fecha
        ) {
            continue;
        }

        const fecha = new Date(registro.fecha);

        if (Number.isNaN(fecha.getTime())) {
            continue;
        }

        const periodo = obtenerSemestre(registro.fecha);

        if (periodo.anio !== anioActual) {
            continue;
        }

        const clave = [
            registro.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: registro.estudiante_id,
                anio: periodo.anio,
                semestre: periodo.semestre,
                asignaturas: new Map()
            });
        }

        const grupo = grupos.get(clave);
        const asignaturaId = String(registro.asignatura_id);

        if (!grupo.asignaturas.has(asignaturaId)) {
            grupo.asignaturas.set(asignaturaId, {
                asignatura_id: registro.asignatura_id,
                asignatura: registro.asignatura,
                evaluaciones: new Map()
            });
        }

        const asignatura = grupo.asignaturas.get(asignaturaId);
        const evaluacionId = String(registro.evaluacion_id);

        if (!asignatura.evaluaciones.has(evaluacionId)) {
            asignatura.evaluaciones.set(evaluacionId, {
                evaluacion_id: registro.evaluacion_id,
                fecha: registro.fecha,
                calificaciones_id: new Set()
            });
        }

        asignatura.evaluaciones
            .get(evaluacionId)
            .calificaciones_id
            .add(registro.calificacion_id);
    }

    // ==================================================
    // 2. IDENTIFICAR DOS ASIGNATURAS CON CUATRO EVALUACIONES
    // ==================================================

    for (const grupo of grupos.values()) {

        const asignaturasCumplen = [
            ...grupo.asignaturas.values()
        ].filter(asignatura =>
            asignatura.evaluaciones.size >= 4
        );

        if (asignaturasCumplen.length < 2) {
            continue;
        }

        // ==================================================
        // 3. CONSOLIDAR EVIDENCIAS
        // ==================================================

        const evaluaciones = asignaturasCumplen.flatMap(
            asignatura => [...asignatura.evaluaciones.values()]
        );

        evaluaciones.sort((a, b) =>
            new Date(a.fecha) - new Date(b.fecha)
        );

        const ultima = evaluaciones[evaluaciones.length - 1];

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            regla: 'RO-02',
            nivel: 'Rojo',

            motivo:
                `Dos o más asignaturas con al menos cuatro ` +
                `evaluaciones con notas inferiores a 3.5: ` +
                asignaturasCumplen
                    .map(asignatura => asignatura.asignatura)
                    .join(', ') +
                `, semestre ${grupo.semestre} de ${grupo.anio}`,

            asignaturas_id: asignaturasCumplen.map(
                asignatura => asignatura.asignatura_id
            ),

            evaluaciones_id: evaluaciones.map(
                evaluacion => evaluacion.evaluacion_id
            ),

            calificaciones_id: [
                ...new Set(
                    evaluaciones.flatMap(evaluacion =>
                        [...evaluacion.calificaciones_id]
                    )
                )
            ],

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: ultima.fecha
        });
    }

    return resultados;
};


const evaluarRO03 = async () => {

    const asistencias =
        await alertaRepository.obtenerAsistenciasBajas();

    const grupos = new Map();
    const resultados = [];
    const anioActual = new Date().getFullYear();

    // ==================================================
    // 1. AGRUPAR REGISTROS DE ASISTENCIA
    // ==================================================

    for (const registro of asistencias) {

        const anio = Number(registro.anio);
        const mes = Number(registro.mes);

        const diasClase = Number(registro.dias_clase);
        const diasPresentes = Number(registro.dias_presentes);

        if (
            registro.estudiante_id == null ||
            registro.asistencia_id == null ||
            anio !== anioActual ||
            !Number.isInteger(mes) ||
            mes < 1 ||
            mes > 12 ||
            !Number.isFinite(diasClase) ||
            !Number.isFinite(diasPresentes) ||
            diasClase <= 0
        ) {
            continue;
        }

        const porcentaje =
            (diasPresentes / diasClase) * 100;

        const estudianteId =
            String(registro.estudiante_id);

        if (!grupos.has(estudianteId)) {
            grupos.set(estudianteId, new Map());
        }

        const meses = grupos.get(estudianteId);

        if (meses.has(mes)) {
            throw new Error(
                `RO-03: registros duplicados para ` +
                `estudiante ${estudianteId}, mes ${mes}/${anio}`
            );
        }

        meses.set(mes, {
            asistencia_id: registro.asistencia_id,
            mes,
            anio,
            porcentaje
        });
    }

    // ==================================================
    // 2. IDENTIFICAR EPISODIOS CRÍTICOS
    // ==================================================

    for (const [estudianteId, meses] of grupos) {

        const ordenados = [...meses.values()]
            .sort((a, b) => a.mes - b.mes);

        let episodio = [];

        const registrarEpisodio = () => {

            if (episodio.length < 2) {
                return;
            }

            const primero = episodio[0];
            const ultimo = episodio[episodio.length - 1];

            resultados.push({
                estudiante_id: estudianteId,
                regla: 'RO-03',
                nivel: 'Rojo',

                motivo:
                    `Asistencia crítica inferior al 50% ` +
                    `durante ${episodio.length} meses ` +
                    `consecutivos, desde ${primero.mes}/${anioActual} ` +
                    `hasta ${ultimo.mes}/${anioActual}.`,

                asistencias_id: episodio.map(
                    registro => registro.asistencia_id
                ),

                anio: anioActual,

                meses: episodio.map(
                    registro => registro.mes
                ),

                fecha: new Date(
                    Date.UTC(anioActual, ultimo.mes, 0)
                ).toISOString().slice(0, 10)
            });
        };

        // ==================================================
        // 3. RECORRER LOS MESES
        // ==================================================

        for (const actual of ordenados) {

            if (actual.porcentaje >= 50) {

                registrarEpisodio();
                episodio = [];

                continue;
            }

            if (episodio.length === 0) {

                episodio = [actual];

                continue;
            }

            const anterior =
                episodio[episodio.length - 1];

            if (actual.mes === anterior.mes + 1) {

                episodio.push(actual);

            } else {

                registrarEpisodio();
                episodio = [actual];
            }
        }

        registrarEpisodio();
    }

    return resultados;
};


const evaluarRO04 = async (
    deteccionesNaranjas = []
) => {

    const resultados = [];
    const grupos = new Map();

    const academicas = deteccionesNaranjas.filter(
        alerta =>
            alerta.regla === 'NA-01' ||
            alerta.regla === 'NA-02'
    );

    const asistencias = deteccionesNaranjas.filter(
        alerta => alerta.regla === 'NA-03'
    );

    // Agrupar alertas académicas por estudiante y semestre

    for (const alerta of academicas) {

        if (!alerta.estudiante_id || !alerta.fecha) {
            continue;
        }

        const periodo = obtenerSemestre(alerta.fecha);

        const clave = [
            alerta.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: alerta.estudiante_id,
                anio: periodo.anio,
                semestre: periodo.semestre,
                academicas: [],
                asistencias: []
            });
        }

        grupos.get(clave).academicas.push(alerta);
    }

    // Incorporar asistencias del mismo período

    for (const alerta of asistencias) {

        if (!alerta.estudiante_id || !alerta.fecha) {
            continue;
        }

        const periodo = obtenerSemestre(alerta.fecha);

        const clave = [
            alerta.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (grupos.has(clave)) {
            grupos.get(clave).asistencias.push(alerta);
        }
    }

    // Generar alertas Rojas

    for (const grupo of grupos.values()) {

        if (
            grupo.academicas.length === 0 ||
            grupo.asistencias.length === 0
        ) {
            continue;
        }

        const evidencias = [
            ...grupo.academicas,
            ...grupo.asistencias
        ];

        const fechas = evidencias
            .map(alerta => alerta.fecha)
            .sort((a, b) => new Date(a) - new Date(b));

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            regla: 'RO-04',
            nivel: 'Rojo',

            motivo:
                `Coincidencia de dificultades académicas ` +
                `de nivel Naranja y asistencia inferior al ` +
                `85% durante tres o más meses consecutivos, ` +
                `semestre ${grupo.semestre} de ${grupo.anio}.`,

            reglas_origen: [
                ...new Set(
                    evidencias.map(alerta => alerta.regla)
                )
            ],

            asignaturas_id: [
                ...new Set(
                    grupo.academicas.flatMap(
                        alerta => alerta.asignaturas_id || []
                    )
                )
            ],

            evaluaciones_id: [
                ...new Set(
                    grupo.academicas.flatMap(
                        alerta => alerta.evaluaciones_id || []
                    )
                )
            ],

            calificaciones_id: [
                ...new Set(
                    grupo.academicas.flatMap(
                        alerta => alerta.calificaciones_id || []
                    )
                )
            ],

            asistencias_id: [
                ...new Set(
                    grupo.asistencias.flatMap(
                        alerta => alerta.asistencias_id || []
                    )
                )
            ],

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: fechas[fechas.length - 1]
        });
    }

    return resultados;
};

const evaluarRO05 = async (
    deteccionesNaranjas = [],
    deteccionesAmarillas = [],
    deteccionesAZ08 = []
) => {

    const resultados = [];
    const grupos = new Map();

    const academicas = deteccionesNaranjas.filter(
        alerta =>
            alerta.regla === 'NA-01' ||
            alerta.regla === 'NA-02'
    );

    const asistencias = deteccionesAmarillas.filter(
        alerta => alerta.regla === 'AM-04'
    );

    // ==================================================
    // 1. AGRUPAR DETECCIONES ACADÉMICAS
    // ==================================================

    for (const alerta of academicas) {

        if (!alerta.estudiante_id || !alerta.fecha) {
            continue;
        }

        const periodo = obtenerSemestre(alerta.fecha);

        const clave = [
            alerta.estudiante_id,
            periodo.anio,
            periodo.semestre
        ].join('|');

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                estudiante_id: alerta.estudiante_id,
                anio: periodo.anio,
                semestre: periodo.semestre,
                academicas: [],
                asistencias: [],
                observaciones: []
            });
        }

        grupos.get(clave).academicas.push(alerta);
    }

    // ==================================================
    // 2. INCORPORAR ASISTENCIAS Y OBSERVACIONES
    // ==================================================

    const incorporar = (alertas, campo) => {

        for (const alerta of alertas) {

            if (!alerta.estudiante_id || !alerta.fecha) {
                continue;
            }

            const periodo = obtenerSemestre(alerta.fecha);

            const clave = [
                alerta.estudiante_id,
                periodo.anio,
                periodo.semestre
            ].join('|');

            if (grupos.has(clave)) {
                grupos.get(clave)[campo].push(alerta);
            }
        }
    };

    incorporar(asistencias, 'asistencias');
    incorporar(deteccionesAZ08, 'observaciones');

    // ==================================================
    // 3. GENERAR DETECCIONES ROJAS
    // ==================================================

    for (const grupo of grupos.values()) {

        if (
            grupo.academicas.length === 0 ||
            grupo.asistencias.length === 0 ||
            grupo.observaciones.length === 0
        ) {
            continue;
        }

        const evidencias = [
            ...grupo.academicas,
            ...grupo.asistencias,
            ...grupo.observaciones
        ];

        const fechas = evidencias
            .map(alerta => alerta.fecha)
            .sort((a, b) => new Date(a) - new Date(b));

        resultados.push({
            estudiante_id: grupo.estudiante_id,
            regla: 'RO-05',
            nivel: 'Rojo',

            motivo:
                `Coincidencia de dificultades académicas ` +
                `de nivel Naranja, asistencia persistentemente ` +
                `baja y observaciones docentes recurrentes, ` +
                `semestre ${grupo.semestre} de ${grupo.anio}.`,

            reglas_origen: [
                ...new Set(
                    evidencias.map(alerta => alerta.regla)
                )
            ],

            asignaturas_id: [
                ...new Set(
                    grupo.academicas.flatMap(
                        alerta => alerta.asignaturas_id || []
                    )
                )
            ],

            evaluaciones_id: [
                ...new Set(
                    grupo.academicas.flatMap(
                        alerta => alerta.evaluaciones_id || []
                    )
                )
            ],

            calificaciones_id: [
                ...new Set(
                    grupo.academicas.flatMap(
                        alerta => alerta.calificaciones_id || []
                    )
                )
            ],

            asistencias_id: [
                ...new Set(
                    grupo.asistencias.flatMap(
                        alerta => alerta.asistencias_id || []
                    )
                )
            ],

            observaciones_id: [
                ...new Set(
                    grupo.observaciones.flatMap(
                        alerta => alerta.observaciones_id || []
                    )
                )
            ],

            anio: grupo.anio,
            semestre: grupo.semestre,
            fecha: fechas[fechas.length - 1]
        });
    }

    return resultados;
};
 // ==================================================
 // MOTOR DE ALERTAS ATEDA
 // EJECUTAR TODAS LAS REGLAS AZ-01 A AZ-09
 // ==================================================


const evaluarTodasLasAlertas = async (opciones = {}) => {

    // ==================================================
    // CONFIGURACIÓN DEL MOTOR
    // ==================================================

    const { incluirLLM = true } = opciones;

    const reglasAzules = [
        { codigo: 'AZ-01', ejecutar: evaluarAZ01 },
        { codigo: 'AZ-02', ejecutar: evaluarAZ02 },
        { codigo: 'AZ-03', ejecutar: evaluarAZ03 },
        { codigo: 'AZ-04', ejecutar: evaluarAZ04 },
        { codigo: 'AZ-05', ejecutar: evaluarAZ05 },
        { codigo: 'AZ-06', ejecutar: evaluarAZ06 },
        { codigo: 'AZ-07', ejecutar: evaluarAZ07 },
        { codigo: 'AZ-08', ejecutar: evaluarAZ08 },
        { codigo: 'AZ-09', ejecutar: evaluarAZ09 }
    ];

    const resultados = [];
    const resumen = {};
    const errores = [];
    const reglasOmitidas = [];

    const deteccionesPorRegla = new Map();

    // ==================================================
    // 1. EJECUTAR REGLAS AZULES
    // ==================================================

    for (const regla of reglasAzules) {

        if (regla.codigo === 'AZ-08' && !incluirLLM) {

            resumen[regla.codigo] = null;
            reglasOmitidas.push(regla.codigo);

            deteccionesPorRegla.set(regla.codigo, []);

            continue;
        }

        try {

            const alertas = await regla.ejecutar();

            if (!Array.isArray(alertas)) {
                throw new Error(
                    `La regla ${regla.codigo} no devolvió un arreglo`
                );
            }

            resumen[regla.codigo] = alertas.length;
            deteccionesPorRegla.set(regla.codigo, alertas);

            resultados.push(...alertas);

        } catch (error) {

            if (
                regla.codigo !== 'AZ-08' ||
                !error.message.startsWith('AZ-08 incompleta:')
            ) {
                throw error;
            }

            console.error(
                `[MOTOR ATEDA] ${error.message}`
            );

            resumen[regla.codigo] = null;

            deteccionesPorRegla.set(regla.codigo, []);

            errores.push({
                regla: regla.codigo,
                mensaje: error.message
            });
        }
    }

    // ==================================================
    // 2. PREPARAR DETECCIONES AZULES
    // ==================================================

    const deteccionesAzules = reglasAzules.flatMap(regla =>
        deteccionesPorRegla.get(regla.codigo) || []
    );

    const deteccionesAZ09 =
        deteccionesPorRegla.get('AZ-09') || [];

    const deteccionesAZ08 =
        deteccionesPorRegla.get('AZ-08') || [];

    const az08Disponible =
        resumen['AZ-08'] !== null;

    // ==================================================
    // 3. CONFIGURAR REGLAS AMARILLAS
    // ==================================================

    const reglasAmarillas = [
        {
            codigo: 'AM-01',
            ejecutar: () => evaluarAM01()
        },
        {
            codigo: 'AM-02',
            ejecutar: () => evaluarAM02(deteccionesAZ09)
        },
        {
            codigo: 'AM-03',
            ejecutar: () => evaluarAM03(deteccionesAzules)
        },
        {
            codigo: 'AM-04',
            ejecutar: () => evaluarAM04()
        },
        {
            codigo: 'AM-05',
            ejecutar: () => evaluarAM05(deteccionesAZ08),
            requiereAZ08: true
        },
        {
            codigo: 'AM-06',
            ejecutar: () => evaluarAM06(deteccionesAzules),
            requiereAZ08: false
        }
    ];

    // ==================================================
    // 4. EJECUTAR REGLAS AMARILLAS
    // ==================================================

    for (const regla of reglasAmarillas) {

        if (regla.requiereAZ08 && !az08Disponible) {

            resumen[regla.codigo] = null;
            reglasOmitidas.push(regla.codigo);

            continue;
        }

        const alertas = await regla.ejecutar();

        if (!Array.isArray(alertas)) {
            throw new Error(
                `La regla ${regla.codigo} no devolvió un arreglo`
            );
        }

        resumen[regla.codigo] = alertas.length;
        deteccionesPorRegla.set(regla.codigo, alertas);

        resultados.push(...alertas);
    }


    const deteccionesAmarillas = reglasAmarillas.flatMap(
        regla => deteccionesPorRegla.get(regla.codigo) || []
    );


    // ==================================================
    // 5. CONFIGURAR REGLAS NARANJAS
    // ==================================================

    const reglasNaranjas = [
        {
            codigo: 'NA-01',
            ejecutar: evaluarNA01
        },
        {
            codigo: 'NA-02',
            ejecutar: evaluarNA02
        },
        {
            codigo: 'NA-03',
            ejecutar: evaluarNA03
        },
        {
            codigo: 'NA-04',
            ejecutar: () => evaluarNA04(deteccionesAmarillas)
        },
        {
            codigo: 'NA-05',
            ejecutar: () => evaluarNA05(
                deteccionesAZ08,
                deteccionesAmarillas
            ),
            requiereAZ08: true
        }
    ];

    // ==================================================
    // 6. EJECUTAR REGLAS NARANJAS
    // ==================================================

    for (const regla of reglasNaranjas) {

        if (regla.requiereAZ08 && !az08Disponible) {

            resumen[regla.codigo] = null;
            reglasOmitidas.push(regla.codigo);

            continue;
        }

        const alertas = await regla.ejecutar();

        if (!Array.isArray(alertas)) {
            throw new Error(
                `La regla ${regla.codigo} no devolvió un arreglo`
            );
        }

        resumen[regla.codigo] = alertas.length;
        deteccionesPorRegla.set(regla.codigo, alertas);

        resultados.push(...alertas);
    }


    // ==================================================
// CONFIGURAR REGLAS ROJAS
// ==================================================

const deteccionesNaranjas = reglasNaranjas.flatMap(
    regla => deteccionesPorRegla.get(regla.codigo) || []
);

const reglasRojas = [
    {
        codigo: 'RO-01',
        ejecutar: evaluarRO01
    },
    {
        codigo: 'RO-02',
        ejecutar: evaluarRO02
    },
    {
        codigo: 'RO-03',
        ejecutar: evaluarRO03
    },
    {
        codigo: 'RO-04',
        ejecutar: () => evaluarRO04(deteccionesNaranjas)
    },
    {
        codigo: 'RO-05',
        ejecutar: () => evaluarRO05(
            deteccionesNaranjas,
            deteccionesAmarillas,
            deteccionesAZ08
        ),
        requiereAZ08: true
    }
];
    // ==================================================
    // EJECUTAR REGLAS ROJAS
    // ==================================================

// ==================================================
// EJECUTAR REGLAS ROJAS
// ==================================================

for (const regla of reglasRojas) {

    if (regla.requiereAZ08 && !az08Disponible) {

        resumen[regla.codigo] = null;
        reglasOmitidas.push(regla.codigo);

        continue;
    }

    const alertas = await regla.ejecutar();

    if (!Array.isArray(alertas)) {
        throw new Error(
            `La regla ${regla.codigo} no devolvió un arreglo`
        );
    }

    resumen[regla.codigo] = alertas.length;
    deteccionesPorRegla.set(regla.codigo, alertas);

    resultados.push(...alertas);
}

    // ==================================================
    // 7. AGRUPAR DETECCIONES POR ESTUDIANTE
    // ==================================================

    const estudiantes = {};

    for (const alerta of resultados) {

        const estudianteId = alerta.estudiante_id;

        if (!estudiantes[estudianteId]) {
            estudiantes[estudianteId] = {
                total: 0,
                reglas: {}
            };
        }

        estudiantes[estudianteId].total++;

        const codigoRegla = alerta.regla;

        estudiantes[estudianteId].reglas[codigoRegla] =
            (estudiantes[estudianteId].reglas[codigoRegla] || 0) + 1;
    }

    // ==================================================
    // 8. DEVOLVER RESULTADOS
    // ==================================================

    return {
        total: resultados.length,
        totalEstudiantes: Object.keys(estudiantes).length,
        resumen,
        estudiantes,
        alertas: resultados,
        errores,
        reglasOmitidas,
        evaluacionCompleta:
            errores.length === 0 &&
            reglasOmitidas.length === 0
    };
};

// ==================================================
// IDENTIFICAR EVIDENCIAS DE UNA DETECCIÓN
// ==================================================

const obtenerEvidenciasDeteccion = (deteccion) => {

    const evidencias = [];

    const agregar = (tipo, identificadores) => {

        const ids = Array.isArray(identificadores)
            ? identificadores
            : [identificadores];

        for (const id of ids) {

            if (id === null || id === undefined) {
                continue;
            }

            evidencias.push({
                regla: deteccion.regla,
                tipo,
                evidenciaId: String(id)
            });
        }
    };

    // ==================================================
    // CALIFICACIONES
    // ==================================================

    if (deteccion.calificacion_id !== undefined) {
        agregar('CALIFICACION', deteccion.calificacion_id);
    }

    if (deteccion.calificaciones_id !== undefined) {
        agregar('CALIFICACION', deteccion.calificaciones_id);
    }

    // ==================================================
    // EVALUACIONES
    // ==================================================

    if (deteccion.evaluacion_id !== undefined) {
        agregar('EVALUACION', deteccion.evaluacion_id);
    }

    if (deteccion.evaluaciones_id !== undefined) {
        agregar('EVALUACION', deteccion.evaluaciones_id);
    }

    // ==================================================
    // ASISTENCIA
    // ==================================================

    if (deteccion.asistencia_id !== undefined) {
        agregar('ASISTENCIA', deteccion.asistencia_id);
    }

    if (deteccion.asistencias_id !== undefined) {
        agregar('ASISTENCIA', deteccion.asistencias_id);
    }

    // ==================================================
    // OBSERVACIONES DOCENTES
    // ==================================================

    if (deteccion.observacion_id !== undefined) {
        agregar('OBSERVACION', deteccion.observacion_id);
    }

    if (deteccion.observaciones_id !== undefined) {
        agregar('OBSERVACION', deteccion.observaciones_id);
    }

    return evidencias;
};

// ==================================================
// REGISTRAR ALERTAS GENERALES EN POSTGRESQL
// ==================================================



const registrarAlertasGenerales = async () => {

    // ==================================================
    // EJECUTAR LAS 25 REGLAS
    // ==================================================

    const analisis = await evaluarTodasLasAlertas();

    if (
        !analisis.evaluacionCompleta ||
        analisis.errores?.length > 0
    ) {
        throw new Error(
            'No se registraron alertas: la evaluación del motor está incompleta.'
        );
    }

    const niveles = {
        AZUL: 1,
        AMARILLO: 2,
        NARANJA: 3,
        ROJO: 4
    };

    const normalizarNivel = (nivel) =>
        String(nivel || '').trim().toUpperCase();

    const estudiantes = new Map();

    for (const deteccion of analisis.alertas) {

        const estudianteId = deteccion.estudiante_id;
        const nivel = normalizarNivel(deteccion.nivel);

        if (!niveles[nivel]) {
            throw new Error(
                `Nivel inválido en ${deteccion.regla}: ${deteccion.nivel}`
            );
        }

        if (!estudiantes.has(estudianteId)) {
            estudiantes.set(estudianteId, []);
        }

        estudiantes.get(estudianteId).push(deteccion);
    }

    const alertasCreadas = [];
    const alertasEscaladas = [];

    // ==================================================
    // PROCESAR CADA ESTUDIANTE
    // ==================================================

    for (const [estudianteId, detecciones] of estudiantes) {

        const cliente = await pool.connect();

        try {

            await cliente.query('BEGIN');

            // ==================================================
            // OBTENER HISTORIAL DE EVIDENCIAS
            // ==================================================

            const evidenciasRegistradas =
                await alertaRepository.obtenerEvidenciasRegistradas(
                    estudianteId,
                    cliente
                );

            const evidenciasHistoricas = new Set();
            const asociacionesRegistradas = new Set();

            for (const registro of evidenciasRegistradas) {

                evidenciasHistoricas.add([
                    registro.tipo_evidencia,
                    registro.evidencia_id
                ].join('|'));

                asociacionesRegistradas.add([
                    registro.regla,
                    registro.tipo_evidencia,
                    registro.evidencia_id
                ].join('|'));
            }

            // ==================================================
            // IDENTIFICAR EVIDENCIAS Y ASOCIACIONES NUEVAS
            // ==================================================

            const evidenciasNuevas = new Map();
            let existeEvidenciaDocumentalNueva = false;

            for (const deteccion of detecciones) {

                const evidencias =
                    obtenerEvidenciasDeteccion(deteccion);

                for (const evidencia of evidencias) {

                    const claveDocumental = [
                        evidencia.tipo,
                        evidencia.evidenciaId
                    ].join('|');

                    const claveAsociacion = [
                        evidencia.regla,
                        evidencia.tipo,
                        evidencia.evidenciaId
                    ].join('|');

                    if (!evidenciasHistoricas.has(claveDocumental)) {
                        existeEvidenciaDocumentalNueva = true;
                    }

                    if (
                        !asociacionesRegistradas.has(claveAsociacion) &&
                        !evidenciasNuevas.has(claveAsociacion)
                    ) {
                        evidenciasNuevas.set(
                            claveAsociacion,
                            evidencia
                        );
                    }
                }
            }

            // ==================================================
            // CONSULTAR ALERTA ACTIVA
            // ==================================================

            const consultaActiva = await cliente.query(
                `
                SELECT alerta_id
                FROM alertas
                WHERE estudiante_id = $1
                  AND estado <> 'CERRADO'
                FOR UPDATE
                `,
                [estudianteId]
            );

            const existeAlertaActiva =
                consultaActiva.rows.length > 0;

            // Una alerta cerrada nunca se reabre.
            // Sin alerta activa, solo se crea un caso cuando
            // existe evidencia documental nueva.
            if (
                !existeAlertaActiva &&
                !existeEvidenciaDocumentalNueva
            ) {
                await cliente.query('COMMIT');
                continue;
            }

            // ==================================================
            // DETERMINAR NIVEL DE GRAVEDAD
            // ==================================================

            // Una alerta activa puede escalar por una nueva
            // interpretación de evidencias existentes.
            //
            // Para un caso nuevo, solo se consideran reglas
            // respaldadas por evidencia documental nueva.

            const deteccionesAplicables =
                existeAlertaActiva
                    ? detecciones
                    : detecciones.filter(deteccion => {

                        const evidencias =
                            obtenerEvidenciasDeteccion(deteccion);

                        return evidencias.some(evidencia => {

                            const clave = [
                                evidencia.tipo,
                                evidencia.evidenciaId
                            ].join('|');

                            return !evidenciasHistoricas.has(clave);
                        });
                    });

            if (deteccionesAplicables.length === 0) {
                await cliente.query('COMMIT');
                continue;
            }

            const nivelMaximo = deteccionesAplicables.reduce(
                (maximo, deteccion) => {

                    const nivel =
                        normalizarNivel(deteccion.nivel);

                    return niveles[nivel] > niveles[maximo]
                        ? nivel
                        : maximo;

                },
                'AZUL'
            );

            const reglas = [
                ...new Set(
                    deteccionesAplicables.map(
                        deteccion => deteccion.regla
                    )
                )
            ];

            const motivo =
                `Detecciones identificadas: ${reglas.join(', ')}`;

            // ==================================================
            // REGISTRAR O ESCALAR ALERTA
            // ==================================================

            const alerta =
                await alertaRepository.registrarAlertaGeneral(
                    estudianteId,
                    motivo,
                    nivelMaximo,
                    cliente
                );

            // ==================================================
            // REGISTRAR EVIDENCIAS
            // ==================================================

            for (const evidencia of evidenciasNuevas.values()) {

                await alertaRepository.registrarEvidenciaAlerta(
                    alerta.alerta_id,
                    evidencia.regla,
                    evidencia.tipo,
                    evidencia.evidenciaId,
                    cliente
                );
            }

            await cliente.query('COMMIT');

            if (alerta.creada) {
                alertasCreadas.push(alerta);
            }

            if (alerta.escalada) {
                alertasEscaladas.push(alerta);
            }

        } catch (error) {

            await cliente.query('ROLLBACK');
            throw error;

        } finally {

            cliente.release();
        }
    }

    // ==================================================
    // RESULTADOS
    // ==================================================

    return {
        totalDetecciones: analisis.total,
        totalEstudiantes: analisis.totalEstudiantes,
        alertasCreadas: alertasCreadas.length,
        alertasEscaladas: alertasEscaladas.length,
        alertas: alertasCreadas,
        escaladas: alertasEscaladas,
        evaluacionCompleta: analisis.evaluacionCompleta,
        errores: analisis.errores,
        resumen: analisis.resumen
    };
};



// ==================================================
// INICIAR SEGUIMIENTO DE UNA ALERTA
// ==================================================

const iniciarSeguimiento = async (alertaId, usuarioId) => {

    // ==================================================
    // VALIDAR IDENTIFICADORES
    // ==================================================

    if (
        !Number.isSafeInteger(Number(alertaId)) ||
        Number(alertaId) <= 0
    ) {
        throw new Error('El identificador de la alerta no es válido');
    }

    if (
        !Number.isSafeInteger(Number(usuarioId)) ||
        Number(usuarioId) <= 0
    ) {
        throw new Error('El identificador del usuario no es válido');
    }

    // ==================================================
    // ACTUALIZAR ESTADO DE LA ALERTA
    // ==================================================

    const alerta = await alertaRepository.iniciarSeguimiento(
        alertaId,
        usuarioId
    );

    if (!alerta) {
        return null;
    }

    return alerta;
};


// ==================================================
// CERRAR CASO DE UNA ALERTA
// ==================================================

const cerrarCaso = async (
    alertaId,
    usuarioId,
    motivoCierre,
    observacionCierre
) => {

    // ==================================================
    // VALIDAR IDENTIFICADORES
    // ==================================================

    if (
        !Number.isSafeInteger(Number(alertaId)) ||
        Number(alertaId) <= 0
    ) {
        throw new Error('El identificador de la alerta no es válido');
    }

    if (
        !Number.isSafeInteger(Number(usuarioId)) ||
        Number(usuarioId) <= 0
    ) {
        throw new Error('El identificador del usuario no es válido');
    }

    // ==================================================
    // VALIDAR MOTIVO DEL CIERRE
    // ==================================================

    const motivosPermitidos = [
        'ALTA_OBJETIVOS',
        'INASISTENCIA_APOYOS',
        'TRASLADO',
        'OTRO'
    ];

    if (
        typeof motivoCierre !== 'string' ||
        !motivosPermitidos.includes(motivoCierre)
    ) {
        throw new Error('El motivo del cierre no es válido');
    }

    // ==================================================
    // VALIDAR OBSERVACIÓN DEL CIERRE
    // ==================================================

    if (
        typeof observacionCierre !== 'string' ||
        observacionCierre.trim().length === 0
    ) {
        throw new Error('Debe ingresar una observación del cierre');
    }

    // ==================================================
    // CERRAR CASO EN POSTGRESQL
    // ==================================================

    const alerta = await alertaRepository.cerrarCaso(
        alertaId,
        usuarioId,
        motivoCierre,
        observacionCierre.trim()
    );

    return alerta;

};


// ==================================================
// REGISTRAR INTERVENCIÓN DE SEGUIMIENTO
// ==================================================


const registrarIntervencion = async (
    alertaId,
    usuarioId,
    accion,
    resultado = null,
    clasificacionResultado
) => {

    // ==================================================
    // VALIDAR IDENTIFICADORES
    // ==================================================

    if (
        !Number.isSafeInteger(Number(alertaId)) ||
        Number(alertaId) <= 0
    ) {
        throw new Error('El identificador de la alerta no es válido');
    }

    if (
        !Number.isSafeInteger(Number(usuarioId)) ||
        Number(usuarioId) <= 0
    ) {
        throw new Error('El identificador del usuario no es válido');
    }

    // ==================================================
    // VALIDAR DESCRIPCIÓN DE LA INTERVENCIÓN
    // ==================================================

    if (
        typeof accion !== 'string' ||
        accion.trim().length === 0
    ) {
        throw new Error('Debe ingresar una descripción de la intervención');
    }

    // ==================================================
    // VALIDAR RESULTADO OPCIONAL
    // ==================================================

    if (
        resultado !== null &&
        typeof resultado !== 'string'
    ) {
        throw new Error('El resultado de la intervención no es válido');
    }

    // ==================================================
    // VALIDAR CLASIFICACIÓN OBLIGATORIA
    // ==================================================

    const clasificacionesPermitidas = [
        'CONTROLADA',
        'MEJORA_PARCIAL',
        'SIN_CAMBIOS',
        'EMPEORAMIENTO',
        'INFORMACION_INSUFICIENTE'
    ];

    if (
        typeof clasificacionResultado !== 'string' ||
        !clasificacionesPermitidas.includes(clasificacionResultado)
    ) {
        throw new Error(
            'Debe seleccionar una clasificación válida del resultado'
        );
    }

    // ==================================================
    // REGISTRAR INTERVENCIÓN
    // ==================================================

    const intervencion = await alertaRepository.registrarIntervencion(
        alertaId,
        usuarioId,
        accion.trim(),
        resultado === null ? null : resultado.trim(),
        clasificacionResultado
    );

    return intervencion;
};

// ==================================================
// OBTENER HISTORIAL DE SEGUIMIENTO DE UN ESTUDIANTE
// ==================================================

const obtenerHistorialSeguimiento = async (estudianteId) => {

    // ==================================================
    // VALIDAR IDENTIFICADOR DEL ESTUDIANTE
    // ==================================================

    if (
        typeof estudianteId !== 'string' ||
        estudianteId.trim().length === 0
    ) {
        throw new Error('El identificador del estudiante no es válido');
    }

    // ==================================================
    // CONSULTAR HISTORIAL EN POSTGRESQL
    // ==================================================

    const historial = await alertaRepository.obtenerHistorialSeguimiento(
        estudianteId.trim()
    );

    return {
        estudiante_id: estudianteId.trim(),
        totalIntervenciones: historial.length,
        intervenciones: historial
    };
};

// ==================================================
// OBTENER RESUMEN DE ALERTAS ACTIVAS POR NIVEL
// ==================================================

const obtenerResumenAlertas = async () => {

    const alertas = await alertaRepository.obtenerResumenAlertas();

    const resumen = {
        AZUL: 0,
        AMARILLO: 0,
        NARANJA: 0,
        ROJO: 0
    };

    alertas.forEach((alerta) => {
        if (Object.hasOwn(resumen, alerta.nivel)) {
            resumen[alerta.nivel] = alerta.total;
        }
    });

    return resumen;
};

// ==================================================
// OBTENER ESTUDIANTES CON ALERTAS ACTIVAS
// ==================================================

const obtenerEstudiantesConAlertas = async () => {

    const estudiantes = await alertaRepository.obtenerEstudiantesConAlertas();

    return estudiantes;
};


 // ==================================================
 // OBTENER TODOS LOS ESTUDIANTES
 // ==================================================

const obtenerTodosLosEstudiantes = async () => {

    const estudiantes = await alertaRepository.obtenerTodosLosEstudiantes();

    return estudiantes;
};


 // ==================================================
 // OBTENER FICHA INDIVIDUAL DE UN ESTUDIANTE
 // ==================================================

 const obtenerFichaEstudiante = async (estudianteId) => {

     const estudiante = await alertaRepository.obtenerFichaEstudiante(estudianteId);

     return estudiante;
 };



 // ==================================================
// OBTENER ANTECEDENTES ESCOLARES DE UN ESTUDIANTE
// ==================================================

const obtenerAntecedentesEscolares = async (estudianteId) => {

    // ==================================================
    // VALIDAR IDENTIFICADOR DEL ESTUDIANTE
    // ==================================================

    if (
        typeof estudianteId !== 'string' ||
        estudianteId.trim().length === 0
    ) {
        throw new Error('El identificador del estudiante no es válido');
    }

    // ==================================================
    // CONSULTAR ANTECEDENTES EN EL REPOSITORIO
    // ==================================================

    const antecedentes =
        await alertaRepository.obtenerAntecedentesEscolares(
            estudianteId.trim()
        );

    // ==================================================
    // DEVOLVER RESULTADOS
    // ==================================================

    return antecedentes;
};
 // ==================================================
// OBTENER HISTORIAL DE ALERTAS DE UN ESTUDIANTE
// ==================================================

const obtenerHistorialAlertas = async (estudianteId) => {

    // ==================================================
    // VALIDAR IDENTIFICADOR DEL ESTUDIANTE
    // ==================================================

    if (
        typeof estudianteId !== 'string' ||
        estudianteId.trim().length === 0
    ) {
        throw new Error('El identificador del estudiante no es válido');
    }

    // ==================================================
    // CONSULTAR HISTORIAL EN POSTGRESQL
    // ==================================================

    const alertas = await alertaRepository.obtenerHistorialAlertas(
        estudianteId.trim()
    );

    return alertas;
};


 // ==================================================
 // OBTENER HISTORIAL DE NIVELES DE ALERTA
 // HU-018: HISTORIAL Y EVOLUCIÓN
 // ==================================================

const obtenerHistorialNivelesAlerta = async (estudianteId) => {

    // ==================================================
    // VALIDAR IDENTIFICADOR DEL ESTUDIANTE
    // ==================================================

    if (
        typeof estudianteId !== 'string' ||
        estudianteId.trim().length === 0
    ) {
        throw new Error('El identificador del estudiante no es válido');
    }

    // ==================================================
    // CONSULTAR HISTORIAL EN POSTGRESQL
    // ==================================================

    const historial = await alertaRepository.obtenerHistorialNivelesAlerta(
        estudianteId.trim()
    );

    return historial;
};



 // ==================================================
 // HU-009 - REGISTRAR OBSERVACIÓN DOCENTE
 // ==================================================

const registrarObservacionDocente = async ({
    estudianteId,
    usuarioId,
    dimension,
    caracter,
    texto
}) => {

    // ==================================================
    // VALIDAR IDENTIFICADORES
    // ==================================================

    if (
        typeof estudianteId !== 'string' ||
        estudianteId.trim().length === 0
    ) {
        throw new Error('El identificador del estudiante no es válido');
    }

    if (
        !Number.isSafeInteger(Number(usuarioId)) ||
        Number(usuarioId) <= 0
    ) {
        throw new Error('El identificador del usuario no es válido');
    }

    // ==================================================
    // VALIDAR DIMENSIÓN
    // ==================================================

    const dimensionesPermitidas = [
        'academica',
        'socioemocional',
        'conductual',
        'participacion',
        'asistencia'
    ];
    if (!dimensionesPermitidas.includes(dimension)) {
        throw new Error('La dimensión seleccionada no es válida');
    }

    // ==================================================
    // VALIDAR CARÁCTER
    // ==================================================
    const caracteresPermitidos = [
        'positiva',
        'negativa',
        'neutra'
    ];
    
    if (!caracteresPermitidos.includes(caracter)) {
        throw new Error('El carácter seleccionado no es válido');
    }

    // ==================================================
    // VALIDAR DESCRIPCIÓN
    // ==================================================

    if (
        typeof texto !== 'string' ||
        texto.trim().length === 0
    ) {
        throw new Error('Debe ingresar una descripción');
    }

    // ==================================================
    // REGISTRAR OBSERVACIÓN
    // ==================================================

    return await alertaRepository.registrarObservacionDocente({
        estudianteId: estudianteId.trim(),
        usuarioId: Number(usuarioId),
        dimension,
        caracter,
        texto: texto.trim()
    });
};


// ==================================================
// EXPORTAR FUNCIONES
// ==================================================
module.exports = {
    evaluarAZ01,
    evaluarAZ02,
    evaluarAZ03,
    evaluarAZ04,
    evaluarAZ05,
    evaluarAZ06,
    evaluarAZ07,
    evaluarAZ08,
    evaluarAZ09,

    evaluarAM01,
    evaluarAM02,
    evaluarAM03,
    evaluarAM04,
    evaluarAM05,
    evaluarAM06,

    evaluarNA01,
    evaluarNA02,
    evaluarNA03,
    evaluarNA04,
    evaluarNA05,

    evaluarRO01,
    evaluarRO02,
    evaluarRO03,
    evaluarRO04,
    evaluarRO05,


    evaluarTodasLasAlertas,
    registrarAlertasGenerales,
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
    registrarObservacionDocente
};