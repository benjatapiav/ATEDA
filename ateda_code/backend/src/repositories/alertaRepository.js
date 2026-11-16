
const pool = require('../config/database');

// ==================================================
// AZ-01: CONSULTAR CALIFICACIONES INFERIORES A 3.0
// ==================================================


 // ==================================================
 // AZ-01: CALIFICACIÓN INFERIOR A 3.0
 // ASIGNATURAS TRONCALES DEL AÑO ESCOLAR ACTUAL
 // ==================================================

const buscarCalificacionesCriticas = async () => {

    const consulta = `
        SELECT
            c.calificacion_id,
            c.estudiante_id,
            c.nota,
            e.evaluacion_id,
            e.fecha,
            a.nombre AS asignatura

        FROM calificaciones AS c

        INNER JOIN evaluaciones AS e
            ON c.evaluacion_id = e.evaluacion_id

        INNER JOIN asignaturas AS a
            ON e.asignatura_id = a.asignatura_id

        WHERE c.nota < 3.0

            -- Solo el año escolar actual
            AND e.anio::integer =
                EXTRACT(YEAR FROM CURRENT_DATE)::integer

            -- Solo asignaturas troncales
            AND (
                a.nombre ILIKE 'Matemática%'
                OR a.nombre ILIKE 'Lenguaje%'
                OR a.nombre ILIKE 'Historia%'
                OR a.nombre ILIKE 'Ciencias Naturales%'
            )

        ORDER BY
            e.fecha ASC,
            c.estudiante_id ASC
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};


// ==================================================
// AZ-02, AZ-03 Y AZ-04: HISTORIAL DE TRONCALES
// ==================================================

const obtenerHistorialAcademico = async () => {

    const consulta = `
        SELECT
            c.calificacion_id,
            c.estudiante_id,
            c.nota,
            e.evaluacion_id,
            e.fecha,
            e.asignatura_id,
            a.nombre AS asignatura
        FROM calificaciones AS c
        INNER JOIN evaluaciones AS e
            ON c.evaluacion_id = e.evaluacion_id
        INNER JOIN asignaturas AS a
            ON e.asignatura_id = a.asignatura_id
        WHERE
            a.nombre ILIKE 'Matemática%'
            OR a.nombre ILIKE 'Lenguaje%'
            OR a.nombre ILIKE 'Historia%'
            OR a.nombre ILIKE 'Ciencias Naturales%'
        ORDER BY
            c.estudiante_id,
            e.asignatura_id,
            e.fecha,
            e.evaluacion_id
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};

// ==================================================
// AZ-05 Y AZ-06: CONSULTAR NOTAS POR TIPO DE ASIGNATURA
// ==================================================

const obtenerCalificacionesPorTipo = async () => {

    const consulta = `
        SELECT
            c.calificacion_id,
            c.estudiante_id,
            c.nota,
            e.evaluacion_id,
            e.fecha,
            e.asignatura_id,
            a.nombre AS asignatura,
            CASE
                WHEN a.nombre ILIKE 'Matemática%'
                  OR a.nombre ILIKE 'Lenguaje%'
                  OR a.nombre ILIKE 'Historia%'
                  OR a.nombre ILIKE 'Ciencias Naturales%'
                THEN 'Troncal'
                ELSE 'No troncal'
            END AS clasificacion
        FROM calificaciones AS c
        INNER JOIN evaluaciones AS e
            ON c.evaluacion_id = e.evaluacion_id
        INNER JOIN asignaturas AS a
            ON e.asignatura_id = a.asignatura_id
        WHERE c.nota < 3.5
        ORDER BY
            c.estudiante_id,
            e.fecha,
            e.evaluacion_id
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};


 // ==================================================
 // AZ-07: ASISTENCIA MENSUAL INFERIOR AL 85 %
 // EVALUAR SOLO EL AÑO ESCOLAR ACTUAL
 // Y MESES FINALIZADOS
 // ==================================================

const obtenerAsistenciasBajas = async () => {

    const consulta = `
        SELECT
            asistencia_id,
            estudiante_id,
            anio,
            mes,
            dias_clase,
            dias_presentes,
            ROUND(
                dias_presentes * 100.0 / NULLIF(dias_clase, 0),
                2
            ) AS porcentaje_asistencia

        FROM asistencia_mensual

        WHERE dias_clase > 0

            -- Asistencia inferior al 85 %
            AND dias_presentes * 100.0 / dias_clase < 85

            -- Solo el año escolar actual
            AND anio::integer = EXTRACT(YEAR FROM CURRENT_DATE)::integer

            -- Solo meses finalizados
            AND MAKE_DATE(anio::integer, mes::integer, 1)
                < DATE_TRUNC('month', CURRENT_DATE)::date

        ORDER BY
            anio,
            mes,
            estudiante_id
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};


