
/*
 * ATEDA - Generador de datos simulados
 *
 * Etapa 1: estudiantes y trayectorias escolares.
 *
 * IMPORTANTE:
 * - No conecta a PostgreSQL.
 * - No modifica registros existentes.
 * - No genera alertas.
 * - No escribe archivos.
 */

'use strict';

const pool = require('../config/database');
// --------------------------------------------------
// CONFIGURACIÓN
// --------------------------------------------------

const ANIO_ACTUAL = 2026;
const PRIMER_ID_NUEVO = 13;

const DISTRIBUCION = [
    { nivel: '1° básico', cantidad: 25 },
    { nivel: '2° básico', cantidad: 26 },
    { nivel: '3° básico', cantidad: 30, existentes: 12 },
    { nivel: '4° básico', cantidad: 27 },
    { nivel: '5° básico', cantidad: 28 },
    { nivel: '6° básico', cantidad: 26 },
    { nivel: '7° básico', cantidad: 29 },
    { nivel: '8° básico', cantidad: 27 },
    { nivel: '1° medio', cantidad: 28 },
    { nivel: '2° medio', cantidad: 26 },
    { nivel: '3° medio', cantidad: 29 },
    { nivel: '4° medio', cantidad: 29 }
];

const NIVELES = DISTRIBUCION.map(item => item.nivel);

// Son escenarios de simulación, no tasas oficiales.
const CASOS_ESPECIALES = {
    repitencia: 2,
    incorporacion_reciente: 5,
    antecedentes_incompletos: 4
};

// Semilla fija: los resultados son reproducibles.
let semilla = 20261107;

function aleatorio() {
    semilla = (1664525 * semilla + 1013904223) >>> 0;
    return semilla / 4294967296;
}

function entero(minimo, maximo) {
    return Math.floor(aleatorio() * (maximo - minimo + 1)) + minimo;
}

function mezclar(arreglo) {
    const copia = [...arreglo];

    for (let i = copia.length - 1; i > 0; i--) {
        const j = entero(0, i);

        [copia[i], copia[j]] = [copia[j], copia[i]];
    }

    return copia;
}

// --------------------------------------------------
// IDENTIFICACIÓN DE NIVELES
// --------------------------------------------------

function nombreNivel(indice) {
    if (indice < 0 || indice >= NIVELES.length) {
        return null;
    }

    return NIVELES[indice];
}

function indiceNivel(nombre) {
    return NIVELES.indexOf(nombre);
}

// --------------------------------------------------
// ESTUDIANTES
// --------------------------------------------------

const NOMBRES = [
    'Sofía', 'Mateo', 'Valentina', 'Benjamín',
    'Isidora', 'Tomás', 'Florencia', 'Vicente',
    'Martina', 'Agustín', 'Emilia', 'Joaquín',
    'Antonia', 'Lucas', 'Catalina', 'Gabriel',
    'Josefa', 'Maximiliano', 'Amanda', 'Sebastián',
    'Trinidad', 'Diego', 'Fernanda', 'Nicolás'
];

const APELLIDOS = [
    'González', 'Muñoz', 'Rojas', 'Díaz',
    'Pérez', 'Soto', 'Contreras', 'Silva',
    'Martínez', 'Sepúlveda', 'Morales', 'López',
    'Fuentes', 'Hernández', 'Torres', 'Araya',
    'Flores', 'Espinoza', 'Valenzuela', 'Castillo',
    'Ramírez', 'Reyes', 'Gutiérrez', 'Castro'
];

function generarNombre() {
    return NOMBRES[entero(0, NOMBRES.length - 1)];
}

function generarApellido() {
    return APELLIDOS[entero(0, APELLIDOS.length - 1)];
}

function generarFechaNacimiento(indiceCurso) {
    // Edad referencial: 6 años en 1° básico,
    // aumentando un año por nivel.
    const edad = 6 + indiceCurso;

    const anio = ANIO_ACTUAL - edad;
    const mes = entero(1, 12);
    const dia = entero(1, 28);

    return [
        anio,
        String(mes).padStart(2, '0'),
        String(dia).padStart(2, '0')
    ].join('-');
}

function generarEstudiantes() {
    const estudiantes = [];

    let numeroId = PRIMER_ID_NUEVO;

    for (const curso of DISTRIBUCION) {
        const existentes = curso.existentes || 0;
        const nuevos = curso.cantidad - existentes;
        const indice = indiceNivel(curso.nivel);

        for (let i = 0; i < nuevos; i++) {
            estudiantes.push({
                estudiante_id:
                    `EST${String(numeroId).padStart(3, '0')}`,

                nombres: generarNombre(),
                apellido_paterno: generarApellido(),
                apellido_materno: generarApellido(),

                fecha_nacimiento:
                    generarFechaNacimiento(indice),

                curso_actual: curso.nivel,
                seccion_actual: 'A',

                perfil_trayectoria: 'regular'
            });

            numeroId++;
        }
    }

    return estudiantes;
}

// --------------------------------------------------
// ASIGNACIÓN DE TRAYECTORIAS ESPECIALES
// --------------------------------------------------

