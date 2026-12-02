"use client";

import { useState } from "react";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
    exportTransactionsToExcel,
    exportTransactionsToPdf,
    exportGasolineToExcel,
    exportGasolineToPdf,
} from "@/lib/export-utils";

interface ExportButtonsProps {
    type: "transactions" | "gasoline";
    searchParams?: Record<string, string>;
    disabled?: boolean;
}

export default function ExportButtons({
    type,
    searchParams = {},
    disabled = false,
}: ExportButtonsProps) {
    const [exportingExcel, setExportingExcel] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);

    const handleExport = async (format: "excel" | "pdf") => {
        if (disabled) return;
        if (format === "excel") setExportingExcel(true);
        if (format === "pdf") setExportingPdf(true);

        try {
            const query = new URLSearchParams(searchParams);
            // Asegurarse de no mandar la página para traer todos los registros
            query.delete("page");

            const endpoint =
                type === "transactions"
                    ? `/api/export/transactions?${query.toString()}`
                    : `/api/export/gasoline?${query.toString()}`;

            const res = await fetch(endpoint);
            if (!res.ok) throw new Error("Error al obtener datos para exportar");
            const data = await res.json();

            const timestamp = new Date().toISOString().split("T")[0];

            if (type === "transactions") {
                const items = data.transactions || [];
                if (format === "excel") {
                    exportTransactionsToExcel(items, `transacciones_${timestamp}.xlsx`, {
                        searchParams,
                    });
                } else {
                    exportTransactionsToPdf(items, `transacciones_${timestamp}.pdf`, {
                        subtitle: "Exportación completa según filtros aplicados",
                        searchParams,
                    });
                }
            } else {
                const items = data.purchases || [];
                if (format === "excel") {
                    exportGasolineToExcel(items, `gasolina_${timestamp}.xlsx`, {
                        searchParams,
                    });
                } else {
                    exportGasolineToPdf(items, `gasolina_${timestamp}.pdf`, {
                        subtitle: "Exportación de compras de gasolina",
                        searchParams,
                    });
                }
            }
        } catch (err) {
            console.error("Error al exportar:", err);
            alert("Ocurrió un error al generar la exportación. Intenta de nuevo.");
        } finally {
            if (format === "excel") setExportingExcel(false);
            if (format === "pdf") setExportingPdf(false);
        }
    };

    return (
        <div className="flex items-center gap-2">
            <button
                type="button"
                onClick={() => handleExport("excel")}
                disabled={disabled || exportingExcel || exportingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 disabled:opacity-50 transition-colors shadow-sm"
                title="Exportar a Excel (.xlsx)"
            >
                {exportingExcel ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                )}
                <span>Excel</span>
            </button>

            <button
                type="button"
                onClick={() => handleExport("pdf")}
                disabled={disabled || exportingExcel || exportingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 hover:border-red-300 disabled:opacity-50 transition-colors shadow-sm"
                title="Exportar a PDF (.pdf)"
            >
                {exportingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                    <FileText className="h-3.5 w-3.5 text-red-600" />
                )}
                <span>PDF</span>
            </button>
        </div>
    );
}
