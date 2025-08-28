export interface SidebarData {
  [category: string]: {
    [subcategory: string]: string[];
  };
}

export const sidebarData: SidebarData = {
  "Data Processing": {
    "File Operations": ["File Reader", "File Writer", "File Converter", "File Merger"],
    "Data Transformation": ["JSON Parser", "CSV Converter", "XML Transformer", "Data Mapper"],
    "Data Validation": ["Schema Validator", "Data Cleaner", "Duplicate Remover", "Format Checker"]
  },
  "Communication": {
    "Email": ["Email Sender", "Email Parser", "Email Template", "Email Scheduler"],
    "Notifications": ["Push Notification", "SMS Sender", "Slack Message", "Discord Webhook"],
    "APIs": ["REST Call", "GraphQL Query", "Webhook Trigger", "API Response Parser"]
  },
  "Automation": {
    "Scheduling": ["Cron Job", "Timer", "Delay", "Recurring Task"],
    "Monitoring": ["Health Check", "Log Monitor", "Error Handler", "Performance Tracker"],
    "Workflows": ["Conditional Logic", "Loop Iterator", "Decision Tree", "Parallel Executor"]
  },
  "Integration": {
    "Cloud Services": ["AWS S3", "Google Drive", "Dropbox", "Azure Blob"],
    "Databases": ["MySQL Query", "MongoDB Operation", "Redis Cache", "PostgreSQL"],
    "Third Party": ["Zapier Trigger", "IFTTT Action", "GitHub API", "Stripe Payment"]
  }
};