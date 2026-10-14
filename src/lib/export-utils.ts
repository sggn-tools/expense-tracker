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

function formatDate(date: string | Date): string {
    const d = new Date(date);
    return new Intl.DateTimeFormat("es-SV", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).format(d);
}

function formatCurrency(amount: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
    }).format(amount);
}

/**
 * Exporta transacciones a archivo Excel (.xlsx)
 */
export function exportTransactionsToExcel(
    items: TransactionExportItem[],
    fileName = "transacciones.xlsx"
) {
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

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

    const worksheet = XLSX.utils.json_to_sheet(rows);

    // Ajustar anchos de columnas
    worksheet["!cols"] = [
        { wch: 14 }, // Fecha
        { wch: 30 }, // Comercio
        { wch: 20 }, // Categoría
        { wch: 28 }, // Tarjeta
        { wch: 16 }, // Monto
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Transacciones");
    XLSX.writeFile(workbook, fileName);
}

/**
 * Exporta compras de gasolina a archivo Excel (.xlsx)
 */
export function exportGasolineToExcel(
    items: GasolineExportItem[],
    fileName = "gasolina.xlsx"
) {
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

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

    const worksheet = XLSX.utils.json_to_sheet(rows);

    worksheet["!cols"] = [
        { wch: 14 }, // Fecha
        { wch: 28 }, // Comercio
        { wch: 20 }, // Tipo de Pago
        { wch: 16 }, // Monto
    ];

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
    subtitle?: string
) {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    // Encabezado
    doc.setFontSize(16);
    doc.setTextColor(30, 41, 59); // Slate 800
    doc.text("Reporte de Transacciones - Consolidado", 14, 18);

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139); // Slate 500
    const nowStr = new Intl.DateTimeFormat("es-SV", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date());
    doc.text(`Generado el: ${nowStr}`, 14, 24);
    if (subtitle) {
        doc.text(subtitle, 14, 29);
    }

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
        startY: subtitle ? 34 : 28,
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
    subtitle?: string
) {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    // Encabezado
    doc.setFontSize(16);
    doc.setTextColor(30, 41, 59);
    doc.text("Reporte de Gastos en Gasolina", 14, 18);

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const nowStr = new Intl.DateTimeFormat("es-SV", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date());
    doc.text(`Generado el: ${nowStr}`, 14, 24);
    if (subtitle) {
        doc.text(subtitle, 14, 29);
    }

    const tableData = items.map((g) => [
        formatDate(g.purchasedAt),
        g.merchant,
        g.paymentType ?? "Tarjeta",
        formatCurrency(g.amount),
    ]);

    // Fila total
    tableData.push(["", "", "TOTAL GENERAL", formatCurrency(totalAmount)]);

    autoTable(doc, {
        startY: subtitle ? 34 : 28,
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
