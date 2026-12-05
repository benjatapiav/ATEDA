
-- ============================================================
-- ATEDA
-- Archivo: cargarEscenariosAlertas.sql
-- ============================================================
-- Objetivo:
-- Incorporar datos académicos sintéticos para comprobar:
--
-- AZ-02: Caída de rendimiento académico.
-- AZ-05: Bajo rendimiento combinado.
-- AZ-06: Bajo rendimiento en asignaturas no troncales.
-- AZ-09: Tendencia descendente de calificaciones.
--
-- Base de datos: ateda_dev
-- Año académico: 2026
-- Curso: 2° básico A
-- curso_id: 39
--
-- Estudiantes:
-- EST052 -> AZ-02
-- EST045 -> AZ-05
-- EST053 -> AZ-06
-- EST038 -> AZ-09
--
-- Este archivo agrega:
-- 11 evaluaciones
-- 11 calificaciones
--
-- No actualiza ni elimina registros existentes.
--
-- ATENCIÓN:
-- Este archivo termina en COMMIT.
-- Las inserciones quedarán guardadas permanentemente
-- hasta que se ejecute una reversión autorizada.
-- ============================================================


BEGIN;


-- ============================================================
-- 1. VALIDACIONES PREVIAS
-- ============================================================

DO $validar$

DECLARE
    faltantes INTEGER;
    colisiones INTEGER;

BEGIN

    -- --------------------------------------------------------
    -- 1.1 Verificar matrícula de los cuatro estudiantes
    -- --------------------------------------------------------

    SELECT COUNT(*)
    INTO faltantes
    FROM (
        VALUES
            ('EST052'),
            ('EST045'),
            ('EST053'),
            ('EST038')
    ) AS v(id)

    WHERE NOT EXISTS (
        SELECT 1
        FROM matriculas m
        WHERE m.estudiante_id = v.id
          AND m.anio = 2026
          AND m.curso_id = 39
          AND m.curso = '2° básico'
          AND m.seccion = 'A'
    );

    IF faltantes <> 0 THEN

        RAISE EXCEPTION
            'Validación fallida: % estudiantes no tienen la matrícula esperada',
            faltantes;

    END IF;


    -- --------------------------------------------------------
    -- 1.2 Verificar existencia del curso
    -- --------------------------------------------------------

    IF NOT EXISTS (
        SELECT 1
        FROM cursos
        WHERE curso_id = 39
    ) THEN

        RAISE EXCEPTION
            'Validación fallida: no existe curso_id 39';

    END IF;


    -- --------------------------------------------------------
    -- 1.3 Verificar asignaturas
    -- --------------------------------------------------------

    SELECT COUNT(*)
    INTO faltantes

    FROM (
        VALUES
            (4::BIGINT, 'Matemática'),
            (5::BIGINT, 'Educación Física y Salud'),
            (6::BIGINT, 'Artes Visuales')
    ) AS v(id, nombre)

    WHERE NOT EXISTS (
        SELECT 1
        FROM asignaturas a
        WHERE a.asignatura_id = v.id
          AND a.nombre = v.nombre
    );

    IF faltantes <> 0 THEN

        RAISE EXCEPTION
            'Validación fallida: % asignaturas no coinciden con los datos esperados',
            faltantes;

    END IF;


    -- --------------------------------------------------------
    -- 1.4 Verificar que no existan las evaluaciones
    -- --------------------------------------------------------

    SELECT COUNT(*)
    INTO colisiones

    FROM evaluaciones

    WHERE evaluacion_id IN (
        'AZT26E001',
        'AZT26E002',
        'AZT26E003',
        'AZT26E004',
        'AZT26E005',
        'AZT26E006',
        'AZT26E007',
        'AZT26E008',
        'AZT26E009',
        'AZT26E010',
        'AZT26E011'
    );

    IF colisiones > 0 THEN

        RAISE EXCEPTION
            'Carga detenida: existen % evaluaciones con identificadores reservados',
            colisiones;

    END IF;


    -- --------------------------------------------------------
    -- 1.5 Verificar que no existan las calificaciones
    -- --------------------------------------------------------

    SELECT COUNT(*)
    INTO colisiones

    FROM calificaciones

    WHERE calificacion_id IN (
        'AZT26C001',
        'AZT26C002',
        'AZT26C003',
        'AZT26C004',
        'AZT26C005',
        'AZT26C006',
        'AZT26C007',
        'AZT26C008',
        'AZT26C009',
        'AZT26C010',
        'AZT26C011'
    );

    IF colisiones > 0 THEN

        RAISE EXCEPTION
            'Carga detenida: existen % calificaciones con identificadores reservados',
            colisiones;

    END IF;