// ==================================================
// AZ-08: CONSULTAR OBSERVACIONES DOCENTES
// ==================================================


const obtenerObservacionesDocentes = async (anioEscolar) => {

    // ==================================================
    // OBTENER OBSERVACIONES DEL AÑO ESCOLAR
    // ==================================================

    const consulta = `
        SELECT
            observacion_id,
            estudiante_id,
            fecha,
            dimension,
            caracter,
            texto
        FROM observaciones
        WHERE fecha >= make_date($1, 1, 1)
          AND fecha < make_date($1 + 1, 1, 1)
        ORDER BY
            estudiante_id,
            fecha,
            observacion_id
    `;

    const resultado = await pool.query(consulta, [anioEscolar]);

    return resultado.rows;
};


// ==================================================
// REGISTRAR ALERTA GENERAL DE UN ESTUDIANTE
// ==================================================


const registrarAlertaGeneral = async (
    estudianteId,
    motivo,
    nivel,
    cliente = pool
) => {

    const niveles = {
        AZUL: 1,
        AMARILLO: 2,
        NARANJA: 3,
        ROJO: 4
    };

    if (!niveles[nivel]) {
        throw new Error(`Nivel de alerta no válido: ${nivel}`);
    }

    // ==================================================
    // BUSCAR ALERTA ACTIVA
    // ==================================================

    const consultaExistente = `
        SELECT
            alerta_id,
            estudiante_id,
            nivel,
            estado
        FROM alertas
        WHERE estudiante_id = $1
          AND estado <> 'CERRADO'
        FOR UPDATE
    `;

    const existente = await cliente.query(
        consultaExistente,
        [estudianteId]
    );

    if (existente.rows.length > 0) {

        const alerta = existente.rows[0];

        // Escalar solamente si aumenta la gravedad.
        if (niveles[nivel] > niveles[alerta.nivel]) {

            const resultado = await cliente.query(
                `
                UPDATE alertas
                SET nivel = $1
                WHERE alerta_id = $2
                RETURNING
                    alerta_id,
                    estudiante_id,
                    nivel,
                    estado
                `,
                [nivel, alerta.alerta_id]
            );

            return {
                ...resultado.rows[0],
                creada: false,
                escalada: true
            };
        }

        return {
            ...alerta,
            creada: false,
            escalada: false
        };
    }

    // ==================================================
    // CREAR ALERTA CON SU NIVEL REAL
    // ==================================================

    const consultaInsertar = `
        INSERT INTO alertas (
            estudiante_id,
            nivel,
            estado,
            motivo
        )
        VALUES ($1, $2, 'PENDIENTE', $3)

        ON CONFLICT (estudiante_id)
        WHERE estado <> 'CERRADO'
        DO NOTHING

        RETURNING
            alerta_id,
            estudiante_id,
            nivel,
            estado
    `;

    const resultado = await cliente.query(
        consultaInsertar,
        [estudianteId, nivel, motivo]
    );

    if (resultado.rows.length > 0) {
        return {
            ...resultado.rows[0],
            creada: true,
            escalada: false
        };
    }

    // Otro proceso pudo crear una alerta simultáneamente.
    // Recuperarla y escalarla si corresponde.
    const recuperada = await cliente.query(
        consultaExistente,
        [estudianteId]
    );

    if (recuperada.rows.length > 0) {

        const alerta = recuperada.rows[0];

        if (niveles[nivel] > niveles[alerta.nivel]) {

            const actualizada = await cliente.query(
                `
                UPDATE alertas
                SET nivel = $1
                WHERE alerta_id = $2
                RETURNING
                    alerta_id,
                    estudiante_id,
                    nivel,
                    estado
                `,
                [nivel, alerta.alerta_id]
            );

            return {
                ...actualizada.rows[0],
                creada: false,
                escalada: true
            };
        }

        return {
            ...alerta,
            creada: false,
            escalada: false
        };
    }

    throw new Error(
        `No fue posible registrar o recuperar la alerta de ${estudianteId}`
    );
};


