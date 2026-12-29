import Link from "next/link";

const QUICK_LINKS = [
  {
    title: "Préstamos",
    description: "Consulta, crea y da seguimiento a préstamos activos y cronogramas.",
    href: "/prestamo",
    action: "Ver préstamos",
  },
  {
    title: "Pagos",
    description: "Revisa el historial de pagos realizados y abonos a capital e intereses.",
    href: "/pago",
    action: "Ver pagos",
  },
  {
    title: "Liquidaciones",
    description: "Administra pagos, reinversiones y comisiones 1-a-1 a inversionistas e intermediarios.",
    href: "/liquidaciones",
    action: "Ver liquidaciones",
  },
  {
    title: "Clientes",
    description: "Administra el directorio de clientes, datos de contacto y ocupación.",
    href: "/cliente",
    action: "Ver clientes",
  },
  {
    title: "Inversionistas",
    description: "Gestiona los inversionistas y el capital disponible para fondeo.",
    href: "/inversionista",
    action: "Ver inversionistas",
  },
  {
    title: "Intermediarios",
    description: "Registra y consulta los intermediarios asociados a los préstamos.",
    href: "/intermediario",
    action: "Ver intermediarios",
  },
  {
    title: "Avales",
    description: "Administra los avales y garantías vinculadas a cada operación.",
    href: "/aval",
    action: "Ver avales",
  },
  {
    title: "Calculadora",
    description: "Simula cuotas, intereses totales y tablas de amortización.",
    href: "/calculadora",
    action: "Abrir calculadora",
  },
  {
    title: "Usuarios",
    description: "Crea y administra las cuentas de administradores del sistema.",
    href: "/usuario",
    action: "Ver usuarios",
  },
  {
    title: "Actividad",
    description: "Consulta la bitácora de cambios, pagos y operaciones por administrador.",
    href: "/actividad",
    action: "Ver bitácora",
  },
];

export default function Home() {
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm p-6 lg:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Bienvenido a Admin Préstamos
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Selecciona un módulo para administrar préstamos, pagos, clientes e inversionistas.
          </p>
        </div>
        <Link
          href="/prestamo/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 whitespace-nowrap"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          Registrar Préstamo
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group bg-white border border-gray-200/80 rounded-2xl p-6 shadow-sm hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
          >
            <div>
              <h2 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                {item.title}
              </h2>
              <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">
                {item.description}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600">
              {item.action}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
