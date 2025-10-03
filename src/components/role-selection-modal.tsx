"use client";

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { UserCheck, Briefcase } from 'lucide-react';

type RoleSelectionModalProps = {
  onSelectRole: (role: 'sales' | 'manager') => void;
};

export default function RoleSelectionModal({ onSelectRole }: RoleSelectionModalProps) {
  const [selectedRole, setSelectedRole] = useState<'sales' | 'manager' | null>(null);

  return (
    <Dialog open={true}>
      <DialogContent 
        className="sm:max-w-md"
        onInteractOutside={(e) => e.preventDefault()}
        hideCloseButton={true}
      >
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl">¡Bienvenido! Por favor, seleccione su rol</DialogTitle>
          <DialogDescription>
            Esta es una configuración única para personalizar su experiencia. Esto no se puede cambiar más tarde.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-around py-6">
          <Button
            variant={selectedRole === 'sales' ? 'default' : 'outline'}
            className="h-24 w-32 flex flex-col gap-2"
            onClick={() => setSelectedRole('sales')}
          >
            <UserCheck className="h-8 w-8" />
            <span>Fuerza de Ventas</span>
          </Button>
          <Button
            variant={selectedRole === 'manager' ? 'default' : 'outline'}
            className="h-24 w-32 flex flex-col gap-2"
            onClick={() => setSelectedRole('manager')}
          >
            <Briefcase className="h-8 w-8" />
            <span>Gerencia</span>
          </Button>
        </div>
        <DialogFooter>
          <Button 
            onClick={() => selectedRole && onSelectRole(selectedRole)}
            disabled={!selectedRole}
            className="w-full"
          >
            Confirmar y Continuar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
