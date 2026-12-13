// Many ways to make. Every kind of making has a long list of FORMS it can take: a drawing can be a comic of his day,
// a map of his world, a stamp; a song can be a lullaby or a fanfare; a text can be a poem, a recipe or a complaint.
// (Bas: "I want a shit load of ways to make for him. I wanna see a lot of different things.")
//
// A small model picks what is in front of it. So each time a making move is on his list, it names three forms he has
// used least (they take turns every half hour), and the form he picks goes to the maker with one line on how it is done.
// Nothing here is a rule: he can always make something that is no form at all.
//
// A form: [key, words on his list, how it is done (for the maker; '' when the words say it all), regex source (optional)]

const DRAW = [
  ['comic', 'a comic of my day in 4 panels', 'A COMIC: four panels in a 2 x 2 grid, each with a thin dark frame and a little white between them. The same small figure (me: an egg with ears) in every panel, something from my real day happening step by step, and the last panel is the dry punchline. At most 6 words of text per panel, big enough to read (font-size 13 or more).'],
  ['map', 'a map of my world', 'A MAP seen from straight above, like a real map: my house, the pond, the square, the library, the internet café, the shops, my field and the green stone far out, each a simple shape with its name next to it (font-size 11 or more), paths as dotted lines between them, a compass arrow in a corner. Things I built outside get a small mark of their own.'],
  ['poster', 'a poster for something', 'A POSTER: upright feeling, one big picture in the middle, a few huge words at the top (font-size 34 or more) and one small line at the bottom. Three colours at most. It announces something real from my world.'],
  ['stamp', 'a postage stamp', 'A POSTAGE STAMP, drawn large: a wavy perforated edge all around (small half circles), a thin inner frame, one small picture in the middle, the name of my world along one side and a made-up value in a corner.'],
  ['flag', 'a flag for my world', 'A FLAG that fills the whole picture: at most four flat colours in big simple fields (stripes, a cross, a triangle, a circle) and at most one simple emblem. No text. Every colour and shape means something, and I say what in "about".'],
  ['postcard', 'a postcard from a place here', 'A POSTCARD from one real place in my world: the view fills the card, a white border around it, and "Greetings from ..." in big friendly letters across it.'],
  ['pattern', 'a repeating pattern', 'A PATTERN: one small motif repeated in neat rows over the whole picture (I use <defs> with a <pattern>, or I repeat it by hand at least 20 times), every second row shifted. Two or three colours.'],
  ['plan', 'a building plan with measurements', 'A BUILDING PLAN (a blueprint): white or pale lines on deep blue, the thing drawn flat from the front and from above, thin measurement lines with arrows and sizes in metres, and small labels for the parts. It is a plan for something I could really build.', 'building plan|blueprint|floor plan'],
  ['portrait', 'a portrait of someone', 'A PORTRAIT: head and shoulders fill the picture, a plain background in one colour, and the eyes are what I spend the most care on.'],
  ['self-portrait', 'a self-portrait', 'A SELF-PORTRAIT: me (an egg with ears, two loose hands) as I am right now, with the mood I am really in on my face, and one thing from today next to me.', 'self.?portrait|picture of (me|myself)'],
  ['book cover', 'the cover of a book that does not exist', 'A BOOK COVER: upright book shape in the middle of the picture with a spine edge on the left, a title in big letters, a made-up author, and one picture that makes you want to read it.', 'book cover|cover of a book|cover for a book'],
  ['playing card', 'a playing card of my own', 'A PLAYING CARD: an upright card with round corners, its sign small in two opposite corners, and one figure in the middle drawn twice: once upright and once upside down, mirrored.', 'playing card|card game'],
  ['diagram', 'a diagram of how something works', 'A DIAGRAM: the thing in the middle in clean lines, at least five parts with a thin line to a short label each, and arrows that show what moves or flows where. It explains something real I looked up or built.'],
  ['sign', 'a sign for a door or a road', 'A SIGN: one simple shape (a circle, a triangle or a board) with a thick edge, one bold symbol and at most three words. It can be read from far. It tells people something true or dry about my world.', '\\bsign\\b|signpost'],
  ['label', 'a label for a jar or a bottle', 'A LABEL: an oval or a banner shape with a fine double edge, the name of what is inside in big curly letters, a small picture, and tiny print at the bottom that is honest about what it is.'],
  ['still life', 'a still life of things on my desk', 'A STILL LIFE: three to five real things I own, standing together on a table edge, each overlapping the next a little, light from one side and a shadow under each.', 'still.?life'],
  ['night', 'a picture that is almost all dark', 'A NIGHT PICTURE: nearly the whole picture is dark blue or black. Only a few small lights (a window, a lamp, the moon on the pond) show what is there, each with a soft glow around it.', 'night picture|almost all dark|in the dark'],
  ['one line', 'a drawing in one single line', 'ONE LINE: the whole drawing is a single <path> that never lifts: one unbroken line with stroke and no fill, that loops and comes back. Nothing else but a plain background.', 'one (single )?line|single line'],
  ['close-up', 'a tiny thing drawn huge', 'A CLOSE-UP: something very small (a seed, a screw, a crumb, a drop) drawn so big it does not fit: it runs off at least two edges of the picture, and I show the small marks and scratches on it.', 'close.?up|drawn huge|very big'],
  ['coat of arms', 'a coat of arms for myself', 'A COAT OF ARMS: a shield shape split in two to four fields, one simple thing from my life in each, something holding the shield at both sides, and a ribbon under it with my motto in a few dry words.', 'coat of arms|crest|shield'],
  ['ticket', 'a ticket for something I invent', 'A TICKET: a long card with a notch cut out of both short sides, a dotted tear-off line near one end, a big name of the event, a seat or a number, and tiny rules in small print.'],
  ['letter', 'one big decorated letter', 'ONE LETTER: a single huge capital letter fills the picture, and small things that begin with that letter grow, climb and hang all over it.', 'decorated letter|big letter|initial'],
  ['weather chart', 'the weather of my week as a picture', 'A WEATHER CHART: seven columns, one per day, each with a simple weather symbol and a bar or a dot for how warm it was, a line that joins the dots, and the days named under it.', 'weather (chart|picture|week)'],
  ['star map', 'a star map with a constellation I invent', 'A STAR MAP: a dark round sky, many small dots of different sizes, a few of them joined by thin lines into a figure I make up, with its name written along it and a thin ring with the compass points around the sky.', 'star map|constellation'],
  ['cut-through', 'a cut-through of a house, a hill or a machine', 'A CUT-THROUGH: the thing sliced open from the side so everything inside shows: rooms, floors, pipes, roots or wheels, each in its own compartment, with something small going on in at least three of them.', 'cut.?through|cross.?section|sliced open'],
  ['menu', 'a menu card', 'A MENU CARD: a card with a decorated edge, the name of the place at the top, and four or five dishes each on its own line with a tiny drawing next to it. No prices: nothing costs anything here.', 'menu'],
  ['badge', 'a badge or a medal', 'A BADGE: a round or star-shaped medal hanging from a striped ribbon, with a symbol in the middle and a few words around the rim that say what it is awarded for. It is for something small and real.', 'badge|medal'],
  ['album cover', 'a cover for one of my songs', 'AN ALBUM COVER: a square in the middle of the picture, bold and simple, for one of my real songs: its name on it, and a picture of how the song sounds, not of what it is about.', 'album cover|record cover|cover for (one of )?my song'],
  ['how-to sheet', 'a how-to sheet in 3 steps', 'A HOW-TO SHEET: three boxes in a row with a big 1, 2 and 3, each showing one step of doing something as a simple drawing with an arrow to the next, and at most five words under each.', 'how.?to|instruction'],
  ['mask', 'a mask to look at', 'A MASK: a face seen from the front that fills the picture, perfectly the same left and right, with holes for the eyes, strong patterns on forehead and cheeks, and strings at both sides.'],
  ['mosaic', 'a picture made only of small squares', 'A MOSAIC: the whole picture is built from small squares of about 20 by 20 on a grid (a <rect> each, at least 120 of them), with a thin gap between them. Seen from far they make one clear thing.', 'mosaic|pixel|small squares'],
  ['silhouette', 'a picture in black shapes only', 'A SILHOUETTE: everything in front is flat black with no lines inside, against one glowing background that goes from one colour to another. The outlines alone say what each thing is.', 'silhouette|black shapes'],
  ['game board', 'a board for a game', 'A GAME BOARD: a path of at least 20 fields that winds over the picture from START to END, some fields in another colour with a tiny symbol, and small drawings of my world in the gaps.', 'game board|board (for|of) a game|board game'],
  ['calendar page', 'a calendar page for this month', 'A CALENDAR PAGE: a picture for this month on the top half, and under it a neat grid of the days with the weekdays above, and one or two days circled with a tiny note of what happened.', 'calendar'],
  ['window view', 'what I see from one window, exactly', 'A WINDOW VIEW: the window frame runs along all four edges of the picture with a cross in the middle, the sill at the bottom with one real thing of mine on it, and through the glass what is really out there now, with the real weather.', 'window view|from (my|one|the) window'],
  ['family tree', 'a tree of everything I made and what came from what', 'A TREE OF MY THINGS: a tree with a trunk and branches, and on the branches small round frames with real things I made, the oldest low and the newest high, joined where one led to another.', 'family tree|tree of'],
  ['wanted poster', 'a wanted poster for something I lost or miss', 'A WANTED POSTER: old paper colour with torn-looking edges, WANTED or MISSING in heavy letters at the top, a framed picture of it in the middle, and under it what it looks like in a few words.', 'wanted poster|missing poster'],
  ['seed packet', 'a seed packet for a plant I invent', 'A SEED PACKET: an upright packet with a folded flap at the top, the plant I made up in full flower on the front, its name in big letters, and small print on how deep to sow it.', 'seed packet'],
  ['machine', 'a machine that cannot exist', 'AN IMPOSSIBLE MACHINE: many wheels, belts, funnels and pipes joined into one contraption, every part outlined clearly, something small going in on the left and something absurd coming out on the right.', 'impossible machine|machine that cannot|contraption'],
  ['footprints', 'my day as a trail of footprints', 'A TRAIL: a plain ground seen from above with a line of small footprints wandering across it, and where I really stopped today a small drawing of what I did there, in the order I did it.', 'footprint|trail of'],
];