function asignarTrayectorias(estudiantes) {
    // La repitencia se asigna solo a niveles
    // que permiten representarla en 2024-2026.
    const candidatosRepitencia = mezclar(
        estudiantes.filter(estudiante =>
            indiceNivel(estudiante.curso_actual) >= 2
        )
    );

    const repitentes = candidatosRepitencia.slice(
        0,
        CASOS_ESPECIALES.repitencia
    );

    for (const estudiante of repitentes) {
        estudiante.perfil_trayectoria = 'repitencia';
    }

    const restantes = mezclar(
        estudiantes.filter(estudiante =>
            estudiante.perfil_trayectoria === 'regular'
        )
    );

    let posicion = 0;

    for (
        let i = 0;
        i < CASOS_ESPECIALES.incorporacion_reciente;
        i++
    ) {
        restantes[posicion++].perfil_trayectoria =
            'incorporacion_reciente';
    }

    for (
        let i = 0;
        i < CASOS_ESPECIALES.antecedentes_incompletos;
        i++
    ) {
        restantes[posicion++].perfil_trayectoria =
            'antecedentes_incompletos';
    }
}

// --------------------------------------------------
// MATRÍCULAS HISTÓRICAS
// --------------------------------------------------

function generarMatriculas(estudiantes) {
    const matriculas = [];

    let correlativo = 1;

    for (const estudiante of estudiantes) {
        const indiceActual =
            indiceNivel(estudiante.curso_actual);

        const perfil = estudiante.perfil_trayectoria;

        for (let anio = 2024; anio <= ANIO_ACTUAL; anio++) {
            const diferencia = ANIO_ACTUAL - anio;

            let indiceHistorico = indiceActual - diferencia;

            if (perfil === 'repitencia') {
                // Repite el nivel anterior en 2025.
                // Ejemplo: 2024 4°, 2025 4°, 2026 5°.
                if (anio === 2024) {
                    indiceHistorico = indiceActual - 1;
                }

                if (anio === 2025) {
                    indiceHistorico = indiceActual - 1;
                }
            }

            if (indiceHistorico < 0) {
                continue;
            }

            if (
                perfil === 'incorporacion_reciente' &&
                anio < ANIO_ACTUAL
            ) {
                continue;
            }

            if (
                perfil === 'antecedentes_incompletos' &&
                anio === 2024
            ) {
                continue;
            }

            const curso = nombreNivel(indiceHistorico);

            let estado = 'Promovido';

            if (anio === ANIO_ACTUAL) {
                estado = 'En curso';
            } else if (
                perfil === 'repitencia' &&
                anio === 2024
            ) {
                estado = 'No promovido';
            }

            matriculas.push({
                matricula_id:
                    `SIMMAT${String(correlativo).padStart(6, '0')}`,

                estudiante_id: estudiante.estudiante_id,
                anio,
                curso,
                seccion: 'A',
                estado_anio: estado
            });

            correlativo++;
        }
    }

    return matriculas;
}



/*
 * GENERACIÓN DE EVALUACIONES SINTÉTICAS
 *
 * No escribe en PostgreSQL.
 * Las evaluaciones existentes se identificarán
 * posteriormente mediante su año, curso y asignatura.
 */

const CONTENIDOS_EVALUACION = {
    'Matemática': [
        'Números y operaciones',
        'Resolución de problemas',
        'Geometría y medición'
    ],

    'Lenguaje y Comunicación': [
        'Comprensión lectora',
        'Producción escrita',
        'Comunicación y análisis de textos'
    ],

    'Ciencias Naturales': [
        'Seres vivos y ambiente',
        'Materia y energía',
        'Investigación científica'
    ],

    'Historia, Geografía y Ciencias Sociales': [
        'Sociedad y territorio',
        'Procesos históricos',
        'Ciudadanía y convivencia'
    ]
};

const ASIGNATURAS_PRINCIPALES =
    Object.keys(CONTENIDOS_EVALUACION);

function generarEvaluaciones(matriculas) {

    const evaluaciones = [];
    const cursosPorAnio = new Map();

    for (const matricula of matriculas) {

        const clave = `${matricula.anio}|${matricula.curso}`;

        if (!cursosPorAnio.has(clave)) {
            cursosPorAnio.set(clave, {
                anio: matricula.anio,
                curso: matricula.curso
            });
        }
    }

    let correlativo = 1;

    for (const grupo of cursosPorAnio.values()) {

        for (const asignatura of ASIGNATURAS_PRINCIPALES) {

            const contenidos =
                CONTENIDOS_EVALUACION[asignatura];

            for (let numero = 0; numero < 3; numero++) {

                const meses = [4, 7, 9];
                const dias = [15, 12, 18];

                const fecha = [
                    grupo.anio,
                    String(meses[numero]).padStart(2, '0'),
                    String(dias[numero]).padStart(2, '0')
                ].join('-');

                let titulo = contenidos[numero];

                if (
                    grupo.curso === '3° medio' ||
                    grupo.curso === '4° medio'
                ) {
                    if (asignatura === 'Matemática') {
                        titulo =
                            `Ensayo tipo PAES - Matemática ${numero + 1}`;
                    }

                    if (asignatura === 'Lenguaje y Comunicación') {
                        titulo =
                            `Ensayo tipo PAES - Competencia Lectora ${numero + 1}`;
                    }
                }

                evaluaciones.push({
                    evaluacion_id:
                        `SIMEVA${String(correlativo).padStart(6, '0')}`,

                    anio: grupo.anio,
                    curso: grupo.curso,
                    asignatura,
                    fecha,
                    tipo: 'Sumativa',
                    titulo,
                    simulada: true
                });

                correlativo++;
            }
        }
    }

    return evaluaciones;
}


