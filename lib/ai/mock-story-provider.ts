import type { DiscoverStoriesInput, StoryProvider } from "@/lib/ai/story-provider";
import { storyIdeasSchema, type StoryIdea } from "@/lib/schemas/story-idea";

type Template = Omit<StoryIdea, "id" | "searchKeywords"> & { slug: string };

function templates(name: string): Template[] {
  return [
    { slug: "turning-point", title: `The decision that changed ${name}’s path`, hook: `One quiet decision changed everything for ${name}—but almost nobody noticed it at the time.`, summary: `Trace the pivotal choice that redirected ${name}’s career and explain why the risk mattered more than the immediate result.`, whyItWorks: "A clear before-and-after structure creates curiosity and a satisfying transformation.", keyBeats: ["Set up the earlier path", "Reveal the overlooked decision", "Show the immediate risk", "Connect it to the later breakthrough"], tone: "Dramatic", estimatedDurationSeconds: 52 },
    { slug: "hidden-routine", title: `${name}’s hidden consistency advantage`, hook: `The most important part of ${name}’s success happened when no audience was watching.`, summary: `Explore a repeatable habit or preparation system that helped ${name} develop an uncommon level of consistency.`, whyItWorks: "Viewers get a practical insight while seeing a familiar person from a fresh angle.", keyBeats: ["Challenge the talent myth", "Introduce the routine", "Show its compounding effect", "End with the transferable lesson"], tone: "Educational", estimatedDurationSeconds: 49 },
    { slug: "early-failure", title: `The failure ${name} needed first`, hook: `${name}’s early setback looked like proof to stop—it became the exact reason to keep going.`, summary: `Reframe an early rejection, loss, or failed attempt as the experience that sharpened ${name}’s eventual approach.`, whyItWorks: "Failure-to-growth stories create emotional stakes and a naturally uplifting payoff.", keyBeats: ["Open on the setback", "Explain what was at risk", "Reveal the lesson", "Show the later payoff"], tone: "Inspirational", estimatedDurationSeconds: 55 },
    { slug: "public-myth", title: `The biggest myth about ${name}`, hook: `The story most people repeat about ${name} leaves out the part that actually explains the success.`, summary: `Contrast the simplified public narrative with a more nuanced and useful explanation of ${name}’s rise or impact.`, whyItWorks: "Myth-busting provides an immediate hook and rewards viewers with a new perspective.", keyBeats: ["State the popular version", "Expose what it misses", "Present the overlooked evidence", "Land on the corrected lesson"], tone: "Surprising", estimatedDurationSeconds: 50 },
    { slug: "pressure-moment", title: `${name}’s defining pressure moment`, hook: `With one moment left and everything on the line, ${name} made a choice no one expected.`, summary: `Reconstruct a high-pressure moment, focusing on the decision-making and consequences rather than only the final outcome.`, whyItWorks: "A ticking-clock structure generates strong retention and a cinematic ending.", keyBeats: ["Establish the stakes", "Slow down the decisive moment", "Reveal the choice", "Show how it changed the narrative"], tone: "Dramatic", estimatedDurationSeconds: 58 },
    { slug: "creative-control", title: `How ${name} took back creative control`, hook: `${name} stopped following the safe blueprint—and that is when the real breakthrough began.`, summary: `Show how ${name} gained ownership over a key creative or professional decision and what changed afterward.`, whyItWorks: "Creative independence resonates strongly with the creator audience this product serves.", keyBeats: ["Describe the old constraints", "Identify the breaking point", "Explain the bold move", "Measure the lasting impact"], tone: "Inspirational", estimatedDurationSeconds: 54 },
    { slug: "unlikely-skill", title: `The unlikely skill behind ${name}’s success`, hook: `${name} became known for one thing, but a completely different skill made it possible.`, summary: `Reveal a lesser-known ability—communication, observation, discipline, or timing—that supported ${name}’s best-known work.`, whyItWorks: "The contrast between visible talent and hidden skill makes the reveal memorable.", keyBeats: ["Name the visible talent", "Introduce the hidden skill", "Give a concrete example", "Connect the two in the payoff"], tone: "Surprising", estimatedDurationSeconds: 47 },
    { slug: "before-fame", title: `${name} before anyone was watching`, hook: `Before the recognition, ${name} spent years doing work that looked like it was going nowhere.`, summary: `Focus on the unglamorous period before public success and the small signals that the eventual breakthrough was being built.`, whyItWorks: "The unseen chapter humanizes a famous person and creates an emotional journey.", keyBeats: ["Open before the fame", "Show the repetitive work", "Highlight a small signal", "Fast-forward to what it enabled"], tone: "Emotional", estimatedDurationSeconds: 56 },
    { slug: "one-minute-lesson", title: `The one-minute lesson from ${name}`, hook: `If you only remembered one lesson from ${name}’s story, it should be this.`, summary: `Distill one defensible lesson from ${name}’s career into a focused narrative with a concrete example and creator-friendly takeaway.`, whyItWorks: "A promised takeaway makes the value immediately clear and highly shareable.", keyBeats: ["Promise the lesson", "Tell the supporting moment", "Explain why it worked", "Give the viewer a direct takeaway"], tone: "Educational", estimatedDurationSeconds: 45 },
    { slug: "reinvention", title: `The reinvention that kept ${name} relevant`, hook: `${name} saw the old formula stop working—and changed before everyone else did.`, summary: `Explain a meaningful reinvention in ${name}’s work, identity, or strategy and the risk involved in leaving a proven formula behind.`, whyItWorks: "Reinvention combines nostalgia, tension, and a forward-looking lesson.", keyBeats: ["Show the successful old formula", "Reveal why it became limiting", "Describe the reinvention", "Show the new opportunity"], tone: "Inspirational", estimatedDurationSeconds: 53 },
  ];
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) { const swap = Math.floor(Math.random() * (index + 1)); [copy[index], copy[swap]] = [copy[swap], copy[index]]; }
  return copy;
}

export class MockStoryProvider implements StoryProvider {
  async discoverStories({ person, excludeIds = [] }: DiscoverStoriesInput) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const excluded = new Set(excludeIds);
    const all = templates(person.name).map(({ slug, ...story }) => ({ ...story, id: `${person.id}-${slug}`, searchKeywords: [...person.searchKeywords.slice(0, 2), slug.replaceAll("-", " ")] }));
    const preferred = all.filter((story) => !excluded.has(story.id));
    const stories = storyIdeasSchema.parse(shuffle(preferred.length >= 5 ? preferred : all).slice(0, 5));
    return { stories, source: "mock" as const, generatedAt: new Date().toISOString() };
  }
}

export const mockStoryProvider = new MockStoryProvider();
