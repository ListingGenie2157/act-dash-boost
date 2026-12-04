import { Lightbulb } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { sanitizeHTML } from '@/lib/sanitize';

interface RuleCardProps {
  number: number;
  title: string;
  content: string;
}

export function RuleCard({ number, title, content }: RuleCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <Badge 
            variant="secondary" 
            className="h-10 w-10 rounded-full flex items-center justify-center text-lg font-bold"
          >
            {number}
          </Badge>
          <div className="flex items-center gap-2 flex-1">
            <Lightbulb className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">{title}</h3>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div 
          className="prose prose-sm max-w-none dark:prose-invert break-words overflow-hidden"
          dangerouslySetInnerHTML={{ __html: sanitizeHTML(content) }}
        />
      </CardContent>
    </Card>
  );
}
