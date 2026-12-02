/**
 * src/lib/export-utils.ts
 *
 * Utilidades para exportar listados de gastos a Excel (.xlsx) y PDF (.pdf).
 */

import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface TransactionExportItem {
    id: string;
    transactedAt: string | Date;
    merchant: string;
    category: string | null;
    card: {
        bankName: string;
        cardType: string;
        lastFour: string;
        alias: string | null;
    };
    amount: number;
}

export interface GasolineExportItem {
    id: string;
    purchasedAt: string | Date;
    merchant: string;
    paymentType?: string | null;
    amount: number;
}

export interface ReportMetadata {
    subtitle?: string;
    dateRange?: string;
    searchParams?: Record<string, string>;
}

function formatDate(date: string | Date): string {
    const d = new Date(date);
    return new Intl.DateTimeFormat("es-SV", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).format(d);
}

/**
 * Formatea una fecha ISO solo-fecha ("YYYY-MM-DD") a "DD/MM/YYYY"
 * sin desplazamiento de zona horaria.
 */
function formatIsoDateOnly(isoDate: string): string | null {
    const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    return `${match[3]}/${match[2]}/${match[1]}`;
}

function pad2(n: number): string {
    return String(n).padStart(2, "0");
}

function formatCurrency(amount: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
    }).format(amount);
}

function formatGeneratedAt(): string {
    return new Intl.DateTimeFormat("es-SV", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date());
}

/**
 * Resuelve el texto del rango de fechas para un reporte.
 * Prioriza los filtros explícitos (dateFrom/dateTo o year/month/day)
 * y, si no hay filtro de fecha, calcula el rango mínimo–máximo de los registros.
 */
export function resolveReportDateRange(
    itemDates: (string | Date)[],
    searchParams?: Record<string, string>
): string {
    const dateFrom = searchParams?.dateFrom;
    const dateTo = searchParams?.dateTo;

    if (dateFrom && dateTo) {
        const fromStr = formatIsoDateOnly(dateFrom) ?? formatDate(dateFrom);
        const toStr = formatIsoDateOnly(dateTo) ?? formatDate(dateTo);
        return fromStr === toStr ? fromStr : `Del ${fromStr} al ${toStr}`;
    }

    const rawYear = searchParams?.year ? parseInt(searchParams.year, 10) : undefined;
    const rawMonth = searchParams?.month ? parseInt(searchParams.month, 10) : undefined;
    const rawDay = searchParams?.day ? parseInt(searchParams.day, 10) : undefined;

    if (rawYear || rawMonth || rawDay) {
        const now = new Date();
        const year = rawYear ?? now.getFullYear();
        const month = rawMonth ?? (rawDay ? now.getMonth() + 1 : undefined);

        if (rawDay && month) {
            const single = `${pad2(rawDay)}/${pad2(month)}/${year}`;
            return single;
        }
        if (month) {
            const lastDay = new Date(year, month, 0).getDate();
            return `Del 01/${pad2(month)}/${year} al ${pad2(lastDay)}/${pad2(month)}/${year}`;
        }
        return `Del 01/01/${year} al 31/12/${year}`;
    }

    if (itemDates.length === 0) {
        return "Sin registros";
    }

    let minTime = Infinity;
    let maxTime = -Infinity;
    for (const raw of itemDates) {
        const t = new Date(raw).getTime();
        if (!Number.isNaN(t)) {
            if (t < minTime) minTime = t;
            if (t > maxTime) maxTime = t;
        }
    }

    if (!Number.isFinite(minTime) || !Number.isFinite(maxTime)) {
        return "Sin registros";
    }

    const minStr = formatDate(new Date(minTime));
    const maxStr = formatDate(new Date(maxTime));
    return minStr === maxStr ? minStr : `Del ${minStr} al ${maxStr}`;
}

function getMetadataValues(
    itemDates: (string | Date)[],
    metadata?: ReportMetadata
): { dateRange: string; subtitle?: string } {
    const dateRange =
        metadata?.dateRange ?? resolveReportDateRange(itemDates, metadata?.searchParams);
    return { dateRange, subtitle: metadata?.subtitle };
}

