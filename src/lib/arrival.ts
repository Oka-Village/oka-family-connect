/** Option catalogs and draft shape for the post-onboarding arrival screens. */

export const ARRIVAL_STEP_COUNT = 5;

export const BROUGHT_HERE_OPTIONS = [
  "I want meaningful connections",
  "I am looking for a sense of belonging",
  "I want to learn and grow",
  "I want to share something I know",
  "I am going through a life transition",
  "I want to collaborate or create",
  "I want to participate in something meaningful",
] as const;

export const ENJOY_MEETING_OPTIONS = [
  "Friends for honest conversation",
  "Creative collaborators",
  "People going through similar life experiences",
  "People with different life journeys",
  "Mentors or guides",
  "People near me",
  "People around the world",
  "People who share a particular interest",
  "Accountability partners",
  "Potential romantic partner",
] as const;

export const ENJOY_TOGETHER_OPTIONS = [
  "Small conversations",
  "Learning a skill",
  "Teaching or facilitating",
  "Creative projects",
  "Meditation or reflection",
  "Volunteering",
  "Coworking",
  "Walking or movement",
  "Cultural exchange",
  "Local gatherings",
  "Travel or hosting",
] as const;

export type InterestCategory = {
  id: string;
  title: string;
  options: readonly string[];
};

export const INTEREST_CATEGORIES: readonly InterestCategory[] = [
  {
    id: "creativity",
    title: "Creativity and expression",
    options: [
      "Visual art",
      "Photography",
      "Filmmaking",
      "Writing",
      "Poetry",
      "Storytelling",
      "Music",
      "Singing",
      "Dance",
      "Theatre",
      "Design",
      "Crafts",
    ],
  },
  {
    id: "wellbeing",
    title: "Wellbeing and inner life",
    options: [
      "Meditation",
      "Yoga",
      "Breathwork",
      "Spirituality",
      "Psychology",
      "Personal growth",
      "Emotional wellbeing",
      "Movement",
      "Fitness",
      "Healthy living",
      "Mindful living",
      "Reflection",
    ],
  },
  {
    id: "nature",
    title: "Nature and the planet",
    options: [
      "Nature",
      "Hiking and walking",
      "Gardening",
      "Animals",
      "Sustainability",
      "Climate action",
      "Regenerative living",
      "Permaculture",
      "Environmental conservation",
    ],
  },
  {
    id: "culture",
    title: "Culture and exploration",
    options: [
      "Travel",
      "Cultural exchange",
      "Languages",
      "Food and cooking",
      "Shared meals",
      "Books and reading",
      "History",
      "Philosophy",
      "World traditions",
    ],
  },
  {
    id: "community",
    title: "Community and contribution",
    options: [
      "Community building",
      "Volunteering",
      "Social impact",
      "Mutual aid",
      "Mentoring",
      "Education",
      "Facilitation",
      "Hosting gatherings",
      "Intergenerational connection",
      "Peacebuilding",
    ],
  },
  {
    id: "ideas",
    title: "Ideas and work",
    options: [
      "Entrepreneurship",
      "Purpose-driven work",
      "Leadership",
      "Technology",
      "Science",
      "Innovation",
      "Coaching",
      "Collaboration",
      "Personal finance",
      "Co-working",
    ],
  },
  {
    id: "relationships",
    title: "Relationships and everyday life",
    options: [
      "Friendship",
      "Family and parenting",
      "Relationships",
      "Caregiving",
      "Home and hospitality",
      "Life transitions",
      "Slow living",
      "Play and games",
      "Humor and laughter",
      "Meaningful conversation",
    ],
  },
] as const;

export type ArrivalDraft = {
  display_name: string;
  photo_url: string | null;
  age_range: string | null;
  location: string;
  moves_around: boolean;
  brought_here: string[];
  brought_here_other: string;
  enjoy_meeting: string[];
  enjoy_meeting_other: string;
  enjoy_together: string[];
  enjoy_together_other: string;
  interest_tags: string[];
  interest_other: string;
};

export const ARRIVAL_STEP_COPY = [
  {
    title: "First, a little about you",
    helper: "So the family knows who is arriving. Skip anything you like.",
  },
  {
    title: "What brought you here?",
    helper: "Choose as many as feel true.",
  },
  {
    title: "Who would you enjoy meeting?",
    helper: "Choose as many as you like. This shapes who we suggest.",
  },
  {
    title: "What would you enjoy doing together?",
    helper: "Small things count. Pick what sounds good right now.",
  },
  {
    title: "What lights you up?",
    helper: "Pick a few in any group. We use them to suggest people, questions and things to enjoy.",
  },
] as const;

export function mergeOther(selected: string[], other: string): string[] {
  const trimmed = other.trim();
  if (!trimmed) return selected;
  if (selected.includes(trimmed)) return selected;
  return [...selected, trimmed];
}

export function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}
