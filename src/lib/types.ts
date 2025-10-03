import { Timestamp } from "firebase/firestore";

export type Status =
  | 'REVISION_GERENCIAL'
  | 'PENDING_CLIENT_INPUT'
  | 'INTERNAL_ELABORATION'
  | 'Quote Sent'
  | 'Follow-up in Progress'
  | 'Approved'
  | 'Closed (Lost)'
  | 'On Hold'
  | 'Closed';

export type Priority = 'High' | 'Medium' | 'Low' | 'Pending';

// This represents a denormalized user object, stored within a project.
export type User = {
  id: string;
  name: string;
  avatarUrl: string;
};

// This represents the user document stored in the /users collection in Firestore.
export type UserProfile = {
    uid: string;
    email: string;
    role: 'sales' | 'manager' | null;
    displayName: string;
    photoURL: string;
}

export type LossReason = 'Price' | 'Competition' | 'Timing';
export type FutureAction = 'Final Close' | 'Future Recontact';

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
  managerFeedback?: string;
  stagnationAuditLog?: string;
  reasonForLoss?: LossReason;
  futureAction?: FutureAction;
  closingNotes?: string;
  futureRecontactDate?: string; // ISO 8601 date string
};

export type AppNotification = {
    id: string;
    type: 'sync_request' | 'deadline_missed' | 'new_project';
    message: string;
    projectId: string;
    requestor: User;
    date: string; // ISO 8601 date string
    read: boolean;
}