// ==================================================
// REGISTRAR EVIDENCIA ASOCIADA A UNA ALERTA
// ==================================================

const registrarEvidenciaAlerta = async (
    alertaId,
    regla,
    tipoEvidencia,
    evidenciaId,
    cliente = pool
) => {

    const consulta = `
        INSERT INTO alerta_evidencia (
            alerta_id,
            regla,
            tipo_evidencia,
            evidencia_id
        )
        VALUES ($1, $2, $3, $4)

        ON CONFLICT (
            alerta_id,
            regla,
            tipo_evidencia,
            evidencia_id
        )
        DO NOTHING

        RETURNING alerta_evidencia_id
    `;

    const resultado = await cliente.query(consulta, [
        alertaId,
        regla,
        tipoEvidencia,
        evidenciaId
    ]);

    return resultado.rows[0] || null;
};


// ==================================================
// OBTENER EVIDENCIAS REGISTRADAS DE UN ESTUDIANTE
// ==================================================

const obtenerEvidenciasRegistradas = async (
    estudianteId,
    cliente = pool
) => {

    const consulta = `
        SELECT
            ae.alerta_evidencia_id,
            ae.alerta_id,
            ae.regla,
            ae.tipo_evidencia,
            ae.evidencia_id,
            a.estado,
            a.fecha_cierre
        FROM alerta_evidencia AS ae
        INNER JOIN alertas AS a
            ON a.alerta_id = ae.alerta_id
        WHERE a.estudiante_id = $1
        ORDER BY
            ae.alerta_id,
            ae.regla,
            ae.evidencia_id
    `;

    const resultado = await cliente.query(
        consulta,
        [estudianteId]
    );

    return resultado.rows;
};



 // ==================================================
 // HU-015 - OBTENER EVIDENCIAS DE UNA ALERTA ESPECÍFICA
 // ==================================================

const obtenerEvidenciasPorAlerta = async (
    alertaId,
    estudianteId,
    cliente = pool
) => {

    const consulta = `
        SELECT
            ae.alerta_evidencia_id,
            ae.alerta_id,
            ae.regla,
            ae.tipo_evidencia,
            ae.evidencia_id,
            a.estado,
            a.fecha_cierre
        FROM alerta_evidencia AS ae
        INNER JOIN alertas AS a
            ON a.alerta_id = ae.alerta_id
        WHERE a.alerta_id = $1
          AND a.estudiante_id = $2
        ORDER BY
            ae.regla,
            ae.evidencia_id
    `;

    const resultado = await cliente.query(
        consulta,
        [alertaId, estudianteId]
    );

    return resultado.rows;
};



// ==================================================
// HU-015 - OBTENER EVIDENCIAS DETALLADAS DE UNA ALERTA
// ==================================================

