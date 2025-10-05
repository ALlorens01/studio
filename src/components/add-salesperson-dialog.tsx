
"use client";

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { UserProfile } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';

const COMPANY_DOMAIN = '@ciclo.pro';
const emailValidation = (email: string) => email.endsWith(COMPANY_DOMAIN);

const formSchema = z.object({
  displayName: z.string().min(2, { message: 'El nombre debe tener al menos 2 caracteres.' }),
  email: z.string().email({ message: 'Por favor, ingrese un correo electrónico válido.' }).refine(emailValidation, {
    message: `Solo se permiten correos del dominio ${COMPANY_DOMAIN}.`
  }),
});

type AddSalespersonDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddSalesperson: (salesperson: Omit<UserProfile, 'role'> & {uid: string}) => void;
};

export default function AddSalespersonDialog({ open, onOpenChange, onAddSalesperson }: AddSalespersonDialogProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      displayName: '',
      email: '',
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    // In a real app, the UID would come from Firebase Auth after the user signs up.
    // For this prototype, we'll generate a unique ID, and the email will be the key
    // for when the real user logs in with Google. The system would then match the
    // email and assign the correct UID.
    const tempUid = uuidv4();
    
    const newSalesperson: Omit<UserProfile, 'role'> & {uid: string} = {
      uid: tempUid,
      displayName: values.displayName,
      email: values.email,
      photoURL: `https://i.pravatar.cc/40?u=${tempUid}`,
    };

    onAddSalesperson(newSalesperson);
    form.reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-headline">Añadir Nuevo Vendedor</DialogTitle>
          <DialogDescription>
            Complete los detalles para añadir un nuevo miembro al equipo de ventas.
            El vendedor podrá iniciar sesión con su cuenta de Google.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre Completo</FormLabel>
                  <FormControl>
                    <Input placeholder="Juan Pérez" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Correo Electrónico (Google)</FormLabel>
                  <FormControl>
                    <Input placeholder={`juan.perez${COMPANY_DOMAIN}`} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit">Añadir Vendedor</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

    