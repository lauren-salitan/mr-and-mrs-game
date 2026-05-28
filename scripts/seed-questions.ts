// Seeds the default question pool from TypeScript. Equivalent to running
// supabase/seed.sql via the SQL editor.
//
// Run with:  npm run seed:questions

import { createClient } from "@supabase/supabase-js";

type QuestionType =
  | "most_likely"
  | "trivia_one_sided"
  | "trivia_both_ways"
  | "would_you_rather";

type SeedQuestion = {
  text: string;
  type: QuestionType;
  options: string[];
};

const QUESTIONS: SeedQuestion[] = [
  // Who is most likely…
  { text: "Who is more likely to skip showering for the day?", type: "most_likely", options: [] },
  { text: "Who drinks more water in a year?", type: "most_likely", options: [] },
  { text: "On any given day, who is more likely to be bitten by a fish?", type: "most_likely", options: [] },
  { text: "Who is most likely the next one to eat an oat?", type: "most_likely", options: [] },
  { text: "If you close your mouth and exhale through your nostrils, who produces a stronger gust?", type: "most_likely", options: [] },
  { text: "Who would be a cuter dog?", type: "most_likely", options: [] },
  { text: "If you met an alien, who would have the most natural affinity to bond with it?", type: "most_likely", options: [] },
  { text: "If we were both bees, who would be more likely to utilize their sting?", type: "most_likely", options: [] },
  { text: "Who's got the most enemies (that aren't aware that they are enemies)?", type: "most_likely", options: [] },
  { text: "Who could walk on their tip toes for longer?", type: "most_likely", options: [] },
  { text: "Who is the best at accurately using the phonetic alphabet?", type: "most_likely", options: [] },
  { text: "Who would be more upset if they had to write with a pen they didn't like the feel of?", type: "most_likely", options: [] },
  { text: "Who feels a stronger emotional attachment to inanimate objects?", type: "most_likely", options: [] },
  { text: "If we were both shoes, who would be the left shoe?", type: "most_likely", options: [] },
  { text: "If we were both shoes, who would be more comfortable?", type: "most_likely", options: [] },
  { text: "Who is more likely to believe in ghosts?", type: "most_likely", options: [] },
  { text: "Who knows the least about the history of chairs?", type: "most_likely", options: [] },
  { text: "Who could better draw a frog (that someone else could recognize as a frog)?", type: "most_likely", options: [] },
  { text: "Who caused their grade-school teachers the most stress?", type: "most_likely", options: [] },
  { text: "Who is most likely to purchase a fridge magnet?", type: "most_likely", options: [] },
  { text: "Who has spent the most time at service stations / rest stops?", type: "most_likely", options: [] },
  { text: "Who is better at stacking / organizing things in the freezer?", type: "most_likely", options: [] },
  { text: "Who is more likely to need an alarm to wake up?", type: "most_likely", options: [] },
  { text: "Who can most accurately measure pasta portions by eye?", type: "most_likely", options: [] },
  { text: "If we were both eggs, who is more likely to have a double yolk?", type: "most_likely", options: [] },
  { text: "If we were one egg, who is more likely to be the yolk?", type: "most_likely", options: [] },
  { text: "Who is most likely to bend a spoon (accident or on purpose)?", type: "most_likely", options: [] },
  { text: "Who is the most impatient when it comes to receiving mail?", type: "most_likely", options: [] },
  { text: "Who is more likely to have their food (unintentionally) stolen by a seagull?", type: "most_likely", options: [] },
  { text: "If presented with 5 random bones from a dinosaur, who is most likely to be able to guess the type of dinosaur?", type: "most_likely", options: [] },
  { text: "Who is more reluctant to take an escalator?", type: "most_likely", options: [] },

  // Would you rather…
  { text: "Would you rather give up kissing or sauces?", type: "would_you_rather", options: ["Give up kissing", "Give up sauces"] },
  { text: "Would you rather date me at half my height or half my intelligence?", type: "would_you_rather", options: ["Half my height", "Half my intelligence"] },
  { text: "Would you rather spend an hour in a room with everyone you've kissed or everyone I've kissed?", type: "would_you_rather", options: ["Everyone you've kissed", "Everyone I've kissed"] },
  { text: "Would you rather get caught by your parents or mine?", type: "would_you_rather", options: ["Your parents", "My parents"] },
  { text: "Would you rather send a nude pic to your opposite-sex parent (i.e. dick pic to your mom / pussy pic to your dad) or every person you've slept with? (No explaining possible — you can't say you were hacked.)", type: "would_you_rather", options: ["Opposite-sex parent", "Everyone I've slept with"] },
  { text: "Would you rather go to the dentist or the doctor?", type: "would_you_rather", options: ["The dentist", "The doctor"] },
  { text: "Would you rather be able to understand animals or have animals be able to understand you?", type: "would_you_rather", options: ["Understand animals", "Animals understand me"] },
  { text: "Would you rather be blind or paraplegic?", type: "would_you_rather", options: ["Blind", "Paraplegic"] },
  { text: "A video of you gets leaked (sent to everyone in your contacts, posted online forever, etc). Would you rather the video be a sex tape where you're doing some truly wild and nasty things, or a video of you saying something really messed up — racial slurs, making fun of people with disabilities, that kind of thing?", type: "would_you_rather", options: ["Wild sex tape", "Saying messed-up things"] },
  { text: "Would you rather have to object at every wedding you go to from here on out, OR take a funeral selfie (https://i.imgflip.com/7gs59j.jpg) at every funeral you go to?", type: "would_you_rather", options: ["Object at every wedding", "Selfie at every funeral"] },
  { text: "Would you rather never have to poop again or never have to shower again?", type: "would_you_rather", options: ["Never poop again", "Never shower again"] },
  { text: "Would you rather sleep in a bright room or a loud room (no ear plugs or eye masks)?", type: "would_you_rather", options: ["Bright room", "Loud room"] },

  // Trivia · one-sided
  { text: "Did your partner have braces growing up?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Did your partner play a team sport growing up?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Has your partner ever been skydiving or bungee jumping?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Can your partner roll their tongue?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Can your partner whistle?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Has your partner ever been on a horse?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Did your partner take piano lessons as a kid?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Has your partner ever fainted?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Has your partner ever sung karaoke in public?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Did your partner go to summer camp as a kid?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "Has your partner ever sleepwalked?", type: "trivia_one_sided", options: ["Yes", "No"] },
  { text: "What's your partner's favorite season?", type: "trivia_one_sided", options: ["Spring", "Summer", "Fall", "Winter"] },
  { text: "What's your partner's go-to comfort food?", type: "trivia_one_sided", options: ["Pizza", "Pasta", "Mac & cheese", "Ramen", "Ice cream", "Other"] },
  { text: "What's your partner's preferred ice cream vessel?", type: "trivia_one_sided", options: ["Cup", "Sugar cone", "Waffle cone", "Cake cone"] },
  { text: "What's your partner's go-to bar order?", type: "trivia_one_sided", options: ["Beer", "Wine", "Cocktail", "Shot", "Something non-alcoholic"] },

  // Trivia · both ways
  { text: "Coffee or tea?", type: "trivia_both_ways", options: ["Coffee", "Tea", "Both", "Neither"] },
  { text: "Salty snack or sweet snack?", type: "trivia_both_ways", options: ["Salty", "Sweet"] },
  { text: "Early bird or night owl?", type: "trivia_both_ways", options: ["Early bird", "Night owl"] },
  { text: "City or countryside?", type: "trivia_both_ways", options: ["City", "Countryside"] },
  { text: "Hot weather or cold weather?", type: "trivia_both_ways", options: ["Hot", "Cold"] },
  { text: "Plan everything or wing it?", type: "trivia_both_ways", options: ["Plan it", "Wing it"] },
  { text: "Phone call or text?", type: "trivia_both_ways", options: ["Call", "Text"] },
  { text: "Books or movies?", type: "trivia_both_ways", options: ["Books", "Movies", "Both", "Neither"] },
  { text: "Long shower or quick shower?", type: "trivia_both_ways", options: ["Long", "Quick"] },
  { text: "Cardio or weights?", type: "trivia_both_ways", options: ["Cardio", "Weights", "Both", "Neither"] },
  { text: "Christmas tree: real or fake?", type: "trivia_both_ways", options: ["Real", "Fake", "No tree"] },
  { text: "Apple or Android?", type: "trivia_both_ways", options: ["Apple", "Android"] },
  { text: "Toilet paper: over or under?", type: "trivia_both_ways", options: ["Over", "Under", "Don't care"] },
  { text: "Make the bed every day?", type: "trivia_both_ways", options: ["Every day", "Sometimes", "Never"] },
  { text: "Karaoke: love it or hate it?", type: "trivia_both_ways", options: ["Love it", "Hate it", "Neutral"] },
];

async function main(): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error(
      "Missing env. Set NEXT_PUBLIC_SUPABASE_URL and either SUPABASE_SERVICE_ROLE_KEY (preferred) or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local."
    );
    process.exit(1);
  }

  const supabase = createClient(url, key);

  const { error: delErr } = await supabase
    .from("questions")
    .delete()
    .eq("is_default", true);
  if (delErr) {
    console.error("Failed to clear existing defaults:", delErr);
    process.exit(1);
  }

  const rows = QUESTIONS.map((q) => ({ ...q, is_default: true }));
  const { error } = await supabase.from("questions").insert(rows);
  if (error) {
    console.error("Insert failed:", error);
    process.exit(1);
  }

  console.log(`Seeded ${rows.length} default questions.`);
}

main();
