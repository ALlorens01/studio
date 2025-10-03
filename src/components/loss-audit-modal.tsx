
"use client";

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, formatISO } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Project, LossReason, FutureAction } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
  reasonForLoss: z.enum(['Price', 'Competition', 'Timing'], {
    required_error: 'Debe seleccionar una razón.',
  }),
  futureAction: z.enum(['Final Close', 'Future Recontact'], {
    required_error: 'Debe seleccionar una acción futura.',
  }),
  closingNotes: z.string().min(10, { message: 'Las notas de cierre deben tener al menos 10 caracteres.' }),
  futureRecontactDate: z.date().optional(),
}).refine(data => {
  if (data.futureAction === 'Future Recontact') {
    return !!data.futureRecontactDate;
  }
  return true;
}, {
  message: 'Se requiere una fecha de recontacto para la acción futura.',
  path: ['futureRecontactDate'],
});

type LossAuditModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onSave: (
    projectId: string,
    reason: LossReason,
    action: FutureAction,
    notes: string,
    recontactDate?: string
  ) => void;
};

export default function LossAuditModal({ open, onOpenChange, project, onSave }: LossAuditModalProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        closingNotes: '',
    }
  });
  const { toast } = useToast();

  const futureAction = form.watch('futureAction');

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (!project) return;
    onSave(
      project.id,
      values.reasonForLoss as LossReason,
      values.futureAction as FutureAction,
      values.closingNotes,
      values.futureRecontactDate ? formatISO(values.futureRecontactDate) : undefined
    );
    form.reset();
    onOpenChange(false);
  }
  
  const handleOpenChange = (isOpen: boolean) => {
    if (open && !isOpen) {
        toast({
            variant: "destructive",
            title: "Auditoría Requerida",
            description: "Debe completar el formulario de auditoría de pérdida antes de cerrar."
        });
        return; // Prevent closing
    }
    onOpenChange(isOpen);
     if (!isOpen) {
      form.reset();
    }
  };


  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent 
        className="sm:max-w-lg border-amber-500"
        onInteractOutside={(e) => {
            e.preventDefault();
            toast({
                variant: "destructive",
                title: "Acción Requerida",
                description: "Por favor complete la auditoría de pérdida para continuar."
            });
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl flex items-center gap-2">
            <AlertTriangle className="text-amber-500" />
            Auditoría de Pérdida de Proyecto
          </DialogTitle>
          <DialogDescription>
            Por favor complete la siguiente información para el proyecto{' '}
            <span className="font-semibold">{project?.clientName}</span>.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="reasonForLoss"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Razón de la Pérdida</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccione una razón..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Price">Precio</SelectItem>
                      <SelectItem value="Competition">Competencia</SelectItem>
                      <SelectItem value="Timing">Tiempo</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="futureAction"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Acción Futura</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccione una acción..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Final Close">Cierre Definitivo</SelectItem>
                      <SelectItem value="Future Recontact">Recontacto Futuro</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {futureAction === 'Future Recontact' && (
              <FormField
                control={form.control}
                name="futureRecontactDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Fecha de Recontacto</FormLabel>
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
                          disabled={(date) => date < new Date()}
                          initialFocus
                          locale={es}
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <FormField
              control={form.control}
              name="closingNotes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas de Cierre</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Proporcione un resumen detallado del resultado, incluyendo competidores, razones específicas del cliente, y cualquier oportunidad potencial para el futuro."
                      rows={4}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit">Guardar Auditoría y Cerrar Proyecto</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
