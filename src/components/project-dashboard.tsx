"use client";

import { useState, useMemo, useCallback, useEffect } from 'react';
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
  Bell,
  AlertCircle,
  Users,
  FileUp,
  Gavel,
} from 'lucide-react';
import {
  format,
  parseISO,
  differenceInDays,
  differenceInHours,
  formatDistanceToNow,
  isAfter,
} from 'date-fns';
import { useToast } from '@/hooks/use-toast';

import { projects as initialProjects, users as initialUsers } from '@/lib/data';
import type { Project, Status, User, Priority } from '@/lib/types';
import { cn } from '@/lib/utils';

import AddProjectDialog from './add-project-dialog';
import AiSuggestionModal from './ai-suggestion-modal';
import AssertiveInterventionModal from './assertive-intervention-modal';
import ManageEmployeesDialog from './manage-employees-dialog';
import ReviewQuoteModal from './review-quote-modal';
import ReassignProjectsDialog from './reassign-projects-dialog';

const statusStyles: { [key in Status]: string } = {
  'Quote Pending': 'bg-gray-200 text-gray-800',
  'Quote in Progress': 'bg-blue-200 text-blue-800',
  'Quote Sent': 'bg-indigo-200 text-indigo-800',
  'Follow-up in Progress': 'bg-purple-200 text-purple-800',
  Approved: 'bg-green-200 text-green-800',
  Rejected: 'bg-red-200 text-red-800',
  'On Hold': 'bg-yellow-200 text-yellow-800',
  Closed: 'bg-gray-500 text-white',
};

const priorityStyles: { [key in Priority]: string } = {
  High: 'border-red-500 text-red-500',
  Medium: 'border-yellow-500 text-yellow-500',
  Low: 'border-green-500 text-green-500',
};

