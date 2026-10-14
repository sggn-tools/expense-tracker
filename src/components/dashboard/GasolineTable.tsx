"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useState, useEffect } from "react";
import { GASOLINE_MERCHANTS } from "@/lib/gasoline.queries";
import { ChevronLeft, ChevronRight, Fuel, ListFilter } from "lucide-react";
import ExportButtons from "./ExportButtons";

interface GasolineTableProps {
    purchases: any[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    filteredTotalAmount: number;
}

export default function GasolineTable({
    purchases,
    total,
    page,
    pageSize,
    totalPages,
    filteredTotalAmount,
}: GasolineTableProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const todayStr = new Date().toISOString().split("T")[0];

    const urlDateFrom  = searchParams.get("dateFrom")  ?? "";
    const urlDateTo    = searchParams.get("dateTo")    ?? "";
    const currentMerchant  = searchParams.get("merchant")  ?? "";

    const [localDateFrom, setLocalDateFrom] = useState(urlDateFrom);
    const [localDateTo, setLocalDateTo] = useState(urlDateTo);

    useEffect(() => {
        setLocalDateFrom(urlDateFrom);
    }, [urlDateFrom]);

    useEffect(() => {
        setLocalDateTo(urlDateTo);
    }, [urlDateTo]);

    const hasActiveFilters = Boolean((urlDateFrom && urlDateTo) || currentMerchant);
    
    // El total debe aparecer si hay rango completo o si hay comercio seleccionado sin fechas parciales
    const isDateRangeComplete = Boolean(urlDateFrom && urlDateTo);
    const hasPartialDate = Boolean((localDateFrom && !localDateTo) || (!localDateFrom && localDateTo));
    const showTotal = currentMerchant ? !hasPartialDate : isDateRangeComplete;

    /**
     * Actualiza un param de la URL preservando `tab=gasoline` y demás filtros.
     * Resetea la paginación al cambiar cualquier filtro.
     */
    const setParam = useCallback(
        (key: string, value: string) => {
            const params = new URLSearchParams(searchParams.toString());
            if (value) {
                params.set(key, value);
            } else {
                params.delete(key);
            }
            params.delete("page");
            router.push(`${pathname}?${params.toString()}`);
        },
        [router, pathname, searchParams]
    );

    const handleDateChange = (fromVal: string, toVal: string) => {
        setLocalDateFrom(fromVal);
        setLocalDateTo(toVal);

        const params = new URLSearchParams(searchParams.toString());
        params.delete("page");

        if (fromVal && toVal) {
            params.set("dateFrom", fromVal);
            params.set("dateTo", toVal);
            router.push(`${pathname}?${params.toString()}`);
        } else if (!fromVal && !toVal) {
            params.delete("dateFrom");
            params.delete("dateTo");
            router.push(`${pathname}?${params.toString()}`);
        }
    };

    /** Limpia todos los filtros de la tabla pero conserva tab=gasoline */
    const clearAll = useCallback(() => {
        setLocalDateFrom("");
        setLocalDateTo("");
        const params = new URLSearchParams();
        const tab = searchParams.get("tab");
        if (tab) params.set("tab", tab);
        router.push(`${pathname}?${params.toString()}`);
    }, [router, pathname, searchParams]);

    function goToPage(newPage: number) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", newPage.toString());
        router.push(`${pathname}?${params.toString()}`);
    }

    const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const endItem   = Math.min(page * pageSize, total);

    const currentParamsObj: Record<string, string> = {};
    searchParams.forEach((val, key) => {
        currentParamsObj[key] = val;
    });

