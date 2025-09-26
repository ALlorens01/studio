"use client";

import { useState, useMemo, useCallback } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertTriangle,
  MoreHorizontal,
  PlusCircle,
  Search,
} from 'lucide-react';
import {
  format,
  parseISO,
  differenceInDays,
  formatDistanceToNow,
} from 'date-fns';
import { useToast } from '@/hooks/use-toast';

import { projects as initialProjects, users } from '@/lib/data';
import type { Project, Status, User } from '@/lib/types';

import AddProjectDialog from './add-project-dialog';
import AiSuggestionModal from './ai-suggestion-modal';

const statusStyles: { [key in Status]: string } = {
  'Quote Pending': 'bg-gray-200 text-gray-800',
  'Quote in Progress': 'bg-blue-200 text-blue-800',
  'Quote Sent': 'bg-indigo-200 text-indigo-800',
  Approved: 'bg-green-200 text-green-800',
  Rejected: 'bg-red-200 text-red-800',
  'On Hold': 'bg-yellow-200 text-yellow-800',
};

export default function ProjectDashboard() {
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [isAiModalOpen, setAiModalOpen] = useState(false);
  const [selectedProjectForAI, setSelectedProjectForAI] =
    useState<Project | null>(null);
  const { toast } = useToast();

  const filteredProjects = useMemo(() => {
    return projects
      .filter((project) =>
        project.clientName.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .filter(
        (project) =>
          filterAssignee === 'all' || project.assignedTo.id === filterAssignee
      );
  }, [projects, searchQuery, filterAssignee]);

  const handleUpdateProject = useCallback(
    (updatedProject: Project) => {
      setProjects((prevProjects) =>
        prevProjects.map((p) =>
          p.id === updatedProject.id ? updatedProject : p
        )
      );
    },
    []
  );

  const handleStatusChange = (project: Project, newStatus: Status) => {
    if (newStatus === 'Quote Sent' && !project.quoteUploaded) {
      toast({
        variant: 'destructive',
        title: 'Action Restricted',
        description: 'Please upload a quote document before marking as "Quote Sent".',
      });
      return;
    }
    handleUpdateProject({ ...project, status: newStatus });
    toast({
      title: 'Status Updated',
      description: `${project.clientName}'s status changed to ${newStatus}.`,
    });
  };

  const handleAddProject = (newProject: Omit<Project, 'id'>) => {
    const projectWithId = { ...newProject, id: `proj-${Date.now()}` };
    setProjects((prev) => [projectWithId, ...prev]);
    toast({
      title: 'Project Added',
      description: `${newProject.clientName} has been added successfully.`,
    });
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
     toast({
      title: 'Project Deleted',
      description: `The project has been successfully deleted.`,
    });
  }

  const handleSimulateUpload = (project: Project) => {
    handleUpdateProject({ ...project, quoteUploaded: true });
    toast({
      title: 'Quote Uploaded',
      description: `A mock quote has been attached to ${project.clientName}.`,
    });
  };
  
  const handleNeedsAttentionClick = (project: Project) => {
    setSelectedProjectForAI(project);
    setAiModalOpen(true);
  };

  const getNeedsAttention = (project: Project) => {
    const daysSince = differenceInDays(new Date(), parseISO(project.lastInteractionDate));
    const daysToDeadline = differenceInDays(parseISO(project.deadline), new Date());
    
    if (project.status === 'Approved' || project.status === 'Rejected') return false;

    if (project.status === 'Quote Sent' && daysSince > 7) return true;
    if (daysToDeadline < 5 && daysToDeadline > 0) return true;
    if (daysSince > 14) return true;

    return false;
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <CardTitle className="font-headline text-3xl">Collaboration View</CardTitle>
              <CardDescription>
                An overview of all ongoing sales projects.
              </CardDescription>
            </div>
            <div className="flex flex-col md:flex-row items-start md:items-center gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Filter by client..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Select value={filterAssignee} onValueChange={setFilterAssignee}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <SelectValue placeholder="Filter by person" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Salespeople</SelectItem>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
               <Button onClick={() => setAddDialogOpen(true)} className="w-full md:w-auto">
                <PlusCircle className="mr-2 h-4 w-4" />
                Add Project
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Assigned To</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Quote</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Last Interaction</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProjects.map((project) => (
                <TableRow key={project.id}>
                  <TableCell className="font-medium">
                    {project.clientName}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={project.assignedTo.avatarUrl} alt={project.assignedTo.name} />
                        <AvatarFallback>{project.assignedTo.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <span>{project.assignedTo.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Select value={project.status} onValueChange={(value: Status) => handleStatusChange(project, value)}>
                        <SelectTrigger className="w-48 focus:ring-0 focus:ring-offset-0 border-0 shadow-none bg-transparent">
                            <SelectValue>
                                <Badge className={`${statusStyles[project.status]} hover:${statusStyles[project.status]}`}>{project.status}</Badge>
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {Object.keys(statusStyles).map(status => (
                                <SelectItem 
                                  key={status} 
                                  value={status} 
                                  disabled={status === 'Quote Sent' && !project.quoteUploaded}
                                >
                                    <Badge className={`${statusStyles[status as Status]} hover:${statusStyles[status as Status]}`}>{status}</Badge>
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span>${project.quoteAmount.toLocaleString()}</span>
                      {!project.quoteUploaded && (
                        <Button variant="outline" size="sm" onClick={() => handleSimulateUpload(project)}>Upload</Button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{format(parseISO(project.deadline), 'MMM d, yyyy')}</TableCell>
                   <TableCell>
                    {formatDistanceToNow(parseISO(project.lastInteractionDate), { addSuffix: true })}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getNeedsAttention(project) && (
                        <Button variant="ghost" size="icon" onClick={() => handleNeedsAttentionClick(project)}>
                          <AlertTriangle className="h-5 w-5 text-yellow-600 animate-pulse" />
                           <span className="sr-only">Needs Attention</span>
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleSimulateUpload(project)}>
                            Upload Quote
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteProject(project.id)}>
                            Delete Project
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <AddProjectDialog open={isAddDialogOpen} onOpenChange={setAddDialogOpen} onAddProject={handleAddProject} users={users} />
      {selectedProjectForAI && <AiSuggestionModal open={isAiModalOpen} onOpenChange={setAiModalOpen} project={selectedProjectForAI} />}
    </>
  );
}