function generarCalificaciones(estudiantes, matriculas, evaluaciones) {

    const calificaciones = [];
    const evaluacionesPorCurso = new Map();

    // Agrupar evaluaciones por año y curso.
    for (const evaluacion of evaluaciones) {

        const clave = `${evaluacion.anio}|${evaluacion.curso}`;

        if (!evaluacionesPorCurso.has(clave)) {
            evaluacionesPorCurso.set(clave, []);
        }

        evaluacionesPorCurso.get(clave).push(evaluacion);
    }

    // Perfiles académicos sintéticos.
    const perfiles = [
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'estable',
        'matematica',
        'matematica',
        'lenguaje',
        'lenguaje',
        'descenso',
        'descenso',
        'recuperacion',
        'alto'
    ];

    const perfilPorEstudiante = new Map();

    estudiantes.forEach((estudiante, indice) => {

        const perfil = perfiles[indice % perfiles.length];

        estudiante.perfil_academico = perfil;

        perfilPorEstudiante.set(
            estudiante.estudiante_id,
            perfil
        );
    });

    const estudiantePorId = new Map(
        estudiantes.map(estudiante => [
            estudiante.estudiante_id,
            estudiante
        ])
    );

    let correlativo = 1;

    for (const matricula of matriculas) {

        const estudiante = estudiantePorId.get(
            matricula.estudiante_id
        );

        if (!estudiante) {
            throw new Error(
                `Estudiante inexistente: ${matricula.estudiante_id}`
            );
        }

        const perfil = perfilPorEstudiante.get(
            matricula.estudiante_id
        );

        const clave = `${matricula.anio}|${matricula.curso}`;

        const evaluacionesCurso =
            evaluacionesPorCurso.get(clave) || [];

        if (evaluacionesCurso.length !== 12) {
            throw new Error(
                `Se esperaban 12 evaluaciones en ${clave}, ` +
                `pero existen ${evaluacionesCurso.length}.`
            );
        }

        // Rendimiento base individual.
        const numeroEstudiante = Number(
            estudiante.estudiante_id.replace('EST', '')
        );

        let rendimientoBase =
            4.8 + (numeroEstudiante % 13) * 0.11;

        if (perfil === 'alto') {
            rendimientoBase = 6.3;
        }

        for (const evaluacion of evaluacionesCurso) {

            let nota = rendimientoBase;

            // Variación entre evaluaciones.
            nota += (aleatorio() - 0.5) * 1.0;

            // Dificultades específicas por asignatura.
            if (
                perfil === 'matematica' &&
                evaluacion.asignatura === 'Matemática'
            ) {
                nota -= 1.8;
            }

            if (
                perfil === 'lenguaje' &&
                evaluacion.asignatura ===
                    'Lenguaje y Comunicación'
            ) {
                nota -= 1.8;
            }

            // Descenso progresivo durante 2026.
            if (
                perfil === 'descenso' &&
                matricula.anio === 2026
            ) {
                const mes = new Date(
                    evaluacion.fecha
                ).getUTCMonth() + 1;

                if (mes >= 7) {
                    nota -= 1.0;
                }

                if (mes >= 9) {
                    nota -= 0.8;
                }
            }

            // Recuperación durante 2026.
            if (
                perfil === 'recuperacion' &&
                matricula.anio === 2026
            ) {
                const mes = new Date(
                    evaluacion.fecha
                ).getUTCMonth() + 1;

                if (mes <= 4) {
                    nota -= 1.5;
                } else if (mes >= 9) {
                    nota += 0.5;
                }
            }

            // Mantener la escala chilena de 1,0 a 7,0.
            nota = Math.max(1.0, Math.min(7.0, nota));

            nota = Math.round(nota * 10) / 10;

            calificaciones.push({
                calificacion_id:
                    `SIMCAL${String(correlativo).padStart(7, '0')}`,

                estudiante_id: matricula.estudiante_id,
                evaluacion_id: evaluacion.evaluacion_id,
                nota,
                anio: matricula.anio,
                curso: matricula.curso,
                asignatura: evaluacion.asignatura,
                perfil_academico: perfil
            });

            correlativo++;
        }
    }

    // Validar duplicados y rangos de notas.
    const combinaciones = new Set();

    for (const calificacion of calificaciones) {

        const clave =
            `${calificacion.estudiante_id}|` +
            `${calificacion.evaluacion_id}`;

        if (combinaciones.has(clave)) {
            throw new Error(
                `Calificación duplicada: ${clave}`
            );
        }

        combinaciones.add(clave);

        if (
            !Number.isFinite(calificacion.nota) ||
            calificacion.nota < 1.0 ||
            calificacion.nota > 7.0
        ) {
            throw new Error(
                `Nota fuera de rango: ${clave}`
            );
        }
    }

    return calificaciones;
}


