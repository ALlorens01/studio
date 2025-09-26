export type Status =
  | 'Quote Pending'
  | 'Quote in Progress'
  | 'Quote Sent'
  | 'Follow-up in Progress'
  | 'Approved'
  | 'Rejected'
  | 'On Hold'
  | 'Closed';

export type Priority = 'High' | 'Medium' | 'Low';

export type User = {
  id: string;
  name: string;
  avatarUrl: string;
};

export type Project = {
  id: string;
  clientName: string;
  quoteTitle: string;
  assignedTo: User;
  status: Status;
  priority: Priority;
  deadline: string; // ISO 8601 date string
  estimatedValue: number;
  quoteUploaded: boolean;
  quoteFileName?: string;
  quoteApproved: boolean;
  lastInteractionDate: string; // ISO 8601 date string
  last3Interactions: string;
  projectDetails: string;
  creationDate: string; // ISO 8601 date string
  quoteSentDate?: string; // ISO 8601 date string
  clientProfile: string;
};