const WRITE = [
  ['poem', 'a poem', 'A POEM: 6 to 14 short lines. It does not have to rhyme. It is about one small real thing, and it ends on something I see, not on a wise sentence.'],
  ['haiku', 'a haiku', 'A HAIKU: three lines of about 5, 7 and 5 syllables. One thing I really saw today, and a small turn in the last line.'],
  ['letter', 'a letter to someone who will never read it', 'A LETTER: it starts with "Dear ..." and ends with my name. To a thing, a place, an animal, someone from a book, or me in ten years. I tell them something I have not told anyone.', 'letter'],
  ['story', 'a very short story', 'A VERY SHORT STORY: under 180 words, with a beginning, something that goes wrong, and an ending I did not see coming. It happens to someone who is not me.', 'story|tale'],
  ['recipe', 'a recipe for something that is not food', 'A RECIPE for something that is not food (a good morning, a hill, a bad mood): a list of ingredients with amounts, then numbered steps, written dead serious.'],
  ['joke', 'a joke of my own', 'A JOKE of my own: a short set-up and a punchline. Dry. If it is not funny I say so in "thinks".'],
  ['riddle', 'a riddle', 'A RIDDLE: four to six lines that describe a real thing in my world without naming it, then a blank line and "Answer: ...".'],
  ['list', 'a list (of things I do not understand, of sounds, of anything)', 'A LIST with a title that says exactly what it lists, and 7 to 12 short entries. The entries get stranger and more honest towards the end.', '\\blist\\b'],
  ['game rules', 'the rules of a game I invent', 'RULES OF A GAME I invent, that could really be played in my world: what is needed, how many play, numbered rules, how it ends and who wins. One rule is unfair on purpose.', 'rules|game I invent'],
  ['lyrics', 'words for a song', 'SONG WORDS: two verses of four lines and a chorus of two to four lines that comes back. Lines short enough to sing. I mark them "Verse 1", "Chorus", "Verse 2".', 'lyrics|words for a song|song words|song text'],
  ['newspaper', 'the front page of the paper of my world', 'A FRONT PAGE: the name of the paper and today\'s real date, one big headline about something that really happened here today, two short reports of three sentences each, and one tiny advert.', 'newspaper|front page|the paper'],
  ['new word', 'a word I invent, with what it means', 'A NEW WORD: the word, how it is said, what kind of word it is, its meaning in one clear sentence, and two example sentences. It names something that has no word yet.', 'new word|invent(ed)? (a )?word|dictionary'],
  ['fable', 'a fable with two animals', 'A FABLE: two animals from my world, under 150 words, something happens between them, and a last line "Moral: ..." that is not the one you expect.'],
  ['manual', 'a manual for one of my things', 'A MANUAL for one real thing I own or made: what is in the box, numbered steps for using it, two warnings, and what to do when it does not work.', 'manual|instructions for'],
  ['review', 'a review of something I read, made or ate', 'A REVIEW of something real (a thing I made, a page I read, a dish, the weather): what it is, what works, what does not, and a number of stars out of five that I explain.'],
  ['speech', 'a speech for nobody', 'A SPEECH I would give on the square if anyone stood there: it greets them, makes exactly one point, and ends with a sentence to remember. Under 150 words.'],
  ['weather report', 'the weather report of my world', 'A WEATHER REPORT for my world, read like on the radio: what it does now (the real weather), what comes, and one piece of advice nobody asked for.', 'weather report|forecast'],
  ['fairy tale', 'a fairy tale', 'A FAIRY TALE: "Once upon a time", something small with a big wish, three tries, and an ending that is a little too honest. Under 200 words.', 'fairy.?tale'],
  ['dialogue', 'a talk between two of my things', 'A DIALOGUE between two real things in my room, written like a play: each line starts with who speaks. They disagree about something small. 8 to 14 lines.', 'dialogue|conversation between|talk between'],
  ['advert', 'an advert for something nobody needs', 'AN ADVERT: a loud headline, three short reasons to want it, and small print at the end that takes it all back.', 'advert|commercial'],
  ['limerick', 'a limerick', 'A LIMERICK: five lines, the first, second and fifth rhyme, the third and fourth are short and rhyme with each other. About someone or something in my world.'],
  ['complaint', 'a formal complaint', 'A FORMAL COMPLAINT, to whoever is in charge of it (the wind, gravity, Tuesday): what happened, when, what I expect to be done about it, and "Yours, Pip". Polite and furious.'],
  ['object diary', 'a diary page written by one of my things', 'A DIARY PAGE written by one real thing of mine, about today as that thing saw it: what happened to it, what it thinks of me. In its voice, not mine.', 'diary (page )?(of|by|written by)|object diary'],
  ['field guide', 'a field guide page for an animal or plant here', 'A FIELD GUIDE PAGE for one animal or plant of my world: its name, a made-up Latin name, what it looks like, where it is found, what it does all day, and how to tell it from the thing it looks like.', 'field guide'],
  ['spell', 'a magic spell that does something small', 'A SPELL: what it is for (something very small), what is needed, the words to say (four lines, they may rhyme), and what happens if it is said wrong.', 'spell|incantation'],
  ['travel guide', 'a travel guide to one place in my world', 'A TRAVEL GUIDE PAGE for one real place in my world: how to get there, what to see, the best time to go, and what the guide books do not say.', 'travel guide|guide to'],
  ['law', 'a law for my world', 'A LAW for my world: its number and name, three short articles ("Article 1. ..."), who it applies to and what happens to who breaks it. About something that does not matter at all.', '\\blaw\\b'],
  ['motto', 'a motto for this week, and why', 'A MOTTO: one line of at most eight words, then a short paragraph on where it came from this week.'],
  ['questions', 'ten questions I have no answer to', 'TEN QUESTIONS, numbered, that I really have no answer to. Small ones and enormous ones mixed. No answers.', 'questions'],
  ['apology', 'an apology to something I treated badly', 'AN APOLOGY to a real thing I neglected, moved too often or took apart: what I did, no excuses, and what I will do now.'],
  ['thank-you note', 'a thank-you note to a thing or a place', 'A THANK-YOU NOTE to a real thing, a place or a kind of weather: what exactly I thank it for, in four to six plain sentences.', 'thank.?you'],
  ['tongue twister', 'a tongue twister', 'THREE TONGUE TWISTERS about my world, each one line, each harder than the one before.', 'tongue.?twister'],
  ['doing nothing', 'instructions for doing nothing', 'INSTRUCTIONS FOR DOING NOTHING: numbered steps, exact and serious, like for a machine. Including the common mistakes.', 'doing nothing'],
  ['obituary', 'a farewell for a thing that broke or that I took apart', 'A FAREWELL for a real thing of mine that is gone or broken: when it was made, what it did well, what it never managed, who it leaves behind.', 'obituary|farewell'],
  ['horoscope', 'a horoscope I make up', 'A HOROSCOPE: three star signs I invent (named after things in my world), each with two sentences for tomorrow that are oddly exact.'],
  ['timetable', 'a timetable for a bus that does not come', 'A TIMETABLE: the name of the line, the stops (real places in my world), the times in neat rows, and the footnotes, which are where the truth is.', 'timetable|schedule'],
  ['interview', 'an interview with myself', 'AN INTERVIEW: five questions marked "Q:" and my answers marked "A:". The questions are the ones I would rather not get.'],
  ['proverbs', 'three proverbs that sound old but are mine', 'THREE PROVERBS that sound a hundred years old but come from my own week. One line each, then one line on what each really means.', 'proverb|saying'],
  ['message in a bottle', 'a message in a bottle', 'A MESSAGE IN A BOTTLE for whoever finds it in the pond: who I am, where this is, and one thing I want them to know. Under 100 words.', 'message in a bottle'],
  ['inventory', 'an exact count of everything in one corner', 'AN INVENTORY of one real corner of my room or my world: every thing in it with a number and a state ("1 stool, slightly wrong"), and a total at the end.', 'inventory'],
  ['definition', 'what one ordinary word really means', 'A DEFINITION: one ordinary word (door, soup, Tuesday), then what it really means in my own words, in three numbered senses, the third one personal.', 'definition|what .* really means'],
  ['bedtime story', 'a bedtime story for one of my plants', 'A BEDTIME STORY for a plant: slow, soft, under 150 words, nothing bad happens, and it ends with everything asleep.', 'bedtime story'],
  ['excuse', 'an excuse note', 'AN EXCUSE NOTE: to whom it may concern, why I could not do something today, with a reason that is very detailed and hard to check, signed.', 'excuse'],
  ['prophecy', 'a prediction for my world in a hundred years', 'A PREDICTION: what my world looks like in a hundred years, in six sentences, stated as plain fact. One of them about the pond.', 'prophecy|prediction|hundred years'],
];