function generarAsistencia(estudiantes, matriculas) {

    const asistencias = [];
    const perfilesAsistencia = new Map();

    const estudiantePorId = new Map(
        estudiantes.map(estudiante => [
            estudiante.estudiante_id,
            estudiante
        ])
    );

    // Asignar un perfil de asistencia a cada estudiante.
    // Se utiliza un cálculo independiente del perfil académico.
    for (const estudiante of estudiantes) {

        const numero = Number(
            estudiante.estudiante_id.replace('EST', '')
        );

        const selector = (numero * 17 + 11) % 20;

        let perfil = 'regular';

        if (selector < 3) {
            perfil = 'inasistencia_persistente';
        } else if (selector < 5) {
            perfil = 'deterioro';
        } else if (selector < 7) {
            perfil = 'recuperacion';
        }

        estudiante.perfil_asistencia = perfil;

        perfilesAsistencia.set(
            estudiante.estudiante_id,
            perfil
        );
    }

    // Cantidad estimada de días lectivos por mes.
    // Son datos sintéticos, no un calendario oficial MINEDUC.
    const DIAS_CLASE = {
        3: 21,
        4: 20,
        5: 21,
        6: 20,
        7: 15,
        8: 21,
        9: 20,
        10: 21,
        11: 20,
        12: 15
    };

    let correlativo = 1;

    for (const matricula of matriculas) {

        const estudiante = estudiantePorId.get(
            matricula.estudiante_id
        );

        if (!estudiante) {
            throw new Error(
                `Estudiante inexistente: ${matricula.estudiante_id}`
            );
        }

        const perfil = perfilesAsistencia.get(
            matricula.estudiante_id
        );

        const ultimoMes = matricula.anio === 2026
            ? 10
            : 12;

        for (let mes = 3; mes <= ultimoMes; mes++) {

            const diasClase = DIAS_CLASE[mes];

            let porcentajeObjetivo;

            // ------------------------------------------
            // ASISTENCIA REGULAR
            // ------------------------------------------

            if (perfil === 'regular') {

                porcentajeObjetivo =
                    91 + aleatorio() * 8;

            }

            // ------------------------------------------
            // INASISTENCIA PERSISTENTE
            // ------------------------------------------

            else if (
                perfil === 'inasistencia_persistente'
            ) {

                porcentajeObjetivo =
                    67 + aleatorio() * 15;

            }

            // ------------------------------------------
            // DETERIORO PROGRESIVO
            // ------------------------------------------

            else if (perfil === 'deterioro') {

                if (matricula.anio === 2026) {

                    if (mes <= 5) {
                        porcentajeObjetivo =
                            93 + aleatorio() * 5;
                    } else if (mes <= 7) {
                        porcentajeObjetivo =
                            82 + aleatorio() * 8;
                    } else {
                        porcentajeObjetivo =
                            62 + aleatorio() * 14;
                    }

                } else {

                    porcentajeObjetivo =
                        91 + aleatorio() * 7;

                }

            }

            // ------------------------------------------
            // RECUPERACIÓN DE ASISTENCIA
            // ------------------------------------------

            else if (perfil === 'recuperacion') {

                if (matricula.anio === 2026) {

                    if (mes <= 5) {
                        porcentajeObjetivo =
                            65 + aleatorio() * 14;
                    } else if (mes <= 7) {
                        porcentajeObjetivo =
                            80 + aleatorio() * 10;
                    } else {
                        porcentajeObjetivo =
                            94 + aleatorio() * 5;
                    }

                } else {

                    porcentajeObjetivo =
                        86 + aleatorio() * 10;

                }

            }

            // ------------------------------------------
            // CÁLCULO DE DÍAS
            // ------------------------------------------

            const diasPresentes = Math.max(
                0,
                Math.min(
                    diasClase,
                    Math.round(
                        diasClase * porcentajeObjetivo / 100
                    )
                )
            );

            const diasAusentes =
                diasClase - diasPresentes;

            // Una parte de las ausencias se justifica.
            const ausenciasJustificadas =
                diasAusentes === 0
                    ? 0
                    : entero(0, diasAusentes);

            asistencias.push({

                asistencia_id:
                    `SIMASI${String(correlativo).padStart(7, '0')}`,

                estudiante_id: matricula.estudiante_id,

                anio: matricula.anio,

                mes,

                dias_clase: diasClase,

                dias_presentes: diasPresentes,

                dias_ausentes: diasAusentes,

                ausencias_justificadas:
                    ausenciasJustificadas,

                perfil_asistencia: perfil

            });

            correlativo++;
        }
    }

    // ----------------------------------------------
    // VALIDACIONES
    // ----------------------------------------------

    const combinaciones = new Set();

    for (const asistencia of asistencias) {

        const clave =
            `${asistencia.estudiante_id}|` +
            `${asistencia.anio}|${asistencia.mes}`;

        if (combinaciones.has(clave)) {

            throw new Error(
                `Asistencia mensual duplicada: ${clave}`
            );

        }

        combinaciones.add(clave);

        if (
            asistencia.dias_presentes +
            asistencia.dias_ausentes !==
            asistencia.dias_clase
        ) {

            throw new Error(
                `Días inconsistentes: ${clave}`
            );

        }

        if (
            asistencia.ausencias_justificadas >
            asistencia.dias_ausentes
        ) {

            throw new Error(
                `Ausencias justificadas inválidas: ${clave}`
            );

        }
    }

    return asistencias;
}



