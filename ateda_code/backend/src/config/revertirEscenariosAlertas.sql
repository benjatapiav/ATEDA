
-- ATEDA | Reversión de escenarios de prueba
-- Alertas AZ-02, AZ-05, AZ-06 y AZ-09
-- MODO SEGURO: termina en ROLLBACK.
-- No ejecutar durante la carga.

BEGIN;

-- 1. VALIDAR LOS REGISTROS DE PRUEBA

DO $validar$
DECLARE
    cantidad_evaluaciones INTEGER;
    cantidad_calificaciones INTEGER;
    relaciones_ajenas INTEGER;
BEGIN

    SELECT COUNT(*)
    INTO cantidad_evaluaciones
    FROM evaluaciones
    WHERE evaluacion_id IN (
        'AZT26E001','AZT26E002','AZT26E003',
        'AZT26E004','AZT26E005','AZT26E006',
        'AZT26E007','AZT26E008','AZT26E009',
        'AZT26E010','AZT26E011'
    )
    AND anio = 2026
    AND curso_id = 39
    AND titulo LIKE 'Prueba sintética AZ-%';

    SELECT COUNT(*)
    INTO cantidad_calificaciones
    FROM calificaciones
    WHERE calificacion_id IN (
        'AZT26C001','AZT26C002','AZT26C003',
        'AZT26C004','AZT26C005','AZT26C006',
        'AZT26C007','AZT26C008','AZT26C009',
        'AZT26C010','AZT26C011'
    );

    IF cantidad_evaluaciones <> 11
       OR cantidad_calificaciones <> 11 THEN

        RAISE EXCEPTION
            'Reversión detenida: se esperaban 11 evaluaciones y 11 calificaciones. Encontradas: % y %',
            cantidad_evaluaciones,
            cantidad_calificaciones;
    END IF;

    -- Verificar que ninguna evaluación de prueba
    -- tenga calificaciones distintas de las previstas.

    SELECT COUNT(*)
    INTO relaciones_ajenas
    FROM calificaciones c
    WHERE c.evaluacion_id IN (
        'AZT26E001','AZT26E002','AZT26E003',
        'AZT26E004','AZT26E005','AZT26E006',
        'AZT26E007','AZT26E008','AZT26E009',
        'AZT26E010','AZT26E011'
    )
    AND c.calificacion_id NOT IN (
        'AZT26C001','AZT26C002','AZT26C003',
        'AZT26C004','AZT26C005','AZT26C006',
        'AZT26C007','AZT26C008','AZT26C009',
        'AZT26C010','AZT26C011'
    );

    IF relaciones_ajenas > 0 THEN
        RAISE EXCEPTION
            'Reversión detenida: existen % calificaciones ajenas asociadas a las evaluaciones',
            relaciones_ajenas;
    END IF;

END
$validar$;


-- 2. ELIMINAR CALIFICACIONES DE PRUEBA

DELETE FROM calificaciones
WHERE calificacion_id IN (
    'AZT26C001','AZT26C002','AZT26C003',
    'AZT26C004','AZT26C005','AZT26C006',
    'AZT26C007','AZT26C008','AZT26C009',
    'AZT26C010','AZT26C011'
)
AND evaluacion_id IN (
    'AZT26E001','AZT26E002','AZT26E003',
    'AZT26E004','AZT26E005','AZT26E006',
    'AZT26E007','AZT26E008','AZT26E009',
    'AZT26E010','AZT26E011'
);


-- 3. ELIMINAR EVALUACIONES DE PRUEBA

DELETE FROM evaluaciones
WHERE evaluacion_id IN (
    'AZT26E001','AZT26E002','AZT26E003',
    'AZT26E004','AZT26E005','AZT26E006',
    'AZT26E007','AZT26E008','AZT26E009',
    'AZT26E010','AZT26E011'
)
AND anio = 2026
AND curso_id = 39
AND titulo LIKE 'Prueba sintética AZ-%';


-- 4. COMPROBAR EL RESULTADO

SELECT
    (SELECT COUNT(*)
     FROM evaluaciones
     WHERE evaluacion_id LIKE 'AZT26E%')
        AS evaluaciones_restantes,

    (SELECT COUNT(*)
     FROM calificaciones
     WHERE calificacion_id LIKE 'AZT26C%')
        AS calificaciones_restantes;


-- 5. REVERTIR LA ELIMINACIÓN DE PRUEBA

ROLLBACK;
