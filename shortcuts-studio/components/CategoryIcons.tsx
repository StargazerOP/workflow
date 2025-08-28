import { 
  Code2, 
  FileText, 
  Globe, 
  Database, 
  Zap, 
  Settings,
  Sparkles,
  Share2,
  Calendar,
  Image,
  Users,
  MapPin
} from "lucide-react";

export const categoryIcons: { [key: string]: React.ComponentType<{ className?: string }> } = {
  "Scripting": Code2,
  "Documents": FileText,
  "Web": Globe,
  "Data": Database,
  "Automation": Zap,
  "System": Settings,
  "Suggestion": Sparkles,
  "Sharing": Share2,
  "Calendar": Calendar,
  "Media": Image,
  "Contacts": Users,
  "Location": MapPin,
};

export function getCategoryIcon(category: string) {
  const IconComponent = categoryIcons[category] || Settings;
  return IconComponent;
}