function generarObservaciones(estudiantes, matriculas) {

    const observaciones = [];

    const estudiantePorId = new Map(
        estudiantes.map(estudiante => [
            estudiante.estudiante_id,
            estudiante
        ])
    );

    const textos = {

        matematica: [
            {
                dimension: 'academica',
                caracter: 'negativa',
                texto: 'Presenta dificultades recurrentes para resolver ejercicios matemáticos de manera autónoma. Requiere apoyo y explicación adicional durante las actividades.'
            },
            {
                dimension: 'academica',
                caracter: 'negativa',
                texto: 'Durante las actividades de Matemática necesita más tiempo para comprender los procedimientos y completar los ejercicios propuestos.'
            }
        ],

        lenguaje: [
            {
                dimension: 'academica',
                caracter: 'negativa',
                texto: 'Presenta dificultades para identificar información relevante en textos y responder preguntas de comprensión lectora.'
            },
            {
                dimension: 'academica',
                caracter: 'negativa',
                texto: 'Requiere acompañamiento para organizar sus ideas y desarrollar respuestas escritas de manera clara.'
            }
        ],

        descenso: [
            {
                dimension: 'academica',
                caracter: 'negativa',
                texto: 'Se observa una disminución progresiva en la entrega de actividades y en el desempeño académico durante el período.'
            },
            {
                dimension: 'participacion',
                caracter: 'negativa',
                texto: 'Durante las últimas semanas ha disminuido su participación en clases y requiere mayor acompañamiento para completar las actividades.'
            }
        ],

        recuperacion: [
            {
                dimension: 'academica',
                caracter: 'positiva',
                texto: 'Se observa una mejora progresiva en el desarrollo de actividades y una mayor autonomía para resolver las tareas.'
            },
            {
                dimension: 'participacion',
                caracter: 'positiva',
                texto: 'Ha incrementado su participación en clases y muestra mayor disposición para solicitar apoyo cuando lo necesita.'
            }
        ],

        alto: [
            {
                dimension: 'academica',
                caracter: 'positiva',
                texto: 'Demuestra autonomía en el desarrollo de las actividades y un desempeño académico destacado.'
            },
            {
                dimension: 'participacion',
                caracter: 'positiva',
                texto: 'Participa activamente en clases, formula preguntas pertinentes y colabora con sus compañeros.'
            }
        ],

        estable: [
            {
                dimension: 'academica',
                caracter: 'neutra',
                texto: 'Mantiene un desempeño acorde con las actividades desarrolladas durante el período.'
            },
            {
                dimension: 'participacion',
                caracter: 'positiva',
                texto: 'Participa regularmente en las actividades y mantiene una disposición favorable hacia el trabajo escolar.'
            }
        ],

        asistencia: [
            {
                dimension: 'participacion',
                caracter: 'negativa',
                texto: 'Las ausencias frecuentes han dificultado la continuidad de algunas actividades escolares. Se recomienda reforzar los contenidos pendientes.'
            },
            {
                dimension: 'academica',
                caracter: 'neutra',
                texto: 'Tras sus ausencias, requiere orientación para retomar las actividades y revisar los contenidos trabajados.'
            }
        ],

        socioemocional: [
            {
                dimension: 'socioemocional',
                caracter: 'neutra',
                texto: 'En algunas actividades grupales prefiere trabajar individualmente. Se continuará observando su participación y disposición.'
            }
        ],

        conductual: [
            {
                dimension: 'conductual',
                caracter: 'neutra',
                texto: 'En ocasiones necesita recordatorios para mantener la atención durante las instrucciones y organizar sus materiales.'
            }
        ]
    };

    let correlativo = 1;

    for (const matricula of matriculas) {

        const estudiante = estudiantePorId.get(
            matricula.estudiante_id
        );

        if (!estudiante) {
            throw new Error(
                `Estudiante inexistente: ${matricula.estudiante_id}`
            );
        }

        const perfilAcademico =
            estudiante.perfil_academico || 'estable';

        const perfilAsistencia =
            estudiante.perfil_asistencia || 'regular';

        // Dos observaciones por matrícula anual.
        // En 2026 se concentran entre mayo y septiembre.
        const fechas = [
            `${matricula.anio}-05-15`,
            `${matricula.anio}-09-18`
        ];

        let observacionesEstudiante = [];

        if (
            perfilAsistencia ===
            'inasistencia_persistente'
        ) {

            observacionesEstudiante = textos.asistencia;

        } else if (
            perfilAsistencia === 'deterioro' &&
            matricula.anio === 2026
        ) {

            observacionesEstudiante = [
                textos.estable[0],
                textos.asistencia[0]
            ];

        } else if (
            perfilAsistencia === 'recuperacion' &&
            matricula.anio === 2026
        ) {

            observacionesEstudiante = [
                textos.asistencia[1],
                textos.recuperacion[1]
            ];

        } else {

            observacionesEstudiante =
                textos[perfilAcademico] ||
                textos.estable;

        }

        // Añadir variedad cualitativa a algunos estudiantes
        // sin atribuir diagnósticos.
        const numero = Number(
            estudiante.estudiante_id.replace('EST', '')
        );

        if (
            perfilAcademico === 'estable' &&
            perfilAsistencia === 'regular'
        ) {

            if (numero % 11 === 0) {

                observacionesEstudiante = [
                    textos.conductual[0],
                    textos.estable[1]
                ];

            } else if (numero % 13 === 0) {

                observacionesEstudiante = [
                    textos.socioemocional[0],
                    textos.estable[0]
                ];

            }
        }

        for (
            let indice = 0;
            indice < fechas.length;
            indice++
        ) {

            const observacion =
                observacionesEstudiante[indice];

            observaciones.push({

                observacion_id:
                    `SIMOBS${String(correlativo).padStart(7, '0')}`,

                estudiante_id:
                    matricula.estudiante_id,

                fecha: fechas[indice],

                dimension: observacion.dimension,

                caracter: observacion.caracter,

                texto: observacion.texto,

                autor_rol: 'Docente'

            });

            correlativo++;
        }
    }

    // --------------------------------------------------
    // VALIDACIONES
    // --------------------------------------------------

    const identificadores = new Set();

    for (const observacion of observaciones) {

        if (identificadores.has(observacion.observacion_id)) {

            throw new Error(
                `Observación duplicada: ${observacion.observacion_id}`
            );

        }

        identificadores.add(observacion.observacion_id);

        if (
            !observacion.texto ||
            !observacion.dimension ||
            !observacion.fecha
        ) {

            throw new Error(
                `Observación incompleta: ${observacion.observacion_id}`
            );

        }
    }

    return observaciones;
}

