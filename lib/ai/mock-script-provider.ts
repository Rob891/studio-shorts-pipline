import type { GenerateScriptInput, ScriptProvider } from "@/lib/ai/script-provider";
import { countWords, generatedScriptSchema, type ScriptScene } from "@/lib/schemas/generated-script";

function sceneDurations(target: number) {
  const hook = 5;
  const remaining = target - hook;
  const firstFour = [0.17, 0.23, 0.23, 0.2].map((weight) => Math.round(remaining * weight));
  return [hook, ...firstFour, target - hook - firstFour.reduce((sum, value) => sum + value, 0)];
}

function createScenes(input: GenerateScriptInput): ScriptScene[] {
  const { person, story, instruction } = input;
  const hook = instruction === "rewrite-hook"
    ? `Most people completely missed the moment that changed everything for ${person.name}.`
    : `This changed everything for ${person.name}, and most people missed why.`;
  const ending = instruction === "improve-ending"
    ? `That is why ${person.name}'s story is bigger than one achievement. It asks whether lasting success comes from talent, or from what we choose when the plan falls apart. Which matters more to you?`
    : `The result was not inevitable. It grew from pressure, adjustment, and persistence. That may be the most useful part of ${person.name}'s story. Which lesson would you carry forward?`;
  const dramaticLead = instruction === "make-more-dramatic" ? "Then the stakes spiked, and the safe option disappeared." : "But the pressure kept building.";
  const factualLead = instruction === "make-more-factual" ? "The available record points to a more careful explanation." : "Then came the detail that changes how the story looks.";
  const durations = sceneDurations(input.targetDurationSeconds);
  return [
    { id: `${story.id}-hook`, order: 1, section: "hook", narration: hook, estimatedDurationSeconds: durations[0], visualKeywords: [person.name, "close-up", "opening moment"], onScreenText: story.title },
    { id: `${story.id}-context`, order: 2, section: "context", narration: `${person.name} became known for ${person.knownFor.toLowerCase()}. But that polished version hides the uncertainty and difficult choices behind the outcome.`, estimatedDurationSeconds: durations[1], visualKeywords: [person.name, "early career", ...person.searchKeywords.slice(0, 2)] },
    { id: `${story.id}-escalation`, order: 3, section: "escalation", narration: `${dramaticLead} ${story.keyBeats[0]} The next move had no guaranteed outcome, and walking away would have been easier.`, estimatedDurationSeconds: durations[2], visualKeywords: ["setback", "rising pressure", story.searchKeywords[0]], onScreenText: "The pressure kept building" },
    { id: `${story.id}-twist`, order: 4, section: "twist", narration: `${factualLead} ${story.keyBeats[1] ?? story.summary} Instead of forcing the old plan, ${person.name} used the setback as information and adjusted.`, estimatedDurationSeconds: durations[3], visualKeywords: ["surprising detail", "decision", person.name], onScreenText: "The detail most people miss" },
    { id: `${story.id}-payoff`, order: 5, section: "payoff", narration: `${story.keyBeats[2] ?? story.whyItWorks} Later success made the change look obvious, but only after the risk paid off.`, estimatedDurationSeconds: durations[4], visualKeywords: ["breakthrough", "achievement", ...person.searchKeywords.slice(-2)] },
    { id: `${story.id}-ending`, order: 6, section: "ending", narration: ending, estimatedDurationSeconds: durations[5], visualKeywords: [person.name, "reflection", "final portrait"], onScreenText: "What would you choose?" },
  ];
}

export class MockScriptProvider implements ScriptProvider {
  async generateScript(input: GenerateScriptInput) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const scenes = createScenes(input);
    let fullNarration = scenes.map((scene) => scene.narration).join(" ");
    if (countWords(fullNarration) < 110) {
      scenes[4].narration += " The lesson is not that every risk succeeds. It is that progress often depends on responding thoughtfully when reality challenges the original plan.";
      fullNarration = scenes.map((scene) => scene.narration).join(" ");
    }
    const wordCount = countWords(fullNarration);
    if (wordCount > 150) throw new Error("Mock narration exceeded the target length.");
    return generatedScriptSchema.parse({ id: `${input.story.id}-${Date.now()}`, title: input.story.title, fullNarration, wordCount, estimatedDurationSeconds: input.targetDurationSeconds, scenes, endingQuestion: scenes.at(-1)?.narration.split(". ").at(-1) ?? "What do you think?", source: "mock", generatedAt: new Date().toISOString() });
  }
}

export const mockScriptProvider = new MockScriptProvider();