export default function ProjectDashboard() {
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterPriority, setFilterPriority] = useState<Priority | 'all'>('all');
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [isAiModalOpen, setAiModalOpen] = useState(false);
  const [isInterventionModalOpen, setInterventionModalOpen] = useState(false);
  const [isManageEmployeesOpen, setManageEmployeesOpen] = useState(false);
  const [isReviewQuoteModalOpen, setReviewQuoteModalOpen] = useState(false);
  const [isReassignDialogOpen, setReassignDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60000); // Update every minute to re-evaluate time-based conditions
    return () => clearInterval(timer);
  }, []);

  const { toast } = useToast();

  const filteredProjects = useMemo(() => {
    return projects
      .filter((project) =>
        (project.clientName.toLowerCase().includes(searchQuery.toLowerCase()) || 
        project.assignedTo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.priority.toLowerCase().includes(searchQuery.toLowerCase()))
      )
      .filter(
        (project) =>
          filterAssignee === 'all' || project.assignedTo.id === filterAssignee
      ).filter(
        (project) => 
          filterPriority === 'all' || project.priority === filterPriority
      );
  }, [projects, searchQuery, filterAssignee, filterPriority]);

  const overdueQuoteProjects = useMemo(() => {
    if (!now) return [];
    return projects.filter(p => 
      (p.status === 'Quote Pending' || p.status === 'Quote in Progress') &&
      differenceInHours(now, parseISO(p.creationDate)) > 24
    );
  }, [projects, now]);

  const missedDeadlineProjects = useMemo(() => {
    if (!now) return [];
    return projects.filter(p => 
      isAfter(now, parseISO(p.deadline)) && 
      !['Approved', 'Rejected', 'Closed'].includes(p.status)
    );
  }, [projects, now]);
  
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
     if (!project.quoteUploaded) {
      toast({
        variant: 'destructive',
        title: 'Action Restricted',
        description: 'A quote document must be uploaded before changing the status.',
      });
      return;
    }
    if (!project.quoteApproved) {
      toast({
        variant: 'destructive',
        title: 'Action Restricted',
        description: 'The quote must be approved by a manager before changing the status.',
      });
      return;
    }
    
    const quoteSentDate = newStatus === 'Quote Sent' ? new Date().toISOString() : project.quoteSentDate;
    handleUpdateProject({ ...project, status: newStatus, quoteSentDate, lastInteractionDate: new Date().toISOString() });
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
    handleUpdateProject({ ...project, quoteUploaded: true, quoteFileName: 'quote.pdf' });
    toast({
      title: 'Quote Uploaded',
      description: `A mock quote has been attached to ${project.clientName}.`,
    });
  };
  
  const handleNeedsAttentionClick = (project: Project) => {
    setSelectedProject(project);
    setAiModalOpen(true);
  };
  
  const handleInterventionClick = (project: Project) => {
    setSelectedProject(project);
    setInterventionModalOpen(true);
  };
  
  const handleReviewQuoteClick = (project: Project) => {
    setSelectedProject(project);
    setReviewQuoteModalOpen(true);
  };

  const handleApproveQuote = (projectId: string) => {
    setProjects(prev => prev.map(p => p.id === projectId ? {...p, quoteApproved: true} : p));
    toast({
      title: 'Quote Approved',
      description: 'The quote has been approved and the status can now be updated.'
    });
    setReviewQuoteModalOpen(false);
  }
  
  const handleAddUser = (name: string) => {
    const newUser: User = {
      id: `user-${Date.now()}`,
      name,
      avatarUrl: `https://i.pravatar.cc/40?u=user-${Date.now()}`,
    };
    setUsers(prev => [...prev, newUser]);
    toast({
      title: 'Employee Added',
      description: `${name} has been added to the team.`,
    });
  };
  
  const handleDeleteUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    const assignedProjects = projects.filter(p => p.assignedTo.id === userId);
    
    if (assignedProjects.length > 0) {
      setUserToDelete(user);
      setReassignDialogOpen(true);
    } else {
      setUsers(prev => prev.filter(u => u.id !== userId));
      toast({
          title: 'Employee Deleted',
          description: `${user.name} has been removed from the team.`,
      });
    }
  };

  const handleReassignAndclose = (fromUserId: string, toUserId: string) => {
    const toUser = users.find(u => u.id === toUserId);
    if (!toUser) return;
    
    setProjects(prev => 
      prev.map(p => p.assignedTo.id === fromUserId ? {...p, assignedTo: toUser} : p)
    );

    const fromUser = users.find(u => u.id === fromUserId);
    setUsers(prev => prev.filter(u => u.id !== fromUserId));
    
    setReassignDialogOpen(false);
    setUserToDelete(null);

    toast({
      title: 'Projects Reassigned & Employee Deleted',
      description: `Projects from ${fromUser?.name} have been reassigned to ${toUser.name}, and the employee has been removed.`,
    });
  };

  const getNeedsAttention = (project: Project) => {
    if (!now) return false;
    const daysSince = differenceInDays(now, parseISO(project.lastInteractionDate));
    const daysToDeadline = differenceInDays(parseISO(project.deadline), now);
    
    if (project.status === 'Approved' || project.status === 'Rejected' || project.status === 'Closed') return false;

    if (project.status === 'Quote Sent' && daysSince > 7) return true;
    if (daysToDeadline < 5 && daysToDeadline >= 0) return true;
    if (daysSince > 14) return true;

    return false;
  };
  
  const getFollowUpPrompt = (project: Project) => {
    if (
      now &&
      project.status === 'Quote Sent' &&
      project.quoteSentDate &&
      differenceInHours(now, parseISO(project.quoteSentDate)) > 24 &&
      project.status !== 'Follow-up in Progress' &&
      project.status !== 'Closed'
    ) {
      return 'Client Contact Check: The client has not updated the status. Contact the client now to ensure continuity of the sales process. I suggest you schedule a follow-up call immediately.';
    }
    return null;
  };

  if (!now) {
    return null; // or a loading skeleton
  }

  return (
    <>
      <div className="space-y-4">
        {overdueQuoteProjects.length > 0 && (
          <Card className="border-red-500 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-700 flex items-center gap-2">
                <AlertCircle className="h-6 w-6" />
                URGENT ACTION: Unsent Quotes > 24 Hours
              </CardTitle>
              <CardDescription className="text-red-600">
                The following projects have quotes that have not been sent for over 24 hours.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm text-red-700">
                {overdueQuoteProjects.map(p => <li key={p.id}>{p.clientName} (Assigned to: {p.assignedTo.name})</li>)}
              </ul>
            </CardContent>
          </Card>
        )}

        {missedDeadlineProjects.length > 0 && (
          <Card className="border-orange-500 bg-orange-50">
            <CardHeader>
              <CardTitle className="text-orange-700 flex items-center gap-2">
                <AlertTriangle className="h-6 w-6" />
                Persistent Alert: Missed Deadlines
              </CardTitle>
              <CardDescription className="text-orange-600">
                The deadlines for these projects have passed. Update their status immediately.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 text-sm text-orange-700">
                {missedDeadlineProjects.map(p => <li key={p.id}>{p.clientName} - Deadline: {format(parseISO(p.deadline), 'MMM d, yyyy')}</li>)}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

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
                  placeholder="Filter by client, person, priority..."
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
              <Select value={filterPriority} onValueChange={(value) => setFilterPriority(value as Priority | 'all')}>
                <SelectTrigger className="w-full md:w-[180px]">
                  <SelectValue placeholder="Filter by priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="Low">Low</SelectItem>
                </SelectContent>
              </Select>
               <Button onClick={() => setManageEmployeesOpen(true)} variant="outline">
                <Users className="mr-2 h-4 w-4" />
                Manage Employees
              </Button>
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
                <TableHead>Client / Quote Title</TableHead>
                <TableHead>Assigned To</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Last Interaction</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProjects.map((project) => {
                const isOverdue = (project.status === 'Quote Pending' || project.status === 'Quote in Progress') && differenceInHours(now, parseISO(project.creationDate)) > 24;
                const followUpPrompt = getFollowUpPrompt(project);
                const canChangeStatus = project.quoteUploaded && project.quoteApproved;

                return (
                  <TableRow key={project.id} className={isOverdue ? 'bg-red-50' : ''}>
                    <TableCell className="font-medium">
                      <div>{project.clientName}</div>
                      <div className="text-xs text-muted-foreground">{project.quoteTitle}</div>
                      {followUpPrompt && (
                        <div className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                          <Bell className="h-3 w-3" />
                          {followUpPrompt}
                        </div>
                      )}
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
                      <Select 
                        value={project.status} 
                        onValueChange={(value: Status) => handleStatusChange(project, value)}
                        disabled={!canChangeStatus}
                      >
                          <SelectTrigger className="w-48 focus:ring-0 focus:ring-offset-0 border-0 shadow-none bg-transparent disabled:opacity-50 disabled:cursor-not-allowed">
                              <SelectValue>
                                  <Badge className={`${statusStyles[project.status]} hover:${statusStyles[project.status]}`}>{project.status}</Badge>
                              </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                              {Object.keys(statusStyles).map(status => (
                                  <SelectItem 
                                    key={status} 
                                    value={status}
                                  >
                                      <Badge className={`${statusStyles[status as Status]} hover:${statusStyles[status as Status]}`}>{status}</Badge>
                                  </SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                      {!canChangeStatus && (
                          <div className="text-xs text-muted-foreground mt-1">
                            {!project.quoteUploaded ? 'Upload quote to proceed.' : 'Awaiting manager approval.'}
                          </div>
                        )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>${project.estimatedValue.toLocaleString()}</span>
                      </div>
                    </TableCell>
                     <TableCell>
                      <Badge variant="outline" className={cn(priorityStyles[project.priority])}>{project.priority}</Badge>
                    </TableCell>
                    <TableCell>{format(parseISO(project.deadline), 'MMM d, yyyy')}</TableCell>
                     <TableCell>
                      {formatDistanceToNow(parseISO(project.lastInteractionDate), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {project.quoteUploaded && !project.quoteApproved && (
                           <Button variant="ghost" size="icon" onClick={() => handleReviewQuoteClick(project)}>
                             <Gavel className="h-5 w-5 text-blue-600" />
                             <span className="sr-only">Review Quote</span>
                           </Button>
                        )}
                        {isOverdue && (
                          <Button variant="ghost" size="icon" onClick={() => handleInterventionClick(project)}>
                            <AlertCircle className="h-5 w-5 text-red-600 animate-pulse" />
                            <span className="sr-only">CRITICAL: Quote Overdue</span>
                          </Button>
                        )}
                        {getNeedsAttention(project) && !isOverdue && (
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
                              <FileUp className="mr-2 h-4 w-4" />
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
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <AddProjectDialog open={isAddDialogOpen} onOpenChange={setAddDialogOpen} onAddProject={handleAddProject} users={users} />
      <ManageEmployeesDialog 
        open={isManageEmployeesOpen} 
        onOpenChange={setManageEmployeesOpen} 
        users={users}
        onAddUser={handleAddUser}
        onDeleteUser={handleDeleteUser}
      />
      {userToDelete && (
        <ReassignProjectsDialog
          open={isReassignDialogOpen}
          onOpenChange={setReassignDialogOpen}
          userToDelete={userToDelete}
          users={users.filter(u => u.id !== userToDelete.id)}
          projectsToReassign={projects.filter(p => p.assignedTo.id === userToDelete.id)}
          onReassignAndClose={handleReassignAndclose}
        />
      )}
      {selectedProject && <AiSuggestionModal open={isAiModalOpen} onOpenChange={setAiModalOpen} project={selectedProject} />}
      {selectedProject && <AssertiveInterventionModal open={isInterventionModalOpen} onOpenChange={setInterventionModalOpen} project={selectedProject} />}
      {selectedProject && <ReviewQuoteModal open={isReviewQuoteModalOpen} onOpenChange={setReviewQuoteModalOpen} project={selectedProject} onApproveQuote={handleApproveQuote} />}
    </>
  );
}
