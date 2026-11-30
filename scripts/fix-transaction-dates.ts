/**
 * scripts/fix-transaction-dates.ts
 *
 * Script de migración para corregir las fechas de transacciones
 * que fueron almacenadas en UTC real en vez de hora local de
 * El Salvador (UTC-6).
 *
 * El bug: new Date('...T...-06:00') convierte a UTC internamente,
 * así que las fechas se guardaron con +6 horas respecto a la
 * hora real del correo. Este script resta 6 horas para corregirlas.
 *
 * ⚠️  BASE DE PRODUCCIÓN
 *
 * Uso:
 *   npx tsx scripts/fix-transaction-dates.ts --dry-run        (primero!)
 *   npx tsx scripts/fix-transaction-dates.ts                   (aplicar)
 *   npx tsx scripts/fix-transaction-dates.ts --all             (todos los meses)
 *   npx tsx scripts/fix-transaction-dates.ts --all --dry-run   (preview todos)
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const SV_OFFSET_MS = 6 * 60 * 60 * 1000; // 6 horas en milisegundos

async function main() {
    const isDryRun = process.argv.includes("--dry-run");
    const fixAll = process.argv.includes("--all");

    const scope = fixAll ? "TODAS las transacciones" : "Solo Noviembre 2026";

    console.log("═══════════════════════════════════════════════════════");
    console.log(`  Fix transactedAt — ${scope}`);
    console.log(`  Modo: ${isDryRun ? "🔍 DRY-RUN (sin cambios)" : "⚡ EJECUCIÓN REAL"}`);
    console.log("═══════════════════════════════════════════════════════\n");

    // Filtro: solo noviembre o todas
    const whereClause = fixAll
        ? {}
        : {
              transactedAt: {
                  // Nov en BD (UTC con +6h offset) va desde
                  // 2026-11-01T00:00:00Z hasta 2026-11-30T23:59:59Z
                  gte: new Date("2026-11-01T00:00:00.000Z"),
                  lte: new Date("2026-11-30T23:59:59.999Z"),
              },
          };

    const transactions = await prisma.transaction.findMany({
        where: whereClause,
        select: {
            id: true,
            merchant: true,
            transactedAt: true,
            emailMessageId: true,
        },
        orderBy: { transactedAt: "asc" },
    });

    console.log(`📊 Transacciones encontradas: ${transactions.length}\n`);

    if (transactions.length === 0) {
        console.log("✅ No hay transacciones que corregir.");
        return;
    }

    console.log("  #   | Comercio                            | Antes (UTC en BD)        → Después (hora SV)");
    console.log("  ----+-------------------------------------+---------------------------------------------------------");

    let corrected = 0;
    let errors = 0;

    for (let i = 0; i < transactions.length; i++) {
        const tx = transactions[i]!;
        const oldDate = tx.transactedAt;
        const newDate = new Date(oldDate.getTime() - SV_OFFSET_MS);

        const oldStr = oldDate.toISOString().replace("T", " ").replace(".000Z", "");
        const newStr = newDate.toISOString().replace("T", " ").replace(".000Z", "");
        const num = String(i + 1).padStart(3);
        const merchant = tx.merchant.substring(0, 35).padEnd(35);

        if (isDryRun) {
            console.log(`  ${num} | ${merchant} | ${oldStr}  →  ${newStr}`);
        } else {
            try {
                await prisma.transaction.update({
                    where: { id: tx.id },
                    data: { transactedAt: newDate },
                });
                corrected++;
                console.log(`  ${num} | ${merchant} | ${oldStr}  →  ${newStr}  ✅`);
            } catch (err) {
                errors++;
                const msg = err instanceof Error ? err.message : String(err);
                console.error(`  ${num} | ${merchant} | ERROR: ${msg}`);
            }
        }
    }

    console.log("\n═══════════════════════════════════════════════════════");
    if (!isDryRun) {
        console.log(`  🏁 Migración completada`);
        console.log(`     Corregidas: ${corrected}`);
        console.log(`     Errores:    ${errors}`);
    } else {
        console.log(`  📋 ${transactions.length} transacciones serían corregidas.`);
        console.log(`     Ejecuta sin --dry-run para aplicar los cambios.`);
    }
    console.log("═══════════════════════════════════════════════════════");
}

main()
    .catch((err) => {
        console.error("❌ Error fatal:", err);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