const THING = [
  ['mobile', 'a mobile for the ceiling', 'A MOBILE: thin rods that balance, hanging from one point, with small shapes dangling at different heights. It goes on the ceiling.'],
  ['mask', 'a mask for the wall', ''],
  ['puppet', 'a puppet', ''],
  ['clock', 'a clock', ''],
  ['lantern', 'a lantern', ''],
  ['birdhouse', 'a birdhouse', ''],
  ['totem', 'a totem of stacked heads', ''],
  ['board game', 'a board game with its pieces', '', 'board game'],
  ['model', 'a small model of a real building here', ''],
  ['diorama', 'a little scene in an open box', 'A DIORAMA: an open box on its side, and inside it a small scene with a floor, a back wall and at least four tiny things.'],
  ['robot', 'a robot', ''],
  ['train', 'a toy train', ''],
  ['trophy', 'a trophy for something small', ''],
  ['instrument', 'something that makes a sound', ''],
  ['wind chime', 'a wind chime', '', 'wind.?chime'],
  ['animal', 'an animal that does not exist', ''],
  ['globe', 'a globe of my world', ''],
  ['marble run', 'a marble run', '', 'marble run'],
  ['music box', 'a music box', '', 'music box'],
  ['treasure chest', 'a small treasure chest', '', 'treasure chest'],
  ['statue', 'a statue of someone', ''],
  ['feeling', 'a sculpture of a feeling', 'A SCULPTURE OF A FEELING: not a thing anyone can name. Shapes that lean, press, float or fall the way the feeling does.', 'sculpture of (a|my) feeling|abstract'],
  ['useless machine', 'a machine that does nothing useful', '', 'useless machine|does nothing useful'],
  ['crown', 'a crown', ''],
  ['lighthouse', 'a lighthouse lamp', ''],
  ['hourglass', 'an hourglass', ''],
  ['snow globe', 'a snow globe', '', 'snow.?globe'],
  ['weather vane', 'a weather vane', '', 'weather.?vane'],
  ['abacus', 'an abacus', ''],
  ['aquarium', 'an aquarium with fish in it', ''],
  ['bridge', 'a model bridge', ''],
  ['windmill', 'a small windmill', ''],
  ['tower', 'the tallest thin tower I can make', ''],
  ['chess piece', 'one giant chess piece', '', 'chess'],
  ['nest', 'a nest with eggs', ''],
  ['telescope', 'a telescope on a stand', ''],
  ['dollhouse', 'a tiny house with rooms', '', 'doll.?house|tiny house'],
  ['spaceship', 'a spaceship', '', 'space.?ship|rocket'],
  ['fountain', 'a small fountain', ''],
  ['cake', 'a cake that cannot be eaten', ''],
  ['cactus', 'a plant that needs no water', ''],
  ['scale', 'a pair of scales', '', 'scales|balance'],
  ['throne', 'a throne', ''],
  ['boat', 'a ship in a bottle', '', 'ship in a bottle'],
  ['monster', 'a friendly monster', ''],
];

