import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';

export async function DELETE(
  request: Request, 
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  try {
    const { id_prestamo } = await params;

    // Validate ID
    if (isNaN(parseInt(id_prestamo, 10))) {
      return NextResponse.json({ error: 'Invalid id_prestamo' }, { status: 400 });
    }

    // Optional: Check if prestamo exists and get its information
    const prestamoExists = await sql`
      SELECT 
        p.id, 
        p.saldo,
        tp.nombre as tipo_prestamo_nombre
      FROM prestamo p
      LEFT JOIN tipo_prestamo tp ON p.id_tipo_prestamo = tp.id
      WHERE p.id = ${id_prestamo};
    `;

    if (prestamoExists.rows.length === 0) {
      return NextResponse.json({ error: 'Préstamo no encontrado' }, { status: 404 });
    }

    // const { saldo } = prestamoExists.rows[0];

    // Additional validation: Check if loan has outstanding balance
    // if (parseFloat(saldo) > 0) {
    //   return NextResponse.json({ 
    //     error: 'No se puede eliminar el préstamo porque tiene saldo pendiente' 
    //   }, { status: 400 });
    // }

    // Start transaction
    await sql`BEGIN`;

    try {
      // 1. Delete related records in order (child records first)

      // 1a. Delete payments (pagos)
      await sql`
        DELETE FROM pago 
        WHERE id_prestamo = ${id_prestamo};
      `;
      
      // 1b. Delete payment schedule (cronograma_pagos)
      await sql`
        DELETE FROM cronograma_pagos 
        WHERE id_prestamo = ${id_prestamo};
      `;

      // 1c. Delete loan-investor relations (prestamo_inversionista)
      await sql`
        DELETE FROM prestamo_inversionista 
        WHERE id_prestamo = ${id_prestamo};
      `;

      // 2. Finally delete the loan itself
      const deletedPrestamo = await sql`
        DELETE FROM prestamo 
        WHERE id = ${id_prestamo}
        RETURNING *;
      `;

      // Commit transaction
      await sql`COMMIT`;

      return NextResponse.json({
        message: 'Préstamo eliminado exitosamente',
        prestamo: deletedPrestamo.rows[0],
      }, { status: 200 });

    } catch (error) {
      // Rollback on error
      await sql`ROLLBACK`;
      throw error;
    }

  } catch (error) {
    console.error('Error eliminando préstamo:', error);
    return NextResponse.json(
      { 
        error: 'Error interno del servidor: ' + 
        (error instanceof Error ? error.message : 'Error desconocido') 
      },
      { status: 500 }
    );
  }
}