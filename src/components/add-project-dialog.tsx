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
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, formatISO } from 'date-fns';
import type { User, Project, Priority } from '@/lib/types';

const formSchema = z.object({
  clientName: z.string().min(2, { message: 'Client name must be at least 2 characters.' }),
  quoteTitle: z.string().min(2, { message: 'Quote title must be at least 2 characters.' }),
  assignedToId: z.string({ required_error: 'Please select a salesperson.' }),
  deadline: z.date({ required_error: 'A deadline date is required.' }),
  estimatedValue: z.coerce.number().min(0, { message: 'Estimated value must be a positive number.' }),
  priority: z.enum(['High', 'Medium', 'Low']),
  last3Interactions: z.string().optional(),
  quoteFile: z.any().optional(),
});

type AddProjectDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddProject: (project: Omit<Project, 'id'>) => void;
  users: User[];
};

export default function AddProjectDialog({ open, onOpenChange, onAddProject, users }: AddProjectDialogProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      clientName: '',
      quoteTitle: '',
      estimatedValue: 0,
      priority: 'Medium',
      last3Interactions: '',
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    const assignedTo = users.find(u => u.id === values.assignedToId);
    if (!assignedTo) return;

    const now = new Date();
    const newProject: Omit<Project, 'id'> = {
      clientName: values.clientName,
      quoteTitle: values.quoteTitle,
      assignedTo,
      deadline: formatISO(values.deadline),
      estimatedValue: values.estimatedValue,
      priority: values.priority,
      status: 'Quote Pending',
      quoteUploaded: !!values.quoteFile?.[0]?.name,
      quoteFileName: values.quoteFile?.[0]?.name,
      quoteApproved: false,
      lastInteractionDate: formatISO(now),
      creationDate: formatISO(now),
      last3Interactions: values.last3Interactions || 'Initial contact.',
      // Mock AI-related fields
      clientProfile: `Client profile for ${values.clientName}.`,
      projectDetails: `New project for ${values.clientName} with a quote of $${values.estimatedValue}.`,
    };

    onAddProject(newProject);
    form.reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle className="font-headline">Add New Project</DialogTitle>
          <DialogDescription>
            Fill in the details below to create a new sales project.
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
                    <FormLabel>Client Name</FormLabel>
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
                    <FormLabel>Quote Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Q4 Enterprise Solution" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="assignedToId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assigned To</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a salesperson" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {users.map(user => (
                        <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="estimatedValue"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estimated Value</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="50000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Low">Low</SelectItem>
                      </SelectContent>
                    </Select>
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
                  <FormLabel>Deadline</FormLabel>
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
                            format(field.value, 'PPP')
                          ) : (
                            <span>Pick a date</span>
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
                          date < new Date() || date < new Date('1900-01-01')
                        }
                        initialFocus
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
                  <FormLabel>Last 3 Interactions</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., 'Called 10/10, left VM'" {...field} />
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
                  <FormLabel>Attach Quote (PDF)</FormLabel>
                  <FormControl>
                      <Input type="file" accept=".pdf" onChange={(e) => field.onChange(e.target.files)} />
                  </FormControl>
                  <FormMessage />
                  </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit">Create Project</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