const obtenerEvidenciasDetalladasPorAlerta = async (
    alertaId,
    estudianteId,
    cliente = pool
) => {

    const consulta = `
        SELECT
            ae.alerta_evidencia_id,
            ae.alerta_id,
            ae.regla,
            ae.tipo_evidencia,
            ae.evidencia_id,

            CASE
                WHEN ae.tipo_evidencia = 'CALIFICACION'
                THEN jsonb_build_object(
                    'calificacion_id', c.calificacion_id,
                    'nota', c.nota,
                    'evaluacion_id', ec.evaluacion_id,
                    'fecha', ec.fecha,
                    'titulo', ec.titulo,
                    'tipo_evaluacion', ec.tipo,
                    'asignatura', ac.nombre
                )

                WHEN ae.tipo_evidencia = 'EVALUACION'
                THEN jsonb_build_object(
                    'evaluacion_id', ev.evaluacion_id,
                    'fecha', ev.fecha,
                    'titulo', ev.titulo,
                    'tipo_evaluacion', ev.tipo,
                    'asignatura', av.nombre
                )

                WHEN ae.tipo_evidencia = 'ASISTENCIA'
                THEN jsonb_build_object(
                    'asistencia_id', am.asistencia_id,
                    'anio', am.anio,
                    'mes', am.mes,
                    'dias_clase', am.dias_clase,
                    'dias_presentes', am.dias_presentes,
                    'dias_ausentes', am.dias_ausentes,
                    'ausencias_justificadas',
                        am.ausencias_justificadas,
                    'porcentaje_asistencia',
                        ROUND(
                            am.dias_presentes * 100.0 /
                            NULLIF(am.dias_clase, 0),
                            2
                        )
                )

                WHEN ae.tipo_evidencia = 'OBSERVACION'
                THEN jsonb_build_object(
                    'observacion_id', od.observacion_id,
                    'fecha', od.fecha,
                    'dimension', od.dimension,
                    'caracter', od.caracter,
                    'texto', od.texto
                )

                ELSE NULL
            END AS detalle

        FROM alerta_evidencia AS ae

        INNER JOIN alertas AS al
            ON al.alerta_id = ae.alerta_id

        LEFT JOIN calificaciones AS c
            ON ae.tipo_evidencia = 'CALIFICACION'
            AND c.calificacion_id::text = ae.evidencia_id
            AND c.estudiante_id = al.estudiante_id

        LEFT JOIN evaluaciones AS ec
            ON ec.evaluacion_id = c.evaluacion_id

        LEFT JOIN asignaturas AS ac
            ON ac.asignatura_id = ec.asignatura_id

        LEFT JOIN evaluaciones AS ev
            ON ae.tipo_evidencia = 'EVALUACION'
            AND ev.evaluacion_id::text = ae.evidencia_id
            AND EXISTS (
                SELECT 1
                FROM calificaciones AS ce
                WHERE ce.evaluacion_id = ev.evaluacion_id
                  AND ce.estudiante_id = al.estudiante_id
            )

        LEFT JOIN asignaturas AS av
            ON av.asignatura_id = ev.asignatura_id

        LEFT JOIN asistencia_mensual AS am
            ON ae.tipo_evidencia = 'ASISTENCIA'
            AND am.asistencia_id::text = ae.evidencia_id
            AND am.estudiante_id = al.estudiante_id

        LEFT JOIN observaciones AS od
            ON ae.tipo_evidencia = 'OBSERVACION'
            AND od.observacion_id::text = ae.evidencia_id
            AND od.estudiante_id = al.estudiante_id

        WHERE al.alerta_id = $1
          AND al.estudiante_id = $2

        ORDER BY
            ae.regla,
            ae.tipo_evidencia,
            ae.evidencia_id
    `;

    const resultado = await cliente.query(
        consulta,
        [alertaId, estudianteId]
    );

    return resultado.rows.map((evidencia) => {

        const {
            detalle,
            ...datosEvidencia
        } = evidencia;

        return {
            ...datosEvidencia,
            detalle: detalle &&
                Object.values(detalle).some(
                    valor => valor !== null
                )
                    ? detalle
                    : null
        };

    });
};

// ==================================================
// INICIAR SEGUIMIENTO DE UNA ALERTA
// ==================================================

const iniciarSeguimiento = async (alertaId, usuarioId) => {

    const consulta = `
        UPDATE alertas
        SET
            estado = 'EN SEGUIMIENTO',
            usuario_responsable_id = $2,
            fecha_inicio_seguimiento = CURRENT_TIMESTAMP
        WHERE alerta_id = $1
          AND estado = 'PENDIENTE'
        RETURNING
            alerta_id,
            estudiante_id,
            nivel,
            estado,
            usuario_responsable_id,
            fecha_inicio_seguimiento
    `;

    const resultado = await pool.query(consulta, [
        alertaId,
        usuarioId
    ]);

    return resultado.rows[0] || null;
};


// ==================================================
// CERRAR CASO DE UNA ALERTA
// ==================================================

const cerrarCaso = async (alertaId, usuarioId, motivoCierre, observacionCierre) => {

    const consulta = `
        UPDATE alertas
        SET
            estado = 'CERRADO',
            motivo_cierre = $3,
            observacion_cierre = $4,
            fecha_cierre = CURRENT_TIMESTAMP,
            usuario_responsable_id = $2
        WHERE alerta_id = $1
          AND estado = 'EN SEGUIMIENTO'
        RETURNING
            alerta_id,
            estudiante_id,
            nivel,
            estado,
            motivo_cierre,
            observacion_cierre,
            fecha_cierre,
            usuario_responsable_id
    `;

    const resultado = await pool.query(consulta, [
        alertaId,
        usuarioId,
        motivoCierre,
        observacionCierre
    ]);

    return resultado.rows[0] || null;
};