// --------------------------------------------------
// VALIDACIONES
// --------------------------------------------------

function validarDatos(estudiantes, matriculas) {
    const errores = [];

    if (estudiantes.length !== 318) {
        errores.push(
            `Se esperaban 318 estudiantes nuevos; ` +
            `se generaron ${estudiantes.length}.`
        );
    }

    const identificadores = new Set(
        estudiantes.map(e => e.estudiante_id)
    );

    if (identificadores.size !== estudiantes.length) {
        errores.push('Existen identificadores duplicados.');
    }

    const conteoPerfiles = {};

    for (const estudiante of estudiantes) {
        const perfil = estudiante.perfil_trayectoria;

        conteoPerfiles[perfil] =
            (conteoPerfiles[perfil] || 0) + 1;
    }

    for (const [perfil, cantidad] of Object.entries(
        CASOS_ESPECIALES
    )) {
        const nombrePerfil =
            perfil === 'incorporacion_reciente'
                ? 'incorporacion_reciente'
                : perfil;

        if (conteoPerfiles[nombrePerfil] !== cantidad) {
            errores.push(
                `Cantidad incorrecta para ${perfil}.`
            );
        }
    }

    for (const curso of DISTRIBUCION) {
        const nuevos = estudiantes.filter(
            e => e.curso_actual === curso.nivel
        ).length;

        const total = nuevos + (curso.existentes || 0);

        if (total !== curso.cantidad) {
            errores.push(
                `Distribución incorrecta en ${curso.nivel}.`
            );
        }

        if (total < 25 || total > 30) {
            errores.push(
                `Cantidad fuera de rango en ${curso.nivel}.`
            );
        }
    }

    const clavesMatricula = new Set();

    for (const matricula of matriculas) {
        const clave =
            `${matricula.estudiante_id}-${matricula.anio}`;

        if (clavesMatricula.has(clave)) {
            errores.push(`Matrícula duplicada: ${clave}`);
        }

        clavesMatricula.add(clave);

        if (!identificadores.has(matricula.estudiante_id)) {
            errores.push(
                `Matrícula sin estudiante: ${clave}`
            );
        }
    }

    for (const estudiante of estudiantes) {
        const actual = matriculas.find(
            m =>
                m.estudiante_id === estudiante.estudiante_id &&
                m.anio === ANIO_ACTUAL
        );

        if (!actual) {
            errores.push(
                `Falta matrícula 2026: ${estudiante.estudiante_id}`
            );
        } else if (actual.curso !== estudiante.curso_actual) {
            errores.push(
                `Curso actual inconsistente: ` +
                estudiante.estudiante_id
            );
        }
    }



    // --------------------------------------------------
    // VALIDACIÓN DE TRAYECTORIAS ESCOLARES
    // --------------------------------------------------

    let repitentesValidados = 0;

    for (const estudiante of estudiantes) {

        const historial = matriculas
            .filter(m =>
                m.estudiante_id === estudiante.estudiante_id
            )
            .sort((a, b) => a.anio - b.anio);

        const perfil = estudiante.perfil_trayectoria;

        // Todos deben tener una matrícula vigente en 2026.
        const matriculaActual = historial.find(
            m => m.anio === ANIO_ACTUAL
        );

        if (!matriculaActual) {
            errores.push(
                `Sin matrícula actual: ${estudiante.estudiante_id}`
            );
            continue;
        }

        if (matriculaActual.estado_anio !== undefined &&
            matriculaActual.estado_anio !== 'En curso') {
            errores.push(
                `Estado 2026 incorrecto: ${estudiante.estudiante_id}`
            );
        }

        // Validación especial de repitencia.
        if (perfil === 'repitencia') {

            const matricula2024 = historial.find(
                m => m.anio === 2024
            );

            const matricula2025 = historial.find(
                m => m.anio === 2025
            );

            const matricula2026 = historial.find(
                m => m.anio === 2026
            );

            if (!matricula2024 ||
                !matricula2025 ||
                !matricula2026) {

                errores.push(
                    `Historial incompleto del repitente: ` +
                    estudiante.estudiante_id
                );

                continue;
            }

            const indice2024 = indiceNivel(matricula2024.curso);
            const indice2025 = indiceNivel(matricula2025.curso);
            const indice2026 = indiceNivel(matricula2026.curso);

            if (
                indice2024 !== indice2025 ||
                indice2026 !== indice2025 + 1 ||
                matricula2024.estado_anio !== 'No promovido' ||
                matricula2025.estado_anio !== 'Promovido' ||
                matricula2026.estado_anio !== 'En curso'
            ) {
                errores.push(
                    `Repitencia inconsistente: ` +
                    estudiante.estudiante_id
                );
            } else {
                repitentesValidados++;
            }
        }

        // Incorporaciones recientes: solo matrícula 2026
        // en el establecimiento simulado.
        if (perfil === 'incorporacion_reciente') {
            if (
                historial.length !== 1 ||
                historial[0].anio !== 2026
            ) {
                errores.push(
                    `Incorporación reciente inconsistente: ` +
                    estudiante.estudiante_id
                );
            }
        }

        // Las matrículas deben avanzar cronológicamente.
        for (let i = 1; i < historial.length; i++) {

            const anterior = historial[i - 1];
            const actual = historial[i];

            if (actual.anio <= anterior.anio) {
                errores.push(
                    `Años duplicados o desordenados: ` +
                    estudiante.estudiante_id
                );
            }

            const avance =
                indiceNivel(actual.curso) -
                indiceNivel(anterior.curso);

            const diferenciaAnios =
                actual.anio - anterior.anio;

            if (avance < 0 || avance > diferenciaAnios) {
                errores.push(
                    `Progresión escolar imposible: ` +
                    estudiante.estudiante_id
                );
            }
        }
    }

    if (repitentesValidados !== CASOS_ESPECIALES.repitencia) {
        errores.push(
            `Se esperaban ${CASOS_ESPECIALES.repitencia} ` +
            `repitentes válidos; se encontraron ${repitentesValidados}.`
        );
    }

    return {
        correcto: errores.length === 0,
        errores,
        conteoPerfiles
    };
}