END

$validar$;


-- ============================================================
-- 2. INSERTAR EVALUACIONES
-- ============================================================

INSERT INTO evaluaciones (
    evaluacion_id,
    anio,
    curso,
    asignatura,
    fecha,
    tipo,
    titulo,
    curso_id,
    asignatura_id
)

VALUES

-- ------------------------------------------------------------
-- AZ-02
-- Estudiante: EST052
-- Matemática
-- Nota nueva: 3.2
-- ------------------------------------------------------------

(
    'AZT26E001',
    2026,
    '2° básico',
    'Matemática',
    '2026-10-12',
    'Sumativa',
    'Prueba sintética AZ-02: caída de rendimiento',
    39,
    4
),


-- ------------------------------------------------------------
-- AZ-05
-- Estudiante: EST045
-- Una asignatura troncal y dos no troncales
-- ------------------------------------------------------------

(
    'AZT26E002',
    2026,
    '2° básico',
    'Matemática',
    '2026-10-05',
    'Sumativa',
    'Prueba sintética AZ-05: Matemática',
    39,
    4
),

(
    'AZT26E003',
    2026,
    '2° básico',
    'Artes Visuales',
    '2026-10-12',
    'Sumativa',
    'Prueba sintética AZ-05: Artes Visuales',
    39,
    6
),

(
    'AZT26E004',
    2026,
    '2° básico',
    'Educación Física y Salud',
    '2026-10-19',
    'Sumativa',
    'Prueba sintética AZ-05: Educación Física',
    39,
    5
),


-- ------------------------------------------------------------
-- AZ-06
-- Estudiante: EST053
-- Cuatro evaluaciones no troncales
-- Dos asignaturas distintas
-- ------------------------------------------------------------

(
    'AZT26E005',
    2026,
    '2° básico',
    'Artes Visuales',
    '2026-10-05',
    'Sumativa',
    'Prueba sintética AZ-06: Artes 1',
    39,
    6
),

(
    'AZT26E006',
    2026,
    '2° básico',
    'Educación Física y Salud',
    '2026-10-12',
    'Sumativa',
    'Prueba sintética AZ-06: Educación Física 1',
    39,
    5
),

(
    'AZT26E007',
    2026,
    '2° básico',
    'Artes Visuales',
    '2026-10-19',
    'Sumativa',
    'Prueba sintética AZ-06: Artes 2',
    39,
    6
),

(
    'AZT26E008',
    2026,
    '2° básico',
    'Educación Física y Salud',
    '2026-10-26',
    'Sumativa',
    'Prueba sintética AZ-06: Educación Física 2',
    39,
    5
),


-- ------------------------------------------------------------
-- AZ-09
-- Estudiante: EST038
-- Tres evaluaciones consecutivas de Matemática
-- Notas: 6.2 -> 5.1 -> 4.3
-- ------------------------------------------------------------

(
    'AZT26E009',
    2026,
    '2° básico',
    'Matemática',
    '2026-10-05',
    'Sumativa',
    'Prueba sintética AZ-09: tendencia 1',
    39,
    4
),