// ==================================================
// REGISTRAR INTERVENCIÓN DE SEGUIMIENTO
// ==================================================


const registrarIntervencion = async (
    alertaId,
    usuarioId,
    accion,
    resultado,
    clasificacionResultado
) => {

    const consulta = `
        INSERT INTO seguimientos (
            seguimiento_id,
            estudiante_id,
            fecha,
            responsable_rol,
            accion,
            resultado,
            estado_caso,
            usuario_id,
            alerta_id,
            clasificacion_resultado
        )
        SELECT
            'SEG2026' || LPAD(
                nextval('seguimientos_id_seq')::TEXT,
                3,
                '0'
            ),
            a.estudiante_id,
            CURRENT_DATE,
            r.nombre,
            $3,
            $4,
            a.estado,
            u.usuario_id,
            a.alerta_id,
            $5
        FROM alertas AS a
        INNER JOIN usuarios AS u
            ON u.usuario_id = $2
        INNER JOIN roles AS r
            ON r.rol_id = u.rol_id
        WHERE a.alerta_id = $1
          AND a.estado = 'EN SEGUIMIENTO'
          AND u.activo = TRUE
        RETURNING
            seguimiento_id,
            estudiante_id,
            fecha,
            responsable_rol,
            accion,
            resultado,
            estado_caso,
            usuario_id,
            alerta_id,
            clasificacion_resultado
    `;

    const resultadoConsulta = await pool.query(consulta, [
        alertaId,
        usuarioId,
        accion,
        resultado,
        clasificacionResultado
    ]);

    return resultadoConsulta.rows[0] || null;
};


// ==================================================
// OBTENER HISTORIAL DE SEGUIMIENTO DE UN ESTUDIANTE
// ==================================================


const obtenerHistorialSeguimiento = async (estudianteId) => {

    const consulta = `
        SELECT
            s.seguimiento_id,
            s.estudiante_id,
            s.fecha,
            s.responsable_rol,
            s.accion,
            s.resultado,
            s.clasificacion_resultado,
            s.estado_caso,
            s.usuario_id,
            u.nombre AS profesional,
            s.alerta_id
        FROM seguimientos AS s
        LEFT JOIN usuarios AS u
            ON u.usuario_id = s.usuario_id
        WHERE s.estudiante_id = $1
        ORDER BY
            s.fecha DESC,
            s.seguimiento_id DESC
    `;

    const resultado = await pool.query(consulta, [estudianteId]);

    return resultado.rows;
};



// ==================================================
// OBTENER RESUMEN DE ALERTAS ACTIVAS POR NIVEL
// ==================================================

const obtenerResumenAlertas = async () => {

    const consulta = `
        SELECT
            nivel,
            COUNT(*)::INTEGER AS total
        FROM alertas
        WHERE estado <> 'CERRADO'
        GROUP BY nivel
        ORDER BY
            CASE nivel
                WHEN 'AZUL' THEN 1
                WHEN 'AMARILLO' THEN 2
                WHEN 'NARANJA' THEN 3
                WHEN 'ROJO' THEN 4
            END
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};



// ==================================================
// OBTENER ESTUDIANTES CON ALERTAS ACTIVAS
// ==================================================

const obtenerEstudiantesConAlertas = async () => {

    const consulta = `
        SELECT
            a.alerta_id,
            e.estudiante_id,
            e.nombres,
            e.apellido_paterno,
            e.apellido_materno,
            m.curso,
            m.seccion,
            m.anio,
            a.nivel,
            a.estado,
            a.motivo

        FROM alertas AS a

        INNER JOIN estudiantes AS e
            ON a.estudiante_id = e.estudiante_id

        LEFT JOIN LATERAL (
            SELECT
                curso,
                seccion,
                anio
            FROM matriculas
            WHERE estudiante_id = e.estudiante_id
            ORDER BY anio DESC, matricula_id DESC
            LIMIT 1
        ) AS m ON TRUE

        WHERE a.estado <> 'CERRADO'

        ORDER BY
            CASE a.nivel
                WHEN 'ROJO' THEN 1
                WHEN 'NARANJA' THEN 2
                WHEN 'AMARILLO' THEN 3
                WHEN 'AZUL' THEN 4
            END,
            e.apellido_paterno,
            e.nombres
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};


 // ==================================================
 // OBTENER TODOS LOS ESTUDIANTES
 // ==================================================