// --------------------------------------------------
// EJECUCIÓN
// --------------------------------------------------





async function main() {

    // --------------------------------------------------
    // 1. ESTUDIANTES Y TRAYECTORIAS
    // --------------------------------------------------

    const estudiantes = generarEstudiantes();

    asignarTrayectorias(estudiantes);

    const matriculas = generarMatriculas(estudiantes);

    // --------------------------------------------------
    // 2. EVALUACIONES
    // --------------------------------------------------

    const evaluaciones = generarEvaluaciones(matriculas);

    const evaluacionesExistentes =
        await consultarEvaluacionesExistentes();

    const resultadoEvaluaciones = combinarEvaluaciones(
        evaluaciones,
        evaluacionesExistentes
    );

    // --------------------------------------------------
    // 3. CALIFICACIONES
    // --------------------------------------------------

    const calificaciones = generarCalificaciones(
        estudiantes,
        matriculas,
        resultadoEvaluaciones.todas
    );

    // --------------------------------------------------
    // 4. ASISTENCIA
    // --------------------------------------------------

    const asistencias = generarAsistencia(
        estudiantes,
        matriculas
    );

    // --------------------------------------------------
    // 5. OBSERVACIONES DOCENTES
    // --------------------------------------------------

    const observaciones = generarObservaciones(
        estudiantes,
        matriculas
    );

    // --------------------------------------------------
    // 6. VALIDACIÓN
    // --------------------------------------------------

    const validacion = validarDatos(
        estudiantes,
        matriculas
    );

    // --------------------------------------------------
    // 7. RESUMEN GENERAL
    // --------------------------------------------------

    console.log('\n====================================');
    console.log('ATEDA - SIMULACIÓN DE ESTUDIANTES');
    console.log('====================================');

    console.log('Estudiantes existentes: 12');
    console.log('Estudiantes nuevos:', estudiantes.length);
    console.log('Total proyectado:', 12 + estudiantes.length);
    console.log('Matrículas nuevas:', matriculas.length);

    // --------------------------------------------------
    // 8. EVALUACIONES
    // --------------------------------------------------

    console.log('\nEvaluaciones:');

    console.log(
        'Evaluaciones existentes en PostgreSQL:',
        evaluacionesExistentes.length
    );

    console.log(
        'Evaluaciones sintéticas planificadas:',
        evaluaciones.length
    );

    console.log(
        'Evaluaciones reutilizadas:',
        resultadoEvaluaciones.reutilizadas.length
    );

    console.log(
        'Evaluaciones nuevas:',
        resultadoEvaluaciones.nuevas.length
    );

    console.log(
        'Evaluaciones principales disponibles:',
        resultadoEvaluaciones.todas.length
    );

    // --------------------------------------------------
    // 9. CALIFICACIONES
    // --------------------------------------------------

    console.log('\nCalificaciones:');

    console.log(
        'Calificaciones nuevas:',
        calificaciones.length
    );

    const perfilesAcademicos = {};

    for (const estudiante of estudiantes) {

        const perfil = estudiante.perfil_academico;

        perfilesAcademicos[perfil] =
            (perfilesAcademicos[perfil] || 0) + 1;
    }

    console.log('\nPerfiles académicos:');

    console.table(perfilesAcademicos);

    const resumenNotas = {};

    for (const calificacion of calificaciones) {

        const perfil = calificacion.perfil_academico;

        if (!resumenNotas[perfil]) {
            resumenNotas[perfil] = {
                cantidad: 0,
                suma: 0
            };
        }

        resumenNotas[perfil].cantidad++;
        resumenNotas[perfil].suma += calificacion.nota;
    }

    console.log('\nPromedios por perfil académico:');

    console.table(
        Object.entries(resumenNotas).map(
            ([perfil, datos]) => ({
                perfil,
                calificaciones: datos.cantidad,
                promedio: Number(
                    (
                        datos.suma / datos.cantidad
                    ).toFixed(2)
                )
            })
        )
    );

    // --------------------------------------------------
    // 10. ASISTENCIA
    // --------------------------------------------------

    console.log('\nAsistencia mensual:');

    console.log(
        'Registros nuevos:',
        asistencias.length
    );

    const perfilesAsistencia = {};

    for (const estudiante of estudiantes) {

        const perfil = estudiante.perfil_asistencia;

        perfilesAsistencia[perfil] =
            (perfilesAsistencia[perfil] || 0) + 1;
    }

    console.log('\nPerfiles de asistencia:');

    console.table(perfilesAsistencia);

    const resumenAsistencia = {};

    for (const asistencia of asistencias) {

        const perfil = asistencia.perfil_asistencia;

        if (!resumenAsistencia[perfil]) {

            resumenAsistencia[perfil] = {
                diasClase: 0,
                diasPresentes: 0
            };

        }

        resumenAsistencia[perfil].diasClase +=
            asistencia.dias_clase;

        resumenAsistencia[perfil].diasPresentes +=
            asistencia.dias_presentes;
    }

    console.log('\nPorcentaje de asistencia por perfil:');

    console.table(
        Object.entries(resumenAsistencia).map(
            ([perfil, datos]) => ({
                perfil,
                porcentaje: Number(
                    (
                        datos.diasPresentes /
                        datos.diasClase * 100
                    ).toFixed(2)
                )
            })
        )
    );

    // --------------------------------------------------
    // 11. OBSERVACIONES DOCENTES
    // --------------------------------------------------

    console.log('\nObservaciones docentes:');

    console.log(
        'Observaciones nuevas:',
        observaciones.length
    );

    const resumenObservaciones = {};

    for (const observacion of observaciones) {

        const dimension = observacion.dimension;

        resumenObservaciones[dimension] =
            (resumenObservaciones[dimension] || 0) + 1;
    }

    console.log('\nObservaciones por dimensión:');

    console.table(resumenObservaciones);

    const resumenCaracter = {};

    for (const observacion of observaciones) {

        const caracter = observacion.caracter;

        resumenCaracter[caracter] =
            (resumenCaracter[caracter] || 0) + 1;
    }

    console.log('\nObservaciones por carácter:');

    console.table(resumenCaracter);

    // --------------------------------------------------
    // 12. TRAYECTORIAS
    // --------------------------------------------------

    console.log('\nTrayectorias:');

    console.table(validacion.conteoPerfiles);

    // --------------------------------------------------
    // 13. DISTRIBUCIÓN POR CURSO
    // --------------------------------------------------

    console.log('\nDistribución por curso:');

    console.table(
        DISTRIBUCION.map(curso => ({
            curso: curso.nivel,
            seccion: 'A',
            estudiantes: curso.cantidad
        }))
    );

    // --------------------------------------------------
    // 14. RESULTADO FINAL
    // --------------------------------------------------

    console.log('\nValidación:');

    if (!validacion.correcto) {

        console.error('ERROR: Datos inconsistentes.');

        console.error(validacion.errores);

        process.exitCode = 1;

        return;
    }

    console.log('OK: Datos generados correctamente.');
    console.log('No se realizaron cambios en PostgreSQL.');
}