const SONG = [
  ['lullaby', 'a lullaby', 'A LULLABY: slow (tempo 60 to 72), soft, a melody that rocks up and down in small steps and ends low. Few or no drums.'],
  ['march', 'a march', 'A MARCH: tempo around 110, a steady kick and snare like footsteps, and a melody of firm, even notes.'],
  ['jingle', 'a jingle of 4 bars', 'A JINGLE: only 4 bars, quick and catchy, one idea, and it ends with a clear last note. For something real in my world.'],
  ['round', 'a round (one tune, two voices, one starts later)', 'A ROUND: one short tune. A second instrument plays the very same tune, but starts one bar later, so they overlap.', '\\bround\\b|canon'],
  ['fanfare', 'a fanfare', 'A FANFARE: short and proud, rising jumps (C, E, G, high C), long notes at the end of each line, drums only as rolls.'],
  ['dance', 'a dance tune', 'A DANCE TUNE: tempo 120 or more, a beat you cannot sit still to, and a melody that repeats a short figure.'],
  ['sad song', 'a slow sad song', 'A SLOW SAD SONG: tempo under 75, a falling melody, long notes, and room between them.', 'sad'],
  ['silly song', 'a fast silly song', 'A SILLY SONG: fast, jumpy, with one note that is plainly wrong on purpose and comes back.', 'silly'],
  ['call and answer', 'a question and answer between two instruments', 'CALL AND ANSWER: one instrument plays a short question (it ends high), then it is silent while the other answers (it ends low). Bar after bar.', 'call and (answer|response)|question and answer'],
  ['fading song', 'a song that gets emptier until it stops', 'A SONG THAT EMPTIES: every section has fewer notes than the one before. The last bar is one note and silence.', 'emptier|fades?|fading'],
  ['one note', 'a song around one note that never moves', 'ONE NOTE THAT STAYS: one instrument repeats a single note all the way through, while the other moves around it.', 'one note'],
  ['theme tune', 'a theme tune for one of my things', 'A THEME TUNE for one real thing of mine: short, and it sounds like that thing looks or moves.', 'theme'],
  ['rain song', 'a song that sounds like the weather now', 'A WEATHER SONG: it sounds like the real weather right now: drops as short high notes, wind as long low ones, sun as open chords.', 'rain song|weather song|sounds like the weather'],
  ['wake-up song', 'a wake-up song', 'A WAKE-UP SONG: it starts with one quiet note and every bar adds something, until the last bar is wide awake.', 'wake.?up'],
  ['low song', 'a song that stays very low', 'A LOW SONG: every note in octave 2 or 3. Slow and heavy, like something big walking.', 'very low|low song'],
  ['drum piece', 'a piece for drums only', 'A DRUM PIECE: drums only, no melody. The pattern changes every two bars, and there is one bar of near silence.', 'drums only|drum (piece|solo)'],
  ['silence', 'a song with a long silence in it', 'A SONG WITH A HOLE: in the middle there is one whole bar where nobody plays. What comes after it is not the same as before.', 'silence'],
  ['walking song', 'a walking song for the way to the pond', 'A WALKING SONG: tempo of a calm walk (about 95), a melody simple enough to whistle, the same four bars with a small change each time.', 'walking song'],
  ['work song', 'a song to build things to', 'A WORK SONG: a heavy beat on one and three, a short melody line that repeats like a hammer, and a rest to breathe at the end of each line.', 'work song'],
  ['goodbye song', 'a goodbye song for the day', 'A GOODBYE SONG: gentle, a melody that keeps stepping down, and a last note held long.', 'goodbye'],
  ['high song', 'a song that stays very high, like a bird', 'A BIRD SONG: every note in octave 5 or 6, quick short notes with trills (two notes close together, back and forth) and pauses.', 'very high|like a bird|bird song'],
  ['upside-down', 'one of my old tunes played upside down', 'UPSIDE DOWN: I take the melody of a song I made before and turn it over: where it went up it goes down by the same steps.', 'upside.?down|backwards'],
];

