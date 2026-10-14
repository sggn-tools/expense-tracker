/**
 * src/app/api/export/gasoline/route.ts
 *
 * Endpoint protegido para obtener todas las compras de gasolina
 * según los filtros activos para su exportación (sin limitación de página).
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const yearStr = searchParams.get("year");
    const monthStr = searchParams.get("month");
    const merchant = searchParams.get("merchant") || undefined;
    const dateFromStr = searchParams.get("dateFrom");
    const dateToStr = searchParams.get("dateTo");

    const year = yearStr ? parseInt(yearStr, 10) : undefined;
    const month = monthStr ? parseInt(monthStr, 10) : undefined;
    const dateFrom = dateFromStr ? new Date(`${dateFromStr}T00:00:00`) : undefined;
    const dateTo = dateToStr ? new Date(`${dateToStr}T23:59:59`) : undefined;

    let dateFilter: any = undefined;
    const now = new Date();

    if (dateFrom && dateTo) {
        dateFilter = {
            gte: dateFrom,
            lte: dateTo,
        };
    } else if (!dateFrom && !dateTo && (year || month)) {
        let y = year ?? now.getFullYear();
        let start: Date;
        let end: Date;

        if (month) {
            start = new Date(y, month - 1, 1);
            end = new Date(y, month, 0, 23, 59, 59, 999);
        } else {
            start = new Date(y, 0, 1);
            end = new Date(y, 11, 31, 23, 59, 59, 999);
        }

        dateFilter = { gte: start, lte: end };
    }

    const where: any = {
        userId: session.user.id,
        ...(merchant && { merchant }),
        ...(dateFilter && { purchasedAt: dateFilter }),
    };

    try {
        const purchases = await prisma.gasolinePurchase.findMany({
            where,
            orderBy: { purchasedAt: "desc" },
        });

        const formatted = purchases.map((p) => ({
            id: p.id,
            purchasedAt: p.purchasedAt,
            merchant: p.merchant,
            paymentType: (p as any).paymentType ?? "Tarjeta",
            amount: Number(p.amount),
        }));

        return NextResponse.json({ purchases: formatted });
    } catch (error) {
        console.error("[GET /api/export/gasoline] Error:", error);
        return NextResponse.json({ error: "Error al obtener compras de gasolina" }, { status: 500 });
    }
}
