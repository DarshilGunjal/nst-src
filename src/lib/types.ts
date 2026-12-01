export const BATCHES = ['Ramanujan', 'Turing', 'Hopper'] as const;
export type Batch = (typeof BATCHES)[number];

export const ISSUE_DOMAINS = [
  'Student Experience & Welfare',
  'Hostel & Residential Life',
  'Clubs & Organisations',
  'Events & Culture',
] as const;
export type IssueDomain = (typeof ISSUE_DOMAINS)[number];

export const DOMAIN_SUBCATEGORIES: Record<IssueDomain, readonly string[]> = {
  'Student Experience & Welfare': ['Food', 'Transport', 'Safety', 'Accessibility'],
  'Hostel & Residential Life': ['Maintenance', 'Cleanliness', 'Security'],
  'Clubs & Organisations': ['Funding & Budget', 'Space & Labs', 'Governance', 'Cross-Club Collaboration'],
  'Events & Culture': ['Campus Fests', 'Inter-Collegiate', 'Cultural Nights', 'Scheduling & Noise'],
};

export const ISSUE_STATUSES = [
  'Submitted',
  'Under Review',
  'Escalated to NST Management',
  'Resolved',
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const ISSUE_URGENCIES = ['Standard', 'Priority', 'Urgent'] as const;
export type IssueUrgency = (typeof ISSUE_URGENCIES)[number];

export const EVENT_CATEGORIES = [
  'Campus Fest',
  'Inter-Collegiate',
  'Club Activity',
  'Town Hall',
  'Workshop',
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const OPPORTUNITY_DOMAINS = [
  'Competition',
  'Internship',
  'Volunteering',
  'Entrepreneurship',
  'Leadership',
] as const;
export type OpportunityDomain = (typeof OPPORTUNITY_DOMAINS)[number];

export type UserRole = 'student' | 'src_admin';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  batch: Batch;
  role: UserRole;
  portfolioTitle: string | null;
  hostelBlock: string | null;
}

export interface IssueCommentDTO {
  id: string;
  issueId: string;
  authorDisplay: string;
  authorRole: UserRole;
  body: string;
  createdAt: string;
}

export interface IssueDTO {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  domain: IssueDomain;
  subCategory: string;
  batch: Batch;
  locationTag: string | null;
  urgency: IssueUrgency;
  status: IssueStatus;
  isAnonymous: boolean;
  authorDisplay: string;
  authorAuditHash: string;
  isOwner: boolean;
  upvotes: number;
  hasUpvoted: boolean;
  mergedIntoId: string | null;
  mergedIntoTicketCode: string | null;
  mergedCount: number;
  adminResponse: string | null;
  adminResponderName: string | null;
  adminResponderRole: string | null;
  createdAt: string;
  updatedAt: string;
  comments: IssueCommentDTO[];
}

export interface TownHallQuestionDTO {
  id: string;
  townHallId: string;
  authorDisplay: string;
  batch: Batch;
  question: string;
  status: 'Queued' | 'Addressed';
  upvotes: number;
  createdAt: string;
}

export interface TownHallDTO {
  id: string;
  title: string;
  sessionCode: string;
  scheduledAt: string;
  venue: string;
  status: 'Upcoming' | 'Completed';
  agenda: string[];
  minutesTitle: string | null;
  minutesSummary: string | null;
  attendeeCount: number;
  questions: TownHallQuestionDTO[];
}

export interface ChangelogEntryDTO {
  id: string;
  changelogCode: string;
  youSaid: string;
  weDid: string;
  domain: IssueDomain;
  impactMetric: string;
  linkedTicketsCount: number;
  publishedBy: string;
  effectiveDate: string;
}

export interface CampusEventDTO {
  id: string;
  eventCode: string;
  title: string;
  category: EventCategory;
  organizer: string;
  batchScope: Batch | 'All Cohorts';
  startAt: string;
  endAt: string;
  venue: string;
  description: string;
  rsvpCount: number;
  hasRsvped: boolean;
  registrationRequired: boolean;
}

export interface ClubDTO {
  id: string;
  slug: string;
  name: string;
  category: string;
  batchFocus: string;
  leadName: string;
  leadBatch: Batch;
  leadEmail: string;
  memberCount: number;
  meetingCadence: string;
  annualGoals: string[];
  resourceNeeds: string[];
  description: string;
}

export interface ClubProposalDTO {
  id: string;
  proposalCode: string;
  clubId: string | null;
  clubName: string | null;
  proposalType: 'Collaboration' | 'New Initiative' | 'Resource Request';
  title: string;
  summary: string;
  requestedResources: string;
  proposerName: string;
  proposerBatch: Batch;
  status: 'Pending Review' | 'Approved' | 'In Discussion' | 'Archived';
  createdAt: string;
}

export interface OpportunityDTO {
  id: string;
  oppCode: string;
  title: string;
  organization: string;
  domain: OpportunityDomain;
  deadline: string;
  isRolling: boolean;
  stipendOrPrize: string;
  eligibility: string;
  applyUrl: string;
  summary: string;
  tags: string[];
  bookmarkCount: number;
  hasBookmarked: boolean;
  createdAt: string;
}

export interface RealtimeMessage {
  type:
    | 'connected'
    | 'issue:created'
    | 'issue:updated'
    | 'issue:upvoted'
    | 'issue:merged'
    | 'issue:commented'
    | 'event:created'
    | 'event:rsvp'
    | 'opportunity:created'
    | 'changelog:created'
    | 'proposal:updated'
    | 'townhall:question';
  payload: Record<string, unknown>;
  timestamp: string;
}
