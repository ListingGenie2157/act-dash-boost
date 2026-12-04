import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { reportError } from '@/lib/errorReporter';
import { ArrowLeft, Wand2, Check, X, Loader2, Save } from "lucide-react";

interface GeneratedQuestion {
  question: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  answer: "A" | "B" | "C" | "D";
  explanation: string;
  skill_code: string;
  difficulty: "Easy" | "Medium" | "Hard";
  passage_text?: string;
  passage_title?: string;
  // UI state
  approved?: boolean;
}

type SkillOption = { code: string; name: string };

const SECTION_SUBJECT: Record<string, string> = {
  math: "Math",
  science: "Science",
  reading: "Reading",
  english: "English",
};

/** Skill list straight from the skills table, so codes always match what progress tracking uses. */
function useSectionSkills() {
  const [skillsBySection, setSkillsBySection] = useState<Record<string, SkillOption[]>>({});
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("skills")
      .select("id, name, subject, order_index")
      .order("id")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          toast.error("Couldn't load the skill list");
          return;
        }
        const grouped: Record<string, SkillOption[]> = {};
        for (const [section, subject] of Object.entries(SECTION_SUBJECT)) {
          grouped[section] = (data ?? [])
            .filter((row) => row.subject === subject)
            .map((row) => ({ code: row.id, name: row.name }));
        }
        setSkillsBySection(grouped);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return skillsBySection;
}

const FORM_TARGETS: Record<string, { id: string; label: string }[]> = {
  math: [
    { id: "D2MA", label: "Diagnostic – Math (D2MA)" },
    { id: "DR_MA", label: "Drill – Math (DR_MA)" },
    { id: "ONB", label: "Onboarding Quick (ONB)" },
  ],
  science: [
    { id: "D2SC", label: "Diagnostic – Science (D2SC)" },
    { id: "DR_SC", label: "Drill – Science (DR_SC)" },
    { id: "ONB", label: "Onboarding Quick (ONB)" },
  ],
  reading: [
    { id: "D2RD", label: "Diagnostic – Reading (D2RD)" },
    { id: "DR_RD", label: "Drill – Reading (DR_RD)" },
    { id: "ONB", label: "Onboarding Quick (ONB)" },
  ],
  english: [
    { id: "D2EN", label: "Diagnostic – English (D2EN)" },
    { id: "DR_EN", label: "Drill – English (DR_EN)" },
    { id: "ONB", label: "Onboarding Quick (ONB)" },
  ],
};

export default function AdminQuestionGenerator() {
  const navigate = useNavigate();
  const SECTION_SKILLS = useSectionSkills();
  const [section, setSection] = useState<string>("");
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [targetFormId, setTargetFormId] = useState<string>("");
  const [count, setCount] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInserting, setIsInserting] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestion[]>([]);

  const handleSkillToggle = (skillCode: string) => {
    setSelectedSkills(prev => 
      prev.includes(skillCode)
        ? prev.filter(s => s !== skillCode)
        : [...prev, skillCode]
    );
  };

  const handleSelectAllSkills = () => {
    const sectionSkills = SECTION_SKILLS[section] || [];
    if (selectedSkills.length === sectionSkills.length) {
      setSelectedSkills([]);
    } else {
      setSelectedSkills(sectionSkills.map(s => s.code));
    }
  };

  const handleGenerate = async () => {
    if (!section || selectedSkills.length === 0) {
      toast.error("Please select a section and at least one skill");
      return;
    }

    setIsGenerating(true);
    setGeneratedQuestions([]);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Not authenticated");
        return;
      }

      const response = await fetch(
        `https://hhbkmxrzxcswwokmbtbz.supabase.co/functions/v1/generate-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            section,
            skill_codes: selectedSkills,
            count,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate questions");
      }

      // Mark all as approved by default
      const questionsWithState = data.questions.map((q: GeneratedQuestion) => ({
        ...q,
        approved: true,
      }));

      setGeneratedQuestions(questionsWithState);
      toast.success(`Generated ${data.count} questions!`);
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { page: 'AdminQuestionGenerator' });
      toast.error(error instanceof Error ? error.message : "Failed to generate questions");
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleQuestionApproval = (index: number) => {
    setGeneratedQuestions(prev =>
      prev.map((q, i) => (i === index ? { ...q, approved: !q.approved } : q))
    );
  };

  const handleInsert = async () => {
    const approvedQuestions = generatedQuestions.filter(q => q.approved);
    if (approvedQuestions.length === 0) {
      toast.error("No questions approved for insertion");
      return;
    }

    setIsInserting(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Not authenticated");
        return;
      }

      const response = await fetch(
        `https://hhbkmxrzxcswwokmbtbz.supabase.co/functions/v1/generate-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            action: "insert",
            section,
            form_id: targetFormId,
            questions: approvedQuestions,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to insert questions");
      }

      toast.success(`Inserted ${data.inserted} questions into ${data.form_id}`);
      setGeneratedQuestions([]);
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { page: 'AdminQuestionGenerator', source: 'insert' });
      toast.error(error instanceof Error ? error.message : "Failed to insert questions");
    } finally {
      setIsInserting(false);
    }
  };

  const approvedCount = generatedQuestions.filter(q => q.approved).length;

  return (
    <div className="container py-6 max-w-6xl">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate("/dashboard")}
        className="mb-4"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Dashboard
      </Button>

      <div className="grid gap-6 md:grid-cols-[300px_1fr]">
        {/* Left Panel - Controls */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5" />
              AI Question Generator
            </CardTitle>
            <CardDescription>
              Generate ACT-style questions for diagnostic tests
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Section</Label>
              <Select value={section} onValueChange={(v) => {
                setSection(v);
                setSelectedSkills([]);
                setTargetFormId("");
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="math">Math</SelectItem>
                  <SelectItem value="science">Science</SelectItem>
                  <SelectItem value="reading">Reading</SelectItem>
                  <SelectItem value="english">English</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {section && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Skills to Target</Label>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={handleSelectAllSkills}
                    >
                      {selectedSkills.length === SECTION_SKILLS[section]?.length ? "Deselect All" : "Select All"}
                    </Button>
                  </div>
                  <ScrollArea className="h-48 rounded-md border p-2">
                    <div className="space-y-2">
                      {SECTION_SKILLS[section]?.map((skill) => (
                        <div key={skill.code} className="flex items-center space-x-2">
                          <Checkbox
                            id={skill.code}
                            checked={selectedSkills.includes(skill.code)}
                            onCheckedChange={() => handleSkillToggle(skill.code)}
                          />
                          <label
                            htmlFor={skill.code}
                            className="text-sm cursor-pointer"
                          >
                            <span className="font-mono text-xs text-muted-foreground mr-1">
                              {skill.code}
                            </span>
                            {skill.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                <div className="space-y-2">
                  <Label>Target Form</Label>
                  <Select value={targetFormId} onValueChange={setTargetFormId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select target form" />
                    </SelectTrigger>
                    <SelectContent>
                      {(FORM_TARGETS[section] || []).map((f) => (
                        <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Where generated questions will be inserted</p>
                </div>

                <div className="space-y-2">
                  <Label>Number of Questions</Label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={count}
                    onChange={(e) => setCount(Math.min(10, Math.max(1, parseInt(e.target.value) || 1)))}
                  />
                  <p className="text-xs text-muted-foreground">Max 10 per batch</p>
                </div>

                <Button
                  className="w-full"
                  onClick={handleGenerate}
                  disabled={isGenerating || selectedSkills.length === 0 || !targetFormId}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Wand2 className="mr-2 h-4 w-4" />
                      Generate Questions
                    </>
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Right Panel - Preview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Generated Questions</CardTitle>
                <CardDescription>
                  {generatedQuestions.length > 0
                    ? `${approvedCount} of ${generatedQuestions.length} approved`
                    : "Questions will appear here after generation"}
                </CardDescription>
              </div>
              {generatedQuestions.length > 0 && (
                <Button
                  onClick={handleInsert}
                  disabled={isInserting || approvedCount === 0}
                >
                  {isInserting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Inserting...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Insert {approvedCount} Questions
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {generatedQuestions.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Wand2 className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>Select a section and skills, then generate questions</p>
              </div>
            ) : (
              <ScrollArea className="h-[600px] pr-4">
                <div className="space-y-6">
                  {generatedQuestions.map((q, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-lg border ${
                        q.approved ? "border-primary/50 bg-primary/5" : "border-muted bg-muted/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{q.skill_code}</Badge>
                          <Badge
                            variant={
                              q.difficulty === "Easy"
                                ? "default"
                                : q.difficulty === "Medium"
                                ? "secondary"
                                : "destructive"
                            }
                          >
                            {q.difficulty}
                          </Badge>
                        </div>
                        <Button
                          variant={q.approved ? "default" : "outline"}
                          size="sm"
                          onClick={() => toggleQuestionApproval(idx)}
                        >
                          {q.approved ? (
                            <>
                              <Check className="mr-1 h-3 w-3" />
                              Approved
                            </>
                          ) : (
                            <>
                              <X className="mr-1 h-3 w-3" />
                              Rejected
                            </>
                          )}
                        </Button>
                      </div>

                      {q.passage_text && (
                        <div className="mb-3 p-3 bg-muted/50 rounded text-sm">
                          {q.passage_title && (
                            <p className="font-semibold mb-1">{q.passage_title}</p>
                          )}
                          <p className="whitespace-pre-wrap">{q.passage_text}</p>
                        </div>
                      )}

                      <p className="font-medium mb-2 break-words">{q.question}</p>

                      <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                        {["A", "B", "C", "D"].map((letter) => {
                          const choiceKey = `choice_${letter.toLowerCase()}` as keyof GeneratedQuestion;
                          const isCorrect = q.answer === letter;
                          return (
                            <div
                              key={letter}
                              className={`p-2 rounded break-words ${
                                isCorrect
                                  ? "bg-green-100 dark:bg-green-900/30 border border-green-500"
                                  : "bg-muted"
                              }`}
                            >
                              <span className="font-semibold mr-1">{letter}.</span>
                              {q[choiceKey] as string}
                            </div>
                          );
                        })}
                      </div>

                      <Separator className="my-2" />

                      <div className="text-sm text-muted-foreground">
                        <p className="font-medium text-foreground mb-1">Explanation:</p>
                        <p className="break-words">{q.explanation}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