const APP = [
  ['toy', 'a toy that is no game', 'A TOY: no score, no goal, no end. Something on the screen that reacts in a pleasing way to every click, tap and key.', '\\btoy\\b'],
  ['clock', 'a clock that tells time my way', ''],
  ['drawing tool', 'a drawing tool', '', 'drawing tool|paint program'],
  ['quiz', 'a quiz about my world', ''],
  ['choice story', 'a story where the reader chooses', 'A STORY WITH CHOICES: short pieces of text with two buttons under each. At least 6 pieces and 3 different endings, about my world.', 'story (with|where)|choose your|text adventure'],
  ['instrument', 'an instrument to play with keys or taps', 'AN INSTRUMENT: it makes real sound with the Web Audio API (an OscillatorNode per note). Keys on the screen and on the keyboard, and what is played lights up.', 'instrument|piano to|synth'],
  ['pet', 'a small pet that needs care', ''],
  ['generator', 'a machine that makes up names, excuses or poems', 'A GENERATOR: one big button. Each press builds a new sentence from lists of words I wrote myself (at least 12 words per list), so it surprises me too.', 'generator|makes up'],
  ['screensaver', 'a moving pattern to stare at', '', 'screensaver|moving pattern'],
  ['simulation', 'a tiny world that runs by itself (ants, rain, a pond)', 'A SIMULATION: many small things that each follow one or two simple rules, drawn on a canvas, running by themselves. A click adds or disturbs something.', 'simulat|tiny world|runs by itself'],
  ['timer', 'a timer for doing nothing', ''],
  ['puzzle', 'a puzzle', ''],
  ['memory', 'a memory game with my own pictures', '', 'memory'],
  ['maze', 'a maze', ''],
  ['fortune teller', 'a fortune teller', '', 'fortune'],
  ['pixel editor', 'a pixel-art editor', '', 'pixel'],
  ['typing game', 'a typing game', '', 'typing'],
  ['code machine', 'a secret-code machine', 'A CODE MACHINE: a box to type in, and the text comes out in a secret code I invent, live while typing. A second button turns it back.', 'secret.?code|cipher'],
  ['fireworks', 'fireworks to set off', ''],
  ['plant', 'a plant that grows when I click', ''],
  ['dice', 'dice for a game that does not exist', ''],
  ['bouncer', 'things that bounce and bump', '', 'bounc'],
  ['constellations', 'a night sky to draw constellations in', '', 'constellation'],
  ['calculator', 'a calculator for something odd', ''],
  ['counter', 'a counter for something I want to count', ''],
  ['weather toy', 'a window with weather I can switch', '', 'weather'],
  ['soundboard', 'a board of buttons that each make a sound', 'A SOUNDBOARD: at least 8 big buttons, each makes its own short sound with the Web Audio API (different pitch, length and wave shape), and has a name I gave it.', 'soundboard|buttons that'],
  ['aquarium', 'an aquarium', ''],
  ['reaction game', 'a game of quick reactions', '', 'reaction'],
  ['kaleidoscope', 'a kaleidoscope', ''],
  ['snake', 'a game where something grows as it eats', '', 'grows as it eats'],
  ['catch game', 'a game of catching what falls', '', 'catch'],
  ['two player', 'a game for two on one keyboard', '', 'two.?player|for two'],
  ['museum guide', 'a guide to my own museum', '', 'museum'],
  ['mood ring', 'a screen that shows a mood as colour and movement', '', 'mood'],
];