(
    'AZT26E010',
    2026,
    '2° básico',
    'Matemática',
    '2026-10-15',
    'Sumativa',
    'Prueba sintética AZ-09: tendencia 2',
    39,
    4
),

(
    'AZT26E011',
    2026,
    '2° básico',
    'Matemática',
    '2026-10-25',
    'Sumativa',
    'Prueba sintética AZ-09: tendencia 3',
    39,
    4
);


-- ============================================================
-- 3. INSERTAR CALIFICACIONES
-- ============================================================

INSERT INTO calificaciones (
    calificacion_id,
    estudiante_id,
    evaluacion_id,
    nota
)

VALUES

-- AZ-02
(
    'AZT26C001',
    'EST052',
    'AZT26E001',
    3.2
),

-- AZ-05
(
    'AZT26C002',
    'EST045',
    'AZT26E002',
    3.2
),

(
    'AZT26C003',
    'EST045',
    'AZT26E003',
    3.1
),

(
    'AZT26C004',
    'EST045',
    'AZT26E004',
    3.3
),

-- AZ-06
(
    'AZT26C005',
    'EST053',
    'AZT26E005',
    3.2
),

(
    'AZT26C006',
    'EST053',
    'AZT26E006',
    3.1
),

(
    'AZT26C007',
    'EST053',
    'AZT26E007',
    3.3
),

(
    'AZT26C008',
    'EST053',
    'AZT26E008',
    3.0
),

-- AZ-09
(
    'AZT26C009',
    'EST038',
    'AZT26E009',
    6.2
),

(
    'AZT26C010',
    'EST038',
    'AZT26E010',
    5.1
),

(
    'AZT26C011',
    'EST038',
    'AZT26E011',
    4.3
);


-- ============================================================
-- 4. VALIDACIÓN DE CANTIDADES
-- ============================================================

DO $verificar$

DECLARE
    total_evaluaciones INTEGER;
    total_calificaciones INTEGER;

BEGIN

    SELECT COUNT(*)
    INTO total_evaluaciones
    FROM evaluaciones
    WHERE evaluacion_id IN (
        'AZT26E001','AZT26E002','AZT26E003',
        'AZT26E004','AZT26E005','AZT26E006',
        'AZT26E007','AZT26E008','AZT26E009',
        'AZT26E010','AZT26E011'
    );

    SELECT COUNT(*)
    INTO total_calificaciones
    FROM calificaciones
    WHERE calificacion_id IN (
        'AZT26C001','AZT26C002','AZT26C003',
        'AZT26C004','AZT26C005','AZT26C006',
        'AZT26C007','AZT26C008','AZT26C009',
        'AZT26C010','AZT26C011'
    );

    IF total_evaluaciones <> 11
       OR total_calificaciones <> 11 THEN

        RAISE EXCEPTION
            'Carga incompleta: evaluaciones %, calificaciones %',
            total_evaluaciones,
            total_calificaciones;

    END IF;

    RAISE NOTICE
        'Validación correcta: 11 evaluaciones y 11 calificaciones';

END

$verificar$;


-- ============================================================
-- 5. CONSULTAR LOS DATOS INCORPORADOS
-- ============================================================

SELECT
    c.estudiante_id,
    e.evaluacion_id,
    e.fecha,
    e.asignatura,
    c.nota

FROM calificaciones c

INNER JOIN evaluaciones e
    ON e.evaluacion_id = c.evaluacion_id

WHERE c.calificacion_id IN (
    'AZT26C001','AZT26C002','AZT26C003',
    'AZT26C004','AZT26C005','AZT26C006',
    'AZT26C007','AZT26C008','AZT26C009',
    'AZT26C010','AZT26C011'
)

ORDER BY
    c.estudiante_id,
    e.fecha,
    e.evaluacion_id;


-- ============================================================
-- 6. CONFIRMAR LA CARGA
-- ============================================================

COMMIT;

-- ============================================================
-- FIN DEL SCRIPT
-- ============================================================