/**
 * Construye una hoja de Excel con bloque de resumen superior (título, fecha,
 * rango de fechas y número de transacciones) seguido de la tabla de datos.
 */
function buildExcelWorksheet(
    title: string,
    dateRange: string,
    transactionCount: number,
    rows: Record<string, string | number>[],
    colWidths: { wch: number }[]
): XLSX.WorkSheet {
    const headerBlock: (string | number)[][] = [
        [title],
        ["Generado el:", formatGeneratedAt()],
        ["Rango de fechas:", dateRange],
        ["Número de transacciones:", transactionCount],
        [],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(headerBlock);
    XLSX.utils.sheet_add_json(worksheet, rows, { origin: "A6" });
    worksheet["!cols"] = colWidths;

    return worksheet;
}

/**
 * Dibuja el encabezado estándar del reporte PDF y retorna la coordenada Y
 * donde debe iniciar la tabla.
 */
function renderPdfHeader(
    doc: jsPDF,
    title: string,
    dateRange: string,
    transactionCount: number,
    subtitle?: string
): number {
    doc.setFontSize(16);
    doc.setTextColor(30, 41, 59); // Slate 800
    doc.text(title, 14, 18);

    let cursorY = 24;
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139); // Slate 500

    doc.text(`Generado el: ${formatGeneratedAt()}`, 14, cursorY);
    cursorY += 5;

    doc.text(`Rango de fechas: ${dateRange}`, 14, cursorY);
    cursorY += 5;

    doc.text(`Número de transacciones: ${transactionCount}`, 14, cursorY);
    cursorY += 5;

    if (subtitle) {
        doc.text(subtitle, 14, cursorY);
        cursorY += 5;
    }

    return cursorY + 1;
}

/**
 * Exporta transacciones a archivo Excel (.xlsx)
 */
export function exportTransactionsToExcel(
    items: TransactionExportItem[],
    fileName = "transacciones.xlsx",
    metadata?: ReportMetadata
) {
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
    const { dateRange } = getMetadataValues(
        items.map((tx) => tx.transactedAt),
        metadata
    );

    const rows = items.map((tx) => ({
        Fecha: formatDate(tx.transactedAt),
        Comercio: tx.merchant,
        Categoría: tx.category ?? "Sin categoría",
        Tarjeta: tx.card.alias ?? `${tx.card.bankName} ${tx.card.cardType} ···${tx.card.lastFour}`,
        Monto: Number(tx.amount.toFixed(2)),
    }));

    // Agregar fila de total
    rows.push({
        Fecha: "",
        Comercio: "",
        Categoría: "",
        Tarjeta: "TOTAL GENERAL",
        Monto: Number(totalAmount.toFixed(2)),
    });

    const worksheet = buildExcelWorksheet(
        "Reporte de Transacciones - Consolidado",
        dateRange,
        items.length,
        rows,
        [
            { wch: 24 }, // Fecha / etiquetas de resumen
            { wch: 32 }, // Comercio
            { wch: 20 }, // Categoría
            { wch: 28 }, // Tarjeta
            { wch: 16 }, // Monto
        ]
    );

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Transacciones");
    XLSX.writeFile(workbook, fileName);
}

/**
 * Exporta compras de gasolina a archivo Excel (.xlsx)
 */
export function exportGasolineToExcel(
    items: GasolineExportItem[],
    fileName = "gasolina.xlsx",
    metadata?: ReportMetadata
) {
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
    const { dateRange } = getMetadataValues(
        items.map((g) => g.purchasedAt),
        metadata
    );

    const rows = items.map((g) => ({
        Fecha: formatDate(g.purchasedAt),
        Comercio: g.merchant,
        "Tipo de Pago": g.paymentType ?? "Tarjeta",
        Monto: Number(g.amount.toFixed(2)),
    }));

    // Agregar fila de total
    rows.push({
        Fecha: "",
        Comercio: "",
        "Tipo de Pago": "TOTAL GENERAL",
        Monto: Number(totalAmount.toFixed(2)),
    });

    const worksheet = buildExcelWorksheet(
        "Reporte de Gastos en Gasolina",
        dateRange,
        items.length,
        rows,
        [
            { wch: 24 }, // Fecha / etiquetas de resumen
            { wch: 32 }, // Comercio
            { wch: 20 }, // Tipo de Pago
            { wch: 16 }, // Monto
        ]
    );

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Gasolina");
    XLSX.writeFile(workbook, fileName);
}