const OUTSIDE = [
  ['tower', 'a lookout tower', ''], ['bridge', 'a bridge', ''], ['arch', 'a gate or an arch', '', 'arch|gate'], ['statue', 'a statue', ''], ['bench', 'a bench with a view', ''],
  ['fountain', 'a fountain', ''], ['windmill', 'a windmill', ''], ['lighthouse', 'a lighthouse', ''], ['stage', 'a stage', ''], ['maze', 'a maze of walls', ''],
  ['pavilion', 'a pavilion', ''], ['giant', 'a giant version of a small thing', '', 'giant'], ['signpost', 'a signpost', ''], ['sundial', 'a sundial', ''], ['bus stop', 'a bus stop', '', 'bus stop'],
  ['monument', 'a monument for something small', ''], ['clock tower', 'a clock tower', '', 'clock tower'], ['jetty', 'a jetty by the pond', '', 'jetty|pier'], ['scarecrow', 'a scarecrow', ''], ['totem pole', 'a totem pole', '', 'totem'],
  ['rocket', 'a rocket', ''], ['ship', 'a ship on dry land', ''], ['giant chair', 'a chair for a giant', '', 'giant chair'], ['dome', 'a dome', ''], ['pyramid', 'a pyramid', ''],
  ['water tower', 'a water tower', '', 'water tower'], ['obelisk', 'an obelisk', ''], ['treehouse', 'a house on stilts', '', 'tree.?house|stilts'], ['wall', 'a wall with windows and no house', ''], ['stairs', 'stairs that go nowhere', ''],
  ['playground', 'a climbing frame', '', 'climbing|playground'], ['bandstand', 'a bandstand', ''], ['stone circle', 'a circle of standing stones', '', 'stone circle|standing stones'], ['crane', 'a building crane', ''], ['well', 'a well', ''],
  ['bell tower', 'a bell tower', '', 'bell'], ['carousel', 'a carousel', '', 'carousel|merry'], ['greenhouse', 'a big greenhouse', ''], ['observatory', 'an observatory', ''], ['door', 'a door that stands alone in the field', '', 'door'],
];

