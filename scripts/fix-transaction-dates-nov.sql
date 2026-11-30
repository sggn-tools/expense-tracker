-- ═══════════════════════════════════════════════════════════════
--  Fix transactedAt — Solo Noviembre 2026
--  Tabla: transactions (MySQL 8+)
--
--  Estrategia: extraer la fecha REAL del campo rawEmailBody
--  (patrón "Fecha/Hora: DD/MM/YYYY HH:MM:SS") y usarla como
--  transactedAt, en vez de restar horas a ciegas.
--
--  ⚠️  BASE DE PRODUCCIÓN — Ejecutar paso a paso.
-- ═══════════════════════════════════════════════════════════════


-- ─── PASO 1: Preview — ver qué hay y qué se va a cambiar ─────
-- Ejecutar esto primero para verificar.

SELECT
    id,
    merchant,
    transactedAt                                                           AS fecha_actual_bd,
    REGEXP_SUBSTR(rawEmailBody,
        '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}')         AS fecha_en_correo,
    STR_TO_DATE(
        REGEXP_SUBSTR(rawEmailBody,
            '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}'),
        '%d/%m/%Y %H:%i:%s'
    )                                                                      AS fecha_corregida
FROM transactions
WHERE rawEmailBody LIKE '%Fecha/Hora%'
  AND STR_TO_DATE(
        REGEXP_SUBSTR(rawEmailBody,
            '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}'),
        '%d/%m/%Y %H:%i:%s'
      ) >= '2026-11-01 00:00:00'
  AND STR_TO_DATE(
        REGEXP_SUBSTR(rawEmailBody,
            '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}'),
        '%d/%m/%Y %H:%i:%s'
      ) < '2026-12-01 00:00:00'
ORDER BY fecha_corregida ASC;


-- ─── PASO 2: Aplicar corrección (UPDATE) ─────────────────────
-- Solo correr después de verificar el SELECT de arriba.

UPDATE transactions
SET transactedAt = STR_TO_DATE(
    REGEXP_SUBSTR(rawEmailBody,
        '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}'),
    '%d/%m/%Y %H:%i:%s'
)
WHERE rawEmailBody LIKE '%Fecha/Hora%'
  AND STR_TO_DATE(
        REGEXP_SUBSTR(rawEmailBody,
            '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}'),
        '%d/%m/%Y %H:%i:%s'
      ) >= '2026-11-01 00:00:00'
  AND STR_TO_DATE(
        REGEXP_SUBSTR(rawEmailBody,
            '[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}'),
        '%d/%m/%Y %H:%i:%s'
      ) < '2026-12-01 00:00:00';
