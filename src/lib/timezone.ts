/**
 * src/lib/timezone.ts
 *
 * Utilidades de zona horaria para El Salvador (CST — UTC-6).
 *
 * El Salvador NO usa horario de verano, así que el offset
 * es siempre -06:00 durante todo el año.
 *
 * Estrategia: almacenar las fechas usando Date.UTC() con los
 * valores numéricos de la hora local de El Salvador. De esta
 * forma, cuando Prisma persista el DateTime, los valores en BD
 * coinciden con la hora local del correo bancario.
 *
 * ⚠️  Toda la UI debe tratar transactedAt como hora SV directamente,
 *     sin aplicar offsets adicionales.
 */

/** Offset de El Salvador respecto a UTC, en horas */
const SV_UTC_OFFSET_HOURS = -6;

/**
 * Parsea una fecha en formato DD/MM/YYYY y hora HH:mm:ss
 * interpretándola como hora local de El Salvador, y retorna
 * un Date cuyos valores UTC coinciden con esos valores locales.
 *
 * Ejemplo:
 *   parseSVDate("08/11/2026", "23:50:13")
 *   → Date cuyo toISOString() es "2026-11-08T23:50:13.000Z"
 *
 * Así, al guardarse en BD como UTC, los números (día, hora)
 * coinciden con lo que muestra el correo bancario.
 */
export function parseSVDate(dateStr: string, timeStr: string): Date {
    const parts = dateStr.split("/").map(Number);
    const timeParts = timeStr.split(":").map(Number);

    const day = parts[0] ?? 1;
    const month = parts[1] ?? 1;
    const year = parts[2] ?? 2026;
    const hours = timeParts[0] ?? 0;
    const minutes = timeParts[1] ?? 0;
    const seconds = timeParts[2] ?? 0;

    return new Date(
        Date.UTC(year, month - 1, day, hours, minutes, seconds)
    );
}

/**
 * Convierte un Date (que puede estar en UTC real, por ejemplo
 * la fecha de recepción del correo) a un Date cuyo valor UTC
 * represente la hora local de El Salvador.
 *
 * Útil para correos que no incluyen fecha de transacción en el
 * cuerpo y se usa la fecha de recepción como aproximación.
 *
 * Ejemplo:
 *   receivedAt = 2026-11-09T05:50:13.000Z  (UTC real)
 *   → toSVDate() = 2026-11-08T23:50:13.000Z  (hora SV en "disfraz" de UTC)
 */
export function toSVDate(utcDate: Date): Date {
    const svTime = new Date(
        utcDate.getTime() + SV_UTC_OFFSET_HOURS * 60 * 60 * 1000
    );
    return svTime;
}
