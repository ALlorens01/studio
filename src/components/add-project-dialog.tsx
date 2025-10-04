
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
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, formatISO } from 'date-fns';
import { es } from 'date-fns/locale';
import type { User, Project, UserProfile } from '@/lib/types';
import { useEffect, useState } from 'react';
import { useFirestore } from '@/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';


const formSchema = z.object({
  clientName: z.string().min(2, { message: 'El nombre del cliente debe tener al menos 2 caracteres.' }),
  quoteTitle: z.string().min(2, { message: 'El título de la cotización debe tener al menos 2 caracteres.' }),
  assignedToId: z.string({ required_error: 'Por favor, seleccione un vendedor.' }),
  deadline: z.date({ required_error: 'Se requiere una fecha de entrega.' }),
  estimatedValue: z.coerce.number().min(0, { message: 'El valor estimado debe ser un número positivo.' }),
  last3Interactions: z.string().optional(),
  quoteFile: z.any().optional(),
});

type AddProjectDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddProject: (project: Omit<Project, 'id'>) => void;
  currentUserProfile: UserProfile;
};

export default function AddProjectDialog({ open, onOpenChange, onAddProject, currentUserProfile }: AddProjectDialogProps) {
  const firestore = useFirestore();
  const [salesTeam, setSalesTeam] = useState<User[]>([]);
  const [areUsersLoading, setAreUsersLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      clientName: '',
      quoteTitle: '',
      estimatedValue: 0,
      last3Interactions: '',
    },
  });

  const isManager = currentUserProfile.role === 'manager';

  useEffect(() => {
    if (isManager && firestore) {
      const fetchUsers = async () => {
        setAreUsersLoading(true);
        try {
          const usersQuery = collection(firestore, 'users');
          const querySnapshot = await getDocs(usersQuery);
          const usersData = querySnapshot.docs.map(doc => doc.data() as UserProfile);
          const sales = usersData
            .filter(u => u.role === 'sales')
            .map(u => ({ id: u.uid, name: u.displayName, avatarUrl: u.photoURL }));
          setSalesTeam(sales);
        } catch (error) {
          console.error("Error fetching users:", error);
          const permissionError = new FirestorePermissionError({
            path: 'users',
            operation: 'list',
          });
          errorEmitter.emit('permission-error', permissionError);
        } finally {
          setAreUsersLoading(false);
        }
      };
      fetchUsers();
    } else if (!isManager) {
      setSalesTeam([{
        id: currentUserProfile.uid,
        name: currentUserProfile.displayName,
        avatarUrl: currentUserProfile.photoURL,
      }]);
    }
  }, [isManager, firestore, currentUserProfile]);

  useEffect(() => {
    if (open) {
      form.reset();
      if (!isManager) {
        form.setValue('assignedToId', currentUserProfile.uid);
      }
    }
  }, [isManager, currentUserProfile.uid, form, open]);


  function onSubmit(values: z.infer<typeof formSchema>) {
    const assignedToUser = salesTeam.find(u => u.id === values.assignedToId);
    
    if (!assignedToUser) {
        console.error("Selected salesperson not found.");
        // Optionally show a toast error to the user
        return;
    }

    const now = new Date();

    const newProject: Omit<Project, 'id'> = {
      clientName: values.clientName,
      quoteTitle: values.quoteTitle,
      assignedTo: assignedToUser,
      deadline: formatISO(values.deadline),
      estimatedValue: values.estimatedValue,
      priority: 'Pending', 
      status: 'REVISION_GERENCIAL',
      quoteUploaded: !!values.quoteFile?.[0]?.name,
      quoteFileName: values.quoteFile?.[0]?.name || '',
      quoteApproved: false,
      lastInteractionDate: formatISO(now),
      creationDate: formatISO(now),
      last3Interactions: values.last3Interactions || 'Contacto inicial.',
      clientProfile: `Perfil del cliente para ${values.clientName}.`,
      projectDetails: `Nuevo proyecto para ${values.clientName} con una cotización de $${values.estimatedValue}.`,
    };

    onAddProject(newProject);
    
    form.reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle className="font-headline">Añadir Nuevo Proyecto</DialogTitle>
          <DialogDescription>
            Rellene los detalles a continuación para crear un nuevo proyecto de ventas. El proyecto será enviado a revisión gerencial.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="clientName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre del Cliente</FormLabel>
                    <FormControl>
                      <Input placeholder="Innovate Corp" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="quoteTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Título de la Cotización</FormLabel>
                    <FormControl>
                      <Input placeholder="Solución Empresarial Q4" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
                {isManager ? (
                  <FormField
                    control={form.control}
                    name="assignedToId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Asignado a</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger disabled={areUsersLoading}>
                                <SelectValue placeholder={areUsersLoading ? "Cargando..." : "Seleccione un vendedor"} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {areUsersLoading ? (
                                <div className="flex items-center justify-center p-2">
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                </div>
                              ) : (
                                salesTeam.map(user => (
                                  <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : (
                  <FormField
                    control={form.control}
                    name="assignedToId"
                    render={({ field }) => (
                      <FormItem className="hidden">
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name="estimatedValue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor Estimado</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="50000" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
            </div>
             <FormField
              control={form.control}
              name="deadline"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Fecha Límite</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={'outline'}
                          className={cn(
                            'w-full pl-3 text-left font-normal',
                            !field.value && 'text-muted-foreground'
                          )}
                        >
                          {field.value ? (
                            format(field.value, 'PPP', { locale: es })
                          ) : (
                            <span>Elige una fecha</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date < new Date(new Date().setHours(0,0,0,0))
                        }
                        initialFocus
                        locale={es}
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="last3Interactions"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Últimas Interacciones Clave</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Ej: 'Llamada 10/10, se dejó VM'" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="quoteFile"
              render={({ field }) => (
                  <FormItem>
                  <FormLabel>Adjuntar Cotización (Opcional)</FormLabel>
                  <FormControl>
                      <Input type="file" accept=".pdf" onChange={(e) => field.onChange(e.target.files)} />
                  </FormControl>
                  <FormMessage />
                  </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit">Enviar a Revisión</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

    