import { BotMessageSquare } from 'lucide-react';
import Link from 'next/link';

export default function AppHeader() {
  return (
    <header className="flex h-16 items-center border-b bg-card px-4 md:px-6">
      <Link
        href="#"
        className="flex items-center gap-2 text-lg font-semibold md:text-base"
        prefetch={false}
      >
        <BotMessageSquare className="h-8 w-8 text-primary" />
        <h1 className="font-headline text-xl">Asistente de Gestión de Ventas</h1>
      </Link>
    </header>
  );
}
