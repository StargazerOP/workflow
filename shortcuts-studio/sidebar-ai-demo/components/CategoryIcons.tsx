import { 
  Database, 
  MessageSquare, 
  Zap, 
  Link2, 
  Lightbulb,
  FileText,
  Mail,
  Settings,
  Cloud,
  Code,
  BarChart3,
  Shield,
  Workflow
} from "lucide-react";

export function getCategoryIcon(category: string) {
  const iconMap: { [key: string]: typeof Database } = {
    "Data Processing": Database,
    "Communication": MessageSquare,
    "Automation": Zap,
    "Integration": Link2,
    "Suggestion": Lightbulb,
    "File Operations": FileText,
    "Email": Mail,
    "Scheduling": Settings,
    "Cloud Services": Cloud,
    "APIs": Code,
    "Analytics": BarChart3,
    "Security": Shield,
    "Workflows": Workflow,
  };

  return iconMap[category] || Database;
}