const obtenerTodosLosEstudiantes = async () => {

    const consulta = `
        SELECT
            e.estudiante_id,
            e.nombres,
            e.apellido_paterno,
            e.apellido_materno,
            m.curso,
            m.seccion,
            m.anio,
            a.alerta_id,
            a.nivel,
            a.estado,
            a.motivo

        FROM estudiantes AS e

        LEFT JOIN LATERAL (
            SELECT
                curso,
                seccion,
                anio
            FROM matriculas
            WHERE estudiante_id = e.estudiante_id
            ORDER BY anio DESC, matricula_id DESC
            LIMIT 1
        ) AS m ON TRUE

        LEFT JOIN alertas AS a
            ON a.estudiante_id = e.estudiante_id
            AND a.estado <> 'CERRADO'

        ORDER BY
            CASE a.nivel
                WHEN 'ROJO' THEN 1
                WHEN 'NARANJA' THEN 2
                WHEN 'AMARILLO' THEN 3
                WHEN 'AZUL' THEN 4
                ELSE 5
            END,
            e.apellido_paterno,
            e.apellido_materno,
            e.nombres
    `;

    const resultado = await pool.query(consulta);

    return resultado.rows;
};


// ==================================================
// OBTENER FICHA DE UN ESTUDIANTE
// ==================================================

const obtenerFichaEstudiante = async (estudianteId) => {

    const consulta = `
        SELECT
            e.estudiante_id,
            e.nombres,
            e.apellido_paterno,
            e.apellido_materno,
            e.fecha_nacimiento,
            m.curso,
            m.seccion,
            m.anio,
            a.alerta_id,
            a.nivel,
            a.estado,
            a.motivo

        FROM estudiantes AS e

        LEFT JOIN LATERAL (
            SELECT
                curso,
                seccion,
                anio
            FROM matriculas
            WHERE estudiante_id = e.estudiante_id
            ORDER BY anio DESC, matricula_id DESC
            LIMIT 1
        ) AS m ON TRUE

        LEFT JOIN alertas AS a
            ON a.estudiante_id = e.estudiante_id
            AND a.estado <> 'CERRADO'

        WHERE e.estudiante_id = $1
    `;

    const resultado = await pool.query(consulta, [estudianteId]);

    return resultado.rows[0] || null;
};

// ==================================================
// OBTENER HISTORIAL DE ALERTAS DE UN ESTUDIANTE
// ==================================================

const obtenerHistorialAlertas = async (estudianteId) => {

    const consulta = `
        SELECT
            a.alerta_id,
            a.estudiante_id,
            a.nivel,
            a.estado,
            a.motivo,
            a.usuario_responsable_id,
            a.fecha_inicio_seguimiento,
            a.motivo_cierre,
            a.observacion_cierre,
            a.fecha_cierre
        FROM alertas AS a
        WHERE a.estudiante_id = $1
        ORDER BY
            a.alerta_id DESC
    `;

    const resultado = await pool.query(
        consulta,
        [estudianteId]
    );

    return resultado.rows;
};


 // ==================================================
 // OBTENER HISTORIAL DE NIVELES DE ALERTA
 // HU-018: HISTORIAL Y EVOLUCIÓN
 // ==================================================

const obtenerHistorialNivelesAlerta = async (estudianteId) => {

    const consulta = `
        SELECT
            h.historial_id,
            h.alerta_id,
            a.estudiante_id,
            h.nivel_anterior,
            h.nivel_nuevo,
            h.fecha_cambio
        FROM public.historial_niveles_alerta AS h
        INNER JOIN public.alertas AS a
            ON a.alerta_id = h.alerta_id
        WHERE a.estudiante_id = $1
        ORDER BY
            h.fecha_cambio DESC,
            h.historial_id DESC
    `;

    const resultado = await pool.query(
        consulta,
        [estudianteId]
    );

    return resultado.rows;
};


// ==================================================
// OBTENER ANTECEDENTES ESCOLARES DE UN ESTUDIANTE
// ==================================================