async function consultarEvaluacionesExistentes() {
    const resultado = await pool.query(`
        SELECT
            evaluacion_id,
            anio,
            curso,
            asignatura,
            fecha,
            tipo,
            titulo
        FROM evaluaciones
        ORDER BY anio, curso, asignatura, fecha
    `);

    return resultado.rows;
}


function combinarEvaluaciones(planificadas, existentes) {

    const gruposExistentes = new Map();

    // Agrupar las evaluaciones existentes.
    for (const evaluacion of existentes) {

        const clave = [
            evaluacion.anio,
            evaluacion.curso,
            evaluacion.asignatura
        ].join('|');

        if (!gruposExistentes.has(clave)) {
            gruposExistentes.set(clave, []);
        }

        gruposExistentes.get(clave).push(evaluacion);
    }

    const gruposPlanificados = new Map();

    // Agrupar las evaluaciones sintéticas.
    for (const evaluacion of planificadas) {

        const clave = [
            evaluacion.anio,
            evaluacion.curso,
            evaluacion.asignatura
        ].join('|');

        if (!gruposPlanificados.has(clave)) {
            gruposPlanificados.set(clave, []);
        }

        gruposPlanificados.get(clave).push(evaluacion);
    }

    const reutilizadas = [];
    const nuevas = [];
    const todas = [];

    for (const [clave, grupo] of gruposPlanificados) {

        const disponibles = (
            gruposExistentes.get(clave) || []
        ).sort((a, b) =>
            String(a.fecha).localeCompare(String(b.fecha))
        );

        for (let i = 0; i < grupo.length; i++) {

            if (i < disponibles.length) {

                reutilizadas.push(disponibles[i]);
                todas.push(disponibles[i]);

            } else {

                nuevas.push(grupo[i]);
                todas.push(grupo[i]);
            }
        }
    }

    return {
        reutilizadas,
        nuevas,
        todas
    };
}



if (require.main === module) {
    main()
        .catch(error => {
            console.error('Error:', error.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}

module.exports = {
    generarEstudiantes,
    asignarTrayectorias,
    generarMatriculas,
    generarEvaluaciones,
    combinarEvaluaciones,
    generarCalificaciones,
    generarAsistencia,
    generarObservaciones,
    validarDatos
};