    // Páginas a mostrar en el paginador (máx 5 intermedias)
    function getPageNumbers() {
        if (totalPages <= 7) {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        const pages: (number | "...")[] = [];
        if (page <= 4) {
            pages.push(1, 2, 3, 4, 5, "...", totalPages);
        } else if (page >= totalPages - 3) {
            pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
        } else {
            pages.push(1, "...", page - 1, page, page + 1, "...", totalPages);
        }
        return pages;
    }

    return (
        <div className="space-y-4">
            {/* ── Panel de Filtros ── */}
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                        <ListFilter className="h-4 w-4 text-gray-400" />
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            Filtros del listado
                        </span>
                        {hasPartialDate && (
                            <span className="text-xs text-amber-600 font-medium bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                Selecciona ambas fechas
                            </span>
                        )}
                    </div>
                    <div className="flex items-center flex-wrap gap-2.5">
                        {showTotal ? (
                            <div className="text-sm font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-100 shadow-sm">
                                Total filtrado: ${filteredTotalAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                        ) : (
                            <span className="text-[11px] text-gray-400 italic hidden sm:block">
                                Los totales de las tarjetas no se ven afectados por estos filtros
                            </span>
                        )}

                        {/* Botones de Exportar PDF y Excel */}
                        <ExportButtons
                            type="gasoline"
                            searchParams={currentParamsObj}
                            disabled={hasPartialDate}
                        />
                    </div>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                    {/* Desde */}
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-medium text-gray-500">Desde</label>
                        <input
                            type="date"
                            value={localDateFrom}
                            max={localDateTo || todayStr}
                            onChange={(e) => handleDateChange(e.target.value, localDateTo)}
                            className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>

                    {/* Hasta */}
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-medium text-gray-500">Hasta</label>
                        <input
                            type="date"
                            value={localDateTo}
                            min={localDateFrom || undefined}
                            max={todayStr}
                            onChange={(e) => handleDateChange(localDateFrom, e.target.value)}
                            className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                    </div>

                    {/* Separador */}
                    <div className="hidden h-9 w-px bg-gray-200 sm:block" />

                    {/* Comercio */}
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-medium text-gray-500">Comercio</label>
                        <select
                            value={currentMerchant}
                            onChange={(e) => setParam("merchant", e.target.value)}
                            className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="">Todos</option>
                            {GASOLINE_MERCHANTS.map((m) => (
                                <option key={m} value={m}>{m}</option>
                            ))}
                        </select>
                    </div>

                    {/* Limpiar */}
                    {(hasActiveFilters || localDateFrom || localDateTo) && (
                        <button
                            onClick={clearAll}
                            className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-500 hover:border-gray-400 hover:text-gray-700 transition-colors"
                        >
                            Limpiar
                        </button>
                    )}
                </div>
            </div>

            {/* ── Tabla ── */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Fecha</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Comercio</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Tipo Pago</th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Monto</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {purchases.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                                        <Fuel className="h-8 w-8 mx-auto text-gray-300 mb-3" />
                                        <p>No se encontraron compras de gasolina.</p>
                                        {hasActiveFilters && (
                                            <p className="text-xs text-gray-400 mt-1">Prueba limpiando los filtros.</p>
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                purchases.map((p) => (
                                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            {new Intl.DateTimeFormat("es-ES", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            }).format(new Date(p.purchasedAt))}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                                            {p.merchant}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                {p.paymentType ?? "Tarjeta"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 text-right">
                                            ${p.amount.toFixed(2)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* ── Paginador ── */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4 bg-gray-50/50">
                        <div className="text-xs text-gray-500">
                            Mostrando <span className="font-semibold text-gray-700">{startItem}</span> - <span className="font-semibold text-gray-700">{endItem}</span> de <span className="font-semibold text-gray-700">{total}</span> registros
                        </div>

                        <div className="flex items-center space-x-1">
                            <button
                                onClick={() => goToPage(page - 1)}
                                disabled={page <= 1}
                                className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronLeft className="h-4 w-4 mr-0.5" />
                                Anterior
                            </button>

                            {getPageNumbers().map((p, idx) =>
                                p === "..." ? (
                                    <span key={`ellipsis-${idx}`} className="px-2 py-1 text-xs text-gray-400">...</span>
                                ) : (
                                    <button
                                        key={`page-${p}`}
                                        onClick={() => goToPage(p as number)}
                                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                            p === page
                                                ? "bg-blue-600 text-white font-semibold"
                                                : "text-gray-600 hover:bg-gray-100"
                                        }`}
                                    >
                                        {p}
                                    </button>
                                )
                            )}

                            <button
                                onClick={() => goToPage(page + 1)}
                                disabled={page >= totalPages}
                                className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Siguiente
                                <ChevronRight className="h-4 w-4 ml-0.5" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