const obtenerAntecedentesEscolares = async (estudianteId) => {

    // ==================================================
    // CONSULTAR TRAYECTORIA ESCOLAR
    // ==================================================

    const consultaMatriculas = `
        SELECT
            matricula_id,
            anio,
            curso,
            seccion,
            estado_anio,
            observacion
        FROM matriculas
        WHERE estudiante_id = $1
        ORDER BY anio DESC, matricula_id DESC
    `;

    // ==================================================
    // CONSULTAR CALIFICACIONES
    // ==================================================

    const consultaCalificaciones = `
        SELECT
            c.calificacion_id,
            e.evaluacion_id,
            e.anio,
            e.fecha,
            e.titulo,
            e.tipo,
            a.nombre AS asignatura,
            c.nota
        FROM calificaciones AS c
        INNER JOIN evaluaciones AS e
            ON e.evaluacion_id = c.evaluacion_id
        INNER JOIN asignaturas AS a
            ON a.asignatura_id = e.asignatura_id
        WHERE c.estudiante_id = $1
        ORDER BY
            e.anio DESC,
            a.nombre ASC,
            e.fecha DESC,
            e.evaluacion_id DESC
    `;

    // ==================================================
    // CONSULTAR ASISTENCIA MENSUAL
    // ==================================================

    const consultaAsistencia = `
        SELECT
            asistencia_id,
            anio,
            mes,
            dias_clase,
            dias_presentes,
            dias_ausentes,
            ausencias_justificadas,
            ROUND(
                dias_presentes * 100.0 / NULLIF(dias_clase, 0),
                2
            ) AS porcentaje_asistencia
        FROM asistencia_mensual
        WHERE estudiante_id = $1
        ORDER BY anio DESC, mes DESC
    `;

    // ==================================================
    // CONSULTAR OBSERVACIONES DOCENTES
    // ==================================================

    const consultaObservaciones = `
        SELECT
            observacion_id,
            fecha,
            dimension,
            caracter,
            texto,
            autor_rol
        FROM observaciones
        WHERE estudiante_id = $1
        ORDER BY fecha DESC, observacion_id DESC
    `;

    // ==================================================
    // EJECUTAR CONSULTAS
    // ==================================================

    const [
        resultadoMatriculas,
        resultadoCalificaciones,
        resultadoAsistencia,
        resultadoObservaciones
    ] = await Promise.all([
        pool.query(consultaMatriculas, [estudianteId]),
        pool.query(consultaCalificaciones, [estudianteId]),
        pool.query(consultaAsistencia, [estudianteId]),
        pool.query(consultaObservaciones, [estudianteId])
    ]);

    // ==================================================
    // DEVOLVER ANTECEDENTES
    // ==================================================

    return {
        estudiante_id: estudianteId,
        matriculas: resultadoMatriculas.rows,
        calificaciones: resultadoCalificaciones.rows,
        asistencia: resultadoAsistencia.rows,
        observaciones: resultadoObservaciones.rows
    };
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
    // GENERAR IDENTIFICADOR ÚNICO
    // ==================================================

    const { randomUUID } = require('crypto');

    const observacionId =
    `OBS${randomUUID().replace(/-/g, '').slice(0, 27)}`;

    // ==================================================
    // REGISTRAR OBSERVACIÓN EN POSTGRESQL
    // ==================================================

    const consulta = `
        INSERT INTO public.observaciones (
            observacion_id,
            estudiante_id,
            fecha,
            dimension,
            caracter,
            texto,
            autor_rol,
            usuario_id
        )
        VALUES (
            $1,
            $2,
            CURRENT_DATE,
            $3,
            $4,
            $5,
            'Docente',
            $6
        )
        RETURNING
            observacion_id,
            estudiante_id,
            fecha,
            dimension,
            caracter,
            texto,
            autor_rol,
            usuario_id
    `;

    const valores = [
        observacionId,
        estudianteId,
        dimension,
        caracter,
        texto,
        usuarioId
    ];

    const resultado = await pool.query(
        consulta,
        valores
    );

    return resultado.rows[0];
};


// ==================================================
// EXPORTAR FUNCIONES
// ==================================================

module.exports = {
    buscarCalificacionesCriticas,
    obtenerHistorialAcademico,
    obtenerCalificacionesPorTipo,
    obtenerAsistenciasBajas,
    obtenerObservacionesDocentes,
    registrarAlertaGeneral,
    registrarEvidenciaAlerta,
    obtenerEvidenciasRegistradas,
    obtenerEvidenciasPorAlerta,
    obtenerEvidenciasDetalladasPorAlerta,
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