/**
 * Exporta transacciones a PDF profesional
 */
export function exportTransactionsToPdf(
    items: TransactionExportItem[],
    fileName = "transacciones.pdf",
    metadata?: ReportMetadata | string
) {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
    const normalizedMeta: ReportMetadata | undefined =
        typeof metadata === "string" ? { subtitle: metadata } : metadata;
    const { dateRange, subtitle } = getMetadataValues(
        items.map((tx) => tx.transactedAt),
        normalizedMeta
    );

    const startY = renderPdfHeader(
        doc,
        "Reporte de Transacciones - Consolidado",
        dateRange,
        items.length,
        subtitle
    );

    const tableData = items.map((tx) => [
        formatDate(tx.transactedAt),
        tx.merchant,
        tx.category ?? "Sin categoría",
        tx.card.alias ?? `${tx.card.bankName} ${tx.card.cardType} ···${tx.card.lastFour}`,
        formatCurrency(tx.amount),
    ]);

    // Fila total
    tableData.push(["", "", "", "TOTAL GENERAL", formatCurrency(totalAmount)]);

    autoTable(doc, {
        startY,
        head: [["Fecha", "Comercio", "Categoría", "Tarjeta", "Monto"]],
        body: tableData,
        theme: "striped",
        headStyles: {
            fillColor: [37, 99, 235], // Blue 600
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 9,
        },
        styles: {
            fontSize: 8.5,
            cellPadding: 2.5,
            textColor: [51, 65, 85],
        },
        columnStyles: {
            0: { cellWidth: 24 },
            1: { cellWidth: 50 },
            2: { cellWidth: 32 },
            3: { cellWidth: 52 },
            4: { cellWidth: 28, halign: "right" },
        },
        didParseCell: (data) => {
            // Estilizar la última fila de Total
            if (data.row.index === items.length) {
                data.cell.styles.fontStyle = "bold";
                data.cell.styles.textColor = [15, 23, 42];
                data.cell.styles.fillColor = [241, 245, 249];
            }
        },
    });

    doc.save(fileName);
}

/**
 * Exporta compras de gasolina a PDF profesional
 */
export function exportGasolineToPdf(
    items: GasolineExportItem[],
    fileName = "gasolina.pdf",
    metadata?: ReportMetadata | string
) {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
    const normalizedMeta: ReportMetadata | undefined =
        typeof metadata === "string" ? { subtitle: metadata } : metadata;
    const { dateRange, subtitle } = getMetadataValues(
        items.map((g) => g.purchasedAt),
        normalizedMeta
    );

    const startY = renderPdfHeader(
        doc,
        "Reporte de Gastos en Gasolina",
        dateRange,
        items.length,
        subtitle
    );

    const tableData = items.map((g) => [
        formatDate(g.purchasedAt),
        g.merchant,
        g.paymentType ?? "Tarjeta",
        formatCurrency(g.amount),
    ]);

    // Fila total
    tableData.push(["", "", "TOTAL GENERAL", formatCurrency(totalAmount)]);

    autoTable(doc, {
        startY,
        head: [["Fecha", "Comercio", "Tipo de Pago", "Monto"]],
        body: tableData,
        theme: "striped",
        headStyles: {
            fillColor: [234, 88, 12], // Orange 600
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 9,
        },
        styles: {
            fontSize: 8.5,
            cellPadding: 2.5,
            textColor: [51, 65, 85],
        },
        columnStyles: {
            0: { cellWidth: 30 },
            1: { cellWidth: 70 },
            2: { cellWidth: 45 },
            3: { cellWidth: 35, halign: "right" },
        },
        didParseCell: (data) => {
            if (data.row.index === items.length) {
                data.cell.styles.fontStyle = "bold";
                data.cell.styles.textColor = [15, 23, 42];
                data.cell.styles.fillColor = [241, 245, 249];
            }
        },
    });

    doc.save(fileName);
}
