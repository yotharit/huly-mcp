export const C = {
  // Tracker
  Issue: 'tracker:class:Issue' as any,
  Project: 'tracker:class:Project' as any,
  Component: 'tracker:class:Component' as any,
  Milestone: 'tracker:class:Milestone' as any,
  IssueTemplate: 'tracker:class:IssueTemplate' as any,
  TimeSpendReport: 'tracker:class:TimeSpendReport' as any,
  IssueStatus: 'task:class:TaskType' as any,

  // Chunter (messaging)
  Channel: 'chunter:class:Channel' as any,
  DirectMessage: 'chunter:class:DirectMessage' as any,
  ChatMessage: 'chunter:class:ChatMessage' as any,
  ThreadMessage: 'chunter:class:ThreadMessage' as any,

  // Contact / CRM
  Person: 'contact:class:Person' as any,
  Organization: 'contact:class:Organization' as any,
  Member: 'contact:class:Member' as any,
  Channel_Contact: 'contact:class:Channel' as any,

  // Document
  Teamspace: 'document:class:Teamspace' as any,
  Document: 'document:class:Document' as any,

  // HR
  Department: 'hr:class:Department' as any,

  // Notification
  Notification: 'notification:class:CommonInboxNotification' as any,

  // Labels
  TagElement: 'tags:class:TagElement' as any,
  TagCategory: 'tags:class:TagCategory' as any,
  TagReference: 'tags:class:TagReference' as any,

  // QMS (test management)
  TestProject: 'qms:class:TestProject' as any,
  TestCase: 'qms:class:TestCase' as any,
  TestSuite: 'qms:class:TestSuite' as any,
  TestPlan: 'qms:class:TestPlan' as any,
  TestPlanItem: 'qms:class:TestPlanItem' as any,
  TestRun: 'qms:class:TestRun' as any,
  TestResult: 'qms:class:TestResult' as any,
  DefaultTestSuite: 'qms:ids:DefaultTestSuite' as any,

  // Task types (project type config)
  TaskType: 'task:class:TaskType' as any,
  ProjectType: 'task:class:ProjectType' as any,

  // Calendar
  Calendar: 'calendar:class:Calendar' as any,
  Event: 'calendar:class:Event' as any,
  ReccuringEvent: 'calendar:class:ReccuringEvent' as any,
  ReccuringInstance: 'calendar:class:ReccuringInstance' as any,
  TimeSpace: 'time:space:ToDos' as any,

  // Cards
  Card: 'card:class:Card' as any,
  CardSpace: 'card:class:CardSpace' as any,
  MasterTag: 'card:class:MasterTag' as any,

  // Attachments
  Attachment: 'attachment:class:Attachment' as any,

  // Activity
  ActivityMessage: 'activity:class:ActivityMessage' as any,
  DocUpdateMessage: 'activity:class:DocUpdateMessage' as any,

  // Documents - extras
  DocumentEmbedding: 'document:class:DocumentEmbedding' as any,
  InlineComment: 'document:class:InlineComment' as any,

  // Love (calendar-like work slots)
  WorkSlot: 'love:class:Room' as any,
  ToDo: 'time:class:ToDo' as any,
  CalendarWorkSlot: 'time:class:WorkSlot' as any,
} as const
