export type Status =
  | 'Quote Pending'
  | 'Quote in Progress'
  | 'Quote Sent'
  | 'Approved'
  | 'Rejected'
  | 'On Hold';

export type User = {
  id: string;
  name: string;
  avatarUrl: string;
};

export type Project = {
  id: string;
  clientName: string;
  assignedTo: User;
  status: Status;
  deadline: string; // ISO 8601 date string
  quoteAmount: number;
  quoteUploaded: boolean;
  lastInteractionDate: string; // ISO 8601 date string
  clientProfile: string;
  interactionHistory: string;
  projectDetails: string;
};