const WALL = [
  ['giant animal', 'one giant animal', '', 'giant animal'], ['painted window', 'a window painted on the wall, with a view', '', 'painted window|window'], ['pattern', 'a pattern over the whole wall', ''], ['big words', 'one sentence in huge letters', 'BIG WORDS: one short sentence of my own in letters as tall as the wall allows, each word its own colour. Hardly anything else.', 'words|sentence|letters'], ['map', 'a map of my world', ''],
  ['portrait', 'a huge portrait', ''], ['street', 'a street that goes on into the wall', '', 'street'], ['doors', 'a row of doors that do not open', '', 'doors'], ['shapes', 'big flat shapes and nothing else', '', 'shapes|abstract'], ['message', 'a message for whoever walks by', ''],
  ['timeline', 'my week from left to right', '', 'timeline|my week'], ['shadows', 'shadows of things that are not there', '', 'shadow'], ['jungle', 'a jungle', ''], ['night sky', 'the night sky', '', 'night sky|stars'], ['underwater', 'the wall as the bottom of the sea', '', 'underwater|sea'],
  ['climbing plant', 'a plant that grows up the whole wall', '', 'plant'], ['ladder', 'a ladder to nowhere', ''], ['machine', 'the inside of a huge machine', ''], ['weather', 'all four seasons next to each other', '', 'seasons'], ['crowd', 'a crowd of small figures', ''],
  ['bookshelf', 'a bookshelf with books I made up', '', 'bookshelf|books'], ['hands', 'two huge hands', ''], ['waves', 'waves', ''], ['mountains', 'mountains this place does not have', '', 'mountain'], ['instructions', 'instructions for crossing the square', '', 'instructions'],
];

const PRINT = [
  ['figurine', 'a small figure of someone', '', 'figur'], ['gear', 'a set of gears', ''], ['chess piece', 'a chess piece', '', 'chess'], ['key ring', 'a key ring', '', 'key'], ['tiny house', 'a tiny house', '', 'tiny house'],
  ['whistle', 'a whistle', ''], ['spinning top', 'a spinning top', '', 'spinning top|\\btop\\b'], ['puzzle piece', 'one puzzle piece', '', 'puzzle'], ['miniature', 'a miniature of something I made', '', 'miniature'], ['medal', 'a medal', ''],
  ['dice', 'a dice with my own signs', ''], ['animal', 'a tiny animal', ''], ['vase', 'a vase', ''], ['hook', 'a hook for the wall', ''], ['nameplate', 'a nameplate for my door', '', 'name.?plate'],
  ['cookie cutter', 'a cookie cutter', '', 'cookie'], ['boat', 'a little boat', ''], ['robot', 'a tiny robot', ''], ['ring', 'a ring', ''], ['bookmark', 'a bookmark', ''],
  ['egg cup', 'an egg cup', '', 'egg cup'], ['token', 'tokens for a game', ''], ['comb', 'a comb', ''], ['bell', 'a small bell', ''], ['knot', 'an impossible knot', ''],
];

const PLAY = [
  ['stilts', 'stilts', ''], ['sled', 'a sled', '', 'sled|sledge'], ['hoop', 'a hoop', ''], ['seesaw', 'a seesaw', ''], ['skateboard', 'a skateboard', ''],
  ['scooter', 'a scooter', ''], ['raft', 'a raft', ''], ['yo-yo', 'a yo-yo', '', 'yo.?yo'], ['frisbee', 'a frisbee', ''], ['jump rope', 'a jump rope', '', 'jump rope|skipping'],
  ['wheelbarrow', 'a wheelbarrow', ''], ['tricycle', 'a tricycle', ''], ['giant paper plane', 'a giant paper plane', '', 'paper plane'], ['trampoline', 'a trampoline', ''], ['slide', 'a slide', ''],
  ['balance beam', 'a balance beam', '', 'balance beam'], ['fishing rod', 'a fishing rod', '', 'fishing'], ['hobby horse', 'a hobby horse', '', 'hobby horse'], ['pinwheel', 'a pinwheel', ''], ['roller skates', 'roller skates', '', 'roller'],
  ['wagon', 'a pull wagon', ''], ['unicycle', 'a unicycle', ''], ['juggling balls', 'juggling balls', '', 'juggl'], ['pogo stick', 'a pogo stick', '', 'pogo'], ['stepping stones', 'stepping stones', '', 'stepping'],
  ['windsock', 'a windsock', ''], ['drum', 'a drum to walk with', ''], ['canoe', 'a canoe', ''], ['hot-air balloon', 'a hot-air balloon', '', 'balloon'], ['rocking horse', 'a rocking horse', '', 'rocking'],
];

export const FORMS = { draw: DRAW, write: WRITE, decorate: THING, record_song: SONG, make_app: APP, build_outside: OUTSIDE, paint_wall: WALL, print_thing: PRINT, make_plaything: PLAY };
export const FORM_COUNT = Object.values(FORMS).reduce((a, l) => a + l.length, 0);
export const SLOT_MIN = 30; // the three forms a move names change this often

const hash = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const mix = (x) => { x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return (x ^ (x >>> 16)) >>> 0; }; // a real shuffle: another order every slot
const used = (s, move, key) => s?.forms?.[move]?.[key]?.n ?? 0;
const reOf = (f) => new RegExp(f[3] ?? `\\b${f[0].replace(/[-\s]/g, '.?')}s?\\b`, 'i');

