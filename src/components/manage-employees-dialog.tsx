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
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlusCircle, Trash2, UserPlus } from 'lucide-react';
import type { User } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

type ManageEmployeesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: User[];
  onAddUser: (name: string) => void;
  onDeleteUser: (userId: string) => void;
};

export default function ManageEmployeesDialog({
  open,
  onOpenChange,
  users,
  onAddUser,
  onDeleteUser,
}: ManageEmployeesDialogProps) {
  const [newUserName, setNewUserName] = useState('');
  const { toast } = useToast();

  const handleAdd = () => {
    if (newUserName.trim() === '') {
      toast({
        variant: 'destructive',
        title: 'Invalid Name',
        description: 'Employee name cannot be empty.',
      });
      return;
    }
    onAddUser(newUserName);
    setNewUserName('');
  };

  const handleDelete = (userId: string) => {
    onDeleteUser(userId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl">Manage Employees</DialogTitle>
          <DialogDescription>
            Add or remove employees from your sales team.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="flex items-center gap-2">
            <Input
              placeholder="New employee name..."
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            />
            <Button onClick={handleAdd} size="icon">
              <UserPlus className="h-4 w-4" />
              <span className="sr-only">Add Employee</span>
            </Button>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            <h3 className="text-sm font-medium text-muted-foreground">Current Employees</h3>
            {users.map((user) => (
              <div key={user.id} className="flex items-center justify-between p-2 rounded-md hover:bg-muted">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={user.avatarUrl} alt={user.name} />
                    <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{user.name}</span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(user.id)} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Delete {user.name}</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} variant="outline">Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
