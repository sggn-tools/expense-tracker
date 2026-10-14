/**
 * src/app/api/export/transactions/route.ts
 *
 * Endpoint protegido para obtener todas las transacciones correspondientes
 * a los filtros activos para su exportación (sin limitación de página).
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dashboardFiltersSchema } from "@/schemas/transaction";

export async function GET(request: NextRequest) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawParams = Object.fromEntries(searchParams.entries());

    const txFiltersResult = dashboardFiltersSchema.safeParse(rawParams);
    const filters = txFiltersResult.success ? txFiltersResult.data : {};

    const { dateFrom, dateTo, cardId } = filters;
    let { year, month, day } = filters;

    let dateFilter: any = undefined;
    const now = new Date();

    if (dateFrom && dateTo) {
        dateFilter = {
            gte: dateFrom,
            lte: dateTo,
        };
    } else if (!dateFrom && !dateTo && (year || month || day)) {
        if (!year && (month || day)) year = now.getFullYear();
        if (!month && day) month = now.getMonth() + 1;

        const start = new Date(year!, (month ?? 1) - 1, day ?? 1);
        let end: Date;

        if (day) {
            end = new Date(year!, (month ?? 1) - 1, day, 23, 59, 59, 999);
        } else if (month) {
            end = new Date(year!, month, 0, 23, 59, 59, 999);
        } else {
            end = new Date(year!, 11, 31, 23, 59, 59, 999);
        }

        dateFilter = { gte: start, lte: end };
    }

    const where: any = {
        card: {
            userId: session.user.id,
            ...(cardId && { id: cardId }),
        },
        ...(dateFilter && { transactedAt: dateFilter }),
    };

    try {
        const transactions = await prisma.transaction.findMany({
            where,
            include: {
                card: {
                    select: { bankName: true, cardType: true, lastFour: true, alias: true },
                },
            },
            orderBy: { transactedAt: "desc" },
        });

        const formatted = transactions.map((t) => ({
            id: t.id,
            transactedAt: t.transactedAt,
            merchant: t.merchant,
            category: t.category,
            card: t.card,
            amount: Number(t.amount),
        }));

        return NextResponse.json({ transactions: formatted });
    } catch (error) {
        console.error("[GET /api/export/transactions] Error:", error);
        return NextResponse.json({ error: "Error al obtener transacciones" }, { status: 500 });
    }
}