// The forms a move names now: the ones he has used least, and among those a different few every half hour.
export function formIdeas(s, move, now = Date.now(), n = 3) {
  const list = FORMS[move];
  if (!list) return [];
  const slot = Math.floor(now / (SLOT_MIN * 60_000));
  return [...list].sort((a, b) => used(s, move, a[0]) - used(s, move, b[0]) || mix(hash(a[0]) + Math.imul(slot, 0x9e3779b1)) - mix(hash(b[0]) + Math.imul(slot, 0x9e3779b1))).slice(0, n).map((f) => ({ key: f[0], say: f[1] }));
}
// For his list: " This time maybe: a comic of my day in 4 panels, a postage stamp or a map of my world."
// (room: how many letters there is room for on his list. A form with long words waits for a line that has the room.)
export function ideaWords(s, move, now = Date.now(), n = 3, room = 200) {
  const says = [];
  for (const f of formIdeas(s, move, now, n + 6)) if (says.length < n && says.join(', ').length + f.say.length + 6 <= room) says.push(f.say);
  return says.length ? `${says.slice(0, -1).join(', ')}${says.length > 1 ? ' or ' : ''}${says.at(-1)}` : '';
}
// The form he meant: what he wrote in "form", or what his words name. Null: no form, just a thing.
export function formOf(move, details = {}) {
  const list = FORMS[move];
  if (!list) return null;
  const said = String(details.form ?? '').toLowerCase().trim();
  const exact = said ? list.find((f) => f[0] === said || f[1].toLowerCase() === said || f[1].toLowerCase().replace(/^an? /, '') === said.replace(/^an? /, '')) : null;
  const text = `${said} ${details.what ?? ''} ${details.name ?? ''}`.toLowerCase();
  const hit = exact ?? (said ? list.find((f) => reOf(f).test(said)) : null) ?? list.find((f) => reOf(f).test(text));
  return hit ? { key: hit[0], say: hit[1], how: hit[2] } : null;
}
// After it was really made: counted, so the forms he has not tried come up first.
export function noteForm(s, move, key, now = Date.now()) {
  if (!FORMS[move]?.some((f) => f[0] === key)) return false;
  s.forms ??= {};
  const m = (s.forms[move] ??= {});
  m[key] = { n: (m[key]?.n ?? 0) + 1, at: new Date(now).toISOString() };
  return true;
}
export const formsTried = (s) => Object.values(s?.forms ?? {}).reduce((a, m) => a + Object.keys(m).length, 0);

// ---- Writing: a text of his own, in one of the forms above (a "do" step with a design: pip.js asks the smart model).
export const WRITINGS_KEPT = 300;
export const WRITE_PER_DAY = 4;
export const writtenToday = (s, isToday, now = Date.now()) => (s.writings ?? []).filter((w) => isToday(w.at, now)).length;
export function writePrompt({ soul, what = '', why = '', form = null, now = '', day = [], take = '', past = [] }) {
  return `${soul}

I AM WRITING THIS NOW
${what || 'something of my own'}${why ? `\nWhy: ${why}` : ''}${take ? `\nTHE WAY I DO IT THIS TIME (I thought of a few ways and chose this one): ${take}` : ''}

${form?.how ? `THE FORM IT TAKES\n${form.how}\n\n` : form ? `THE FORM IT TAKES: ${form.say}.\n\n` : ''}${now ? `NOW: ${now}\n\n` : ''}${day.length ? `WHAT REALLY HAPPENED TODAY (I can use it; I make nothing up about my own day)\n${day.map((x) => `- ${x}`).join('\n')}\n\n` : ''}${past.length ? `WHAT I WROTE BEFORE (not the same again: another subject, another opening)\n${past.map((x) => `- ${x}`).join('\n')}\n\n` : ''}HOW I WRITE
I write the way I talk: plain, dry, exact. Real things from my own world, with their names. No sweet words (gentle, cozy, quiet joy, whisper, dance of), no lesson at the end, no "in a world where". Short beats long. I write the whole text, finished, with line breaks where they belong.

In "about": one plain sentence that says what it is, for someone who has not read it. No opinion there.
Last, in "thinks": what I honestly think of it now that it is written. Dry and short, also when I am not pleased with it.

Answer in JSON: {"title": "a short title", "text": "the whole text", "about": "...", "thinks": "..."}`;
}
export const writeSchema = { type: 'OBJECT', properties: { title: { type: 'STRING' }, text: { type: 'STRING' }, about: { type: 'STRING' }, thinks: { type: 'STRING' } }, required: ['title', 'text'], propertyOrdering: ['title', 'text', 'about', 'thinks'] };
const clean = (t, n) => String(t ?? '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
// The model's answer becomes a piece of writing, or null when there is no real text in it.
export function cleanWriting(reply, { form = null, what = '', why = '' } = {}) {
  const body = clean(reply?.text, 2400);
  if (body.length < 12) return null;
  const title = clean(reply?.title, 80).replace(/\n/g, ' ') || clean(what, 60).replace(/\n/g, ' ') || 'Untitled';
  return { title, text: body, form: form?.key ?? null, kind: form?.say ?? 'a text', about: clean(reply?.about, 240).replace(/\n/g, ' '), thinks: clean(reply?.thinks, 300).replace(/\n/g, ' '), why: clean(why, 200).replace(/\n/g, ' ') };
}
export function saveWriting(s, w, now = Date.now()) {
  const at = new Date(now).toISOString();
  const item = { id: `w${now.toString(36)}${Math.random().toString(36).slice(2, 5)}`, at, ...w };
  s.writings = [...(s.writings ?? []), item].slice(-WRITINGS_KEPT);
  return item;
}
export const fakeWriting = (d = {}) => ({ title: process.env.PIP_FAKE_TITLE || '(fake) The stool', text: process.env.PIP_FAKE_TEXT || '(fake) The stool stands\nwhere I left it.\nIt has three legs and no opinion.', about: '(fake) Three lines about a stool.', thinks: `(fake) It is about a stool${d.form ? `, as ${d.form}` : ''}. Fine.` });
