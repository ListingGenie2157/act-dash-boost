import { 
  Home, BookOpen, Timer, PlayCircle, Calculator, TrendingDown,
  BarChart3, History, Target, FileText, Settings, Users, FlaskConical,
  Upload, Code, LogOut, ChevronDown, XCircle, RotateCcw
} from 'lucide-react';
import { NavLink } from '@/components/NavLink';
import { PreppitLogo } from '@/components/PreppitLogo';
import { useIsAdmin } from '@/hooks/queries/useIsAdmin';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarFooter, SidebarHeader, useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

const studyItems = [
  { title: 'Dashboard', url: '/dashboard', icon: Home, end: true },
  { title: 'Lessons Library', url: '/lessons', icon: BookOpen },
  { title: 'Pacing Lab', url: '/pacing-lab', icon: Timer },
  { title: 'Practice Tests', url: '/simulation', icon: PlayCircle },
  { title: 'Calculator Lab', url: '/calculator-lab', icon: Calculator },
  { title: 'Weak Areas', url: '/weak-areas', icon: TrendingDown },
];

const progressItems = [
  { title: 'Analytics', url: '/analytics', icon: BarChart3 },
  { title: 'Drill History', url: '/drill-history', icon: History },
  { title: 'Mastery Tracker', url: '/analytics', icon: Target },
];

const reviewItems = [
  { title: 'Missed Questions', url: '/review/missed', icon: XCircle },
  { title: 'Spaced Repetition', url: '/review/spaced', icon: RotateCcw },
];

const resourceItems = [
  { title: 'English', url: '/cheatsheets/english', icon: FileText },
  { title: 'Math', url: '/cheatsheets/math', icon: FileText },
  { title: 'Reading', url: '/cheatsheets/reading', icon: FileText },
  { title: 'Science', url: '/cheatsheets/science', icon: FileText },
];

const settingsItems = [
  { title: 'Study Plan', url: '/plan', icon: Settings },
  { title: 'Parent Portal', url: '/parent-portal', icon: Users },
  { title: 'Diagnostic', url: '/diagnostic', icon: FlaskConical },
];

const adminItems = [
  { title: 'Import Questions', url: '/admin-import', icon: Upload },
  { title: 'Import Lessons', url: '/admin-lesson-import', icon: Upload },
  { title: 'Skill Codes', url: '/admin/skill-codes', icon: Code },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const { data: isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast({ title: 'Logged out', description: 'You have been successfully logged out.' });
      navigate('/login');
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to log out. Please try again.', variant: 'destructive' });
    }
  };

  const navClassName = "flex items-center gap-2 transition-colors hover:bg-sidebar-accent hover:text-white";
  const activeClassName = "bg-white !text-navy font-bold hover:!bg-white [&_svg]:text-trail-ink";

  const renderSection = (label: string, items: typeof studyItems) => (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild>
                <NavLink to={item.url} end={item.end} className={navClassName} activeClassName={activeClassName}>
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.title}</span>}
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <NavLink to="/dashboard" className="flex items-center gap-2.5 text-white" aria-label="Preppit dashboard">
          <PreppitLogo onNavy showWord={!collapsed} className="text-xl" />
        </NavLink>
      </SidebarHeader>

      <SidebarContent>
        {renderSection('Study & Practice', studyItems)}
        {renderSection('Progress & Analytics', progressItems)}
        {renderSection('Review & Practice', reviewItems)}

        <Collapsible defaultOpen={false}>
          <SidebarGroup>
            <CollapsibleTrigger asChild>
              <SidebarGroupLabel className="cursor-pointer hover:bg-sidebar-accent transition-colors flex items-center justify-between">
                <span>Cheatsheets</span>
                {!collapsed && <ChevronDown className="h-4 w-4" />}
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {resourceItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink to={item.url} className={navClassName} activeClassName={activeClassName}>
                          <item.icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span>{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </SidebarGroup>
        </Collapsible>

        {renderSection('Settings & More', settingsItems)}

        {isAdmin && renderSection('Admin', adminItems)}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Button variant="ghost" onClick={handleLogout} className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-white">
                <LogOut className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Logout</span>}
              </Button>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {!collapsed && (
          <div className="px-3 py-2 text-sm text-on-navy flex gap-3">
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
            <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
