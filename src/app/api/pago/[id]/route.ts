import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { Pago } from '@/app/lib/defintions';
import { updateReditosFutureSchedule } from '@/app/lib/helpers';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        if (isNaN(parseInt(id, 10))) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }
        
        const data = await sql<Pago>`
            SELECT * FROM pago WHERE id_prestamo = ${id};
        `;
        const result = data.rows;
        
        if (result.length === 0) {
            return NextResponse.json({ error: 'Pagos not found' }, { status: 404 });
        }

        return NextResponse.json(result);
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: 'Error fetching pagos' }, { status: 500 });
    }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        // Need to add validation
        const { id } = await params;

        if (isNaN(parseInt(id, 10))) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        const { id_prestamo, metodo_de_pago, monto_pagado, estatus, fecha } = await request.json();

        if (isNaN(parseInt(id_prestamo, 10))) {
            return NextResponse.json({ error: 'Invalid id_prestamo' }, { status: 400 });
        }

        const data = await sql`
            UPDATE pago
            SET id_prestamo = ${id_prestamo}, metodo_de_pago = ${metodo_de_pago}, monto_pagado = ${monto_pagado}, estatus = ${estatus}, fecha = ${fecha}, updated_at = now()
            WHERE id = ${id}
            RETURNING id, id_prestamo, metodo_de_pago, monto_pagado, estatus, fecha;
        `;

        const result = data.rows;
        if (result.length === 0) {
            return NextResponse.json({ error: 'Pago not found' }, { status: 404 });
        }

        return NextResponse.json(result[0]);
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: 'Error updating pago' }, { status: 500 });
    }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        if (isNaN(parseInt(id, 10))) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        await sql`BEGIN`;

        try {
            // 1. Obtener detalles del pago
            const paymentResult = await sql`
                SELECT id_prestamo, monto_capital, monto_total
                FROM pago
                WHERE id = ${id};
            `;

            if (paymentResult.rows.length === 0) {
                throw new Error('Pago no encontrado');
            }

            const { id_prestamo, monto_capital } = paymentResult.rows[0];

            // 2. Obtener información del préstamo incluyendo el tipo
            const datosPrestamo = await sql`
                SELECT p.id, tp.nombre as tipo_prestamo_nombre
                FROM prestamo p
                LEFT JOIN tipo_prestamo tp ON p.id_tipo_prestamo = tp.id
                WHERE p.id = ${id_prestamo};
            `;

            if (datosPrestamo.rows.length === 0) {
                throw new Error('Préstamo no encontrado');
            }

            const { tipo_prestamo_nombre } = datosPrestamo.rows[0];

            const montoCapitalNum = parseFloat(monto_capital || 0);

            // 3. Revertir saldo del préstamo
            if (montoCapitalNum > 0) {
                await sql`
                    UPDATE prestamo 
                    SET saldo = saldo + ${montoCapitalNum}
                    WHERE id = ${id_prestamo};
                `;
            }

            // 4. Marcar la cuota como pendiente y desvincular el id_pago
            await sql`
                UPDATE cronograma_pagos 
                SET estado = 'pendiente', id_pago = NULL
                WHERE id_pago = ${id};
            `;

            // 5. Lógica específica para Réditos
            if (tipo_prestamo_nombre === 'Reditos') {
                if (montoCapitalNum > 0) {
                    await sql`
                        UPDATE prestamo 
                        SET monto = monto + ${montoCapitalNum}
                        WHERE id = ${id_prestamo};
                    `;
                }

                // Revertir cuotas que se marcaron como 'cancelado' a 'pendiente'
                await sql`
                    UPDATE cronograma_pagos 
                    SET estado = 'pendiente'
                    WHERE id_prestamo = ${id_prestamo} AND estado = 'cancelado';
                `;

                // Recalcular cronograma
                await updateReditosFutureSchedule(parseInt(id_prestamo));
            }

            // 6. Eliminar registro del pago
            const deleteResult = await sql`
                DELETE FROM pago WHERE id = ${id} RETURNING id;
            `;

            if (deleteResult.rows.length === 0) {
                throw new Error('Error al eliminar el registro de pago');
            }

            await sql`COMMIT`;

            return NextResponse.json({ message: 'Pago eliminado exitosamente' });
        } catch (error) {
            await sql`ROLLBACK`;
            throw error;
        }
    } catch (error) {
        console.error('Error al eliminar pago:', error);
        return NextResponse.json(
            { error: 'Error al eliminar pago: ' + (error instanceof Error ? error.message : 'Error desconocido') },
            { status: 500 }
        );
    }
}

