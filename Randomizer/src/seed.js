/**
 * File:    seed.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Demo data: 1 teacher, 1 homeroom (join code ROOM4B), 24 students (full names, IDs),
 *          6 categories, 15 topics, 45 quiz questions (3 per topic),
 *          4 Home Mode stories and 2 sample assignments.
 *          seedIfEmpty() runs on first start. "npm run seed" resets it.
 *
 * Teacher login:  ms.ottor / class123
 * Student login:  class code ROOM4B + PIN (see STUDENTS below), or ROOM5A for the second class
 */
const bcrypt = require('bcryptjs');
const { pinHash } = require('./app');

// [title, description, link, [[question, [4 choices], index of correct choice], ...]]
const CATEGORIES = [
  ['Science', [
    ['The Solar System', 'Tour the planets and find out what makes each one special.', 'https://spaceplace.nasa.gov/planets/', [
      ['Which planet is closest to the Sun?', ['Venus', 'Earth', 'Mercury', 'Mars'], 2],
      ['Which is the largest planet?', ['Saturn', 'Jupiter', 'Neptune', 'Earth'], 1],
      ['Which planet is known as the Red Planet?', ['Mars', 'Venus', 'Uranus', 'Mercury'], 0]]],
    ['The Water Cycle', 'Follow a raindrop from the ocean to the clouds and back.', 'https://www.weather.gov/jetstream/hydro', [
      ['When water turns into vapor, it is called...', ['Condensation', 'Evaporation', 'Precipitation', 'Runoff'], 1],
      ['Clouds form through...', ['Condensation', 'Erosion', 'Melting', 'Freezing'], 0],
      ['Rain, snow and hail are forms of...', ['Evaporation', 'Collection', 'Precipitation', 'Condensation'], 2]]],
    ['Animal Habitats', 'Where animals live and how they survive there.', 'https://kids.nationalgeographic.com/animals', [
      ['A habitat is...', ['A type of food', 'The natural home where an animal lives', 'A kind of weather', 'An animal family'], 1],
      ['Camels are best suited to which habitat?', ['Desert', 'Ocean', 'Rainforest', 'Arctic'], 0],
      ['Polar bears live in...', ['The desert', 'The rainforest', 'The Arctic', 'Grasslands'], 2]]]
  ]],
  ['Math', [
    ['Fractions', 'Halves, thirds and quarters with pizza and pie.', 'https://www.khanacademy.org/math/arithmetic/fraction-arithmetic', [
      ['Which fraction is equal to one half?', ['1/3', '2/4', '3/5', '1/4'], 1],
      ['1/4 + 1/4 = ?', ['1/8', '2/8', '1/2', '2/16'], 2],
      ['Which is larger?', ['1/3', '1/5', 'They are equal', '1/8'], 0]]],
    ['Multiplication Facts', 'Practice times tables up to 12.', 'https://www.khanacademy.org/math/arithmetic/arith-review-multiply-divide', [
      ['7 x 8 = ?', ['54', '56', '63', '48'], 1],
      ['6 x 9 = ?', ['54', '56', '45', '63'], 0],
      ['12 x 12 = ?', ['124', '132', '144', '122'], 2]]]
  ]],
  ['Reading', [
    ['Main Idea', 'Find what a story or paragraph is mostly about.', null, [
      ['The main idea of a paragraph is...', ['The longest sentence', 'What it is mostly about', 'The last word', 'The title of the book'], 1],
      ['Details in a paragraph...', ['Support the main idea', 'Change the topic', 'Are always numbers', 'Come only at the end'], 0],
      ['The main idea is often found in the...', ['Page number', 'Author name', 'First sentence', 'Index'], 2]]],
    ['Fables and Morals', 'Short stories with a lesson at the end.', 'https://www.storylineonline.net/', [
      ['A fable usually ends with...', ['A recipe', 'A lesson, or moral', 'A map', 'A poem'], 1],
      ['Characters in fables are often...', ['Animals that act like people', 'Robots', 'Real presidents', 'Planets'], 0],
      ['The moral of "The Tortoise and the Hare" is...', ['Always run fast', 'Never race', 'Slow and steady wins the race', 'Hares are kind'], 2]]]
  ]],
  ['History', [
    ['Ancient Egypt', 'Pyramids, pharaohs and the Nile River.', 'https://kids.nationalgeographic.com/history/article/ancient-egypt', [
      ['Which river was central to Ancient Egypt?', ['Amazon', 'Nile', 'Danube', 'Mississippi'], 1],
      ['Rulers of Ancient Egypt were called...', ['Pharaohs', 'Emperors', 'Presidents', 'Mayors'], 0],
      ['Egyptian writing made of pictures is called...', ['Cursive', 'Braille', 'Hieroglyphics', 'Morse code'], 2]]],
    ['Nigerian Independence', 'How Nigeria became independent from Britain on 1 October 1960.', null, [
      ['In what year did Nigeria become independent?', ['1957', '1960', '1963', '1970'], 1],
      ['Who was the first Prime Minister of Nigeria?', ['Abubakar Tafawa Balewa', 'Nnamdi Azikiwe', 'Obafemi Awolowo', 'Yakubu Gowon'], 0],
      ['Nigeria became a republic in...', ['1960', '1966', '1963', '1979'], 2]]]
  ]],
  ['Geography', [
    ['Continents and Oceans', 'The seven continents and five oceans.', 'https://kids.nationalgeographic.com/geography', [
      ['How many continents are there?', ['5', '6', '7', '8'], 2],
      ['Which is the largest ocean?', ['Atlantic', 'Pacific', 'Indian', 'Arctic'], 1],
      ['Nigeria is on which continent?', ['Africa', 'Asia', 'Europe', 'South America'], 0]]],
    ['The Great Lakes', 'Five large lakes in North America, including Lake Michigan.', null, [
      ['How many Great Lakes are there?', ['3', '4', '5', '6'], 2],
      ['Milwaukee is on which lake?', ['Lake Erie', 'Lake Michigan', 'Lake Huron', 'Lake Ontario'], 1],
      ['Which Great Lake is the largest?', ['Lake Superior', 'Lake Ontario', 'Lake Erie', 'Lake Michigan'], 0]]],
    ['Maps and Compass', 'North, south, east, west and how to read a map.', null, [
      ['The sun rises in the...', ['West', 'North', 'East', 'South'], 2],
      ['The opposite of north is...', ['East', 'South', 'West', 'Up'], 1],
      ['A map key (legend) tells you...', ['What the symbols mean', 'The weather', 'The time', 'Who drew it'], 0]]]
  ]],
  ['Coding', [
    ['What is an Algorithm?', 'Step by step instructions, like a recipe.', 'https://code.org/', [
      ['An algorithm is...', ['A type of computer', 'A set of step by step instructions', 'A video game', 'A password'], 1],
      ['Which is most like an algorithm?', ['A recipe', 'A photo', 'A song title', 'A color'], 0],
      ['If the steps are in the wrong order, the result...', ['Is always fine', 'Gets faster', 'Might be wrong', 'Turns blue'], 2]]],
    ['Build with Blocks', 'Make your first animation with block code.', 'https://scratch.mit.edu/', [
      ['In Scratch, you build code by...', ['Typing long commands', 'Snapping blocks together', 'Drawing with a pen', 'Talking to it'], 1],
      ['In Scratch, the characters are called...', ['Sprites', 'Robots', 'Avatars', 'Pixels'], 0],
      ['A loop in code...', ['Deletes everything', 'Stops the program', 'Repeats steps', 'Changes the color'], 2]]],
    ['Staying Safe Online', 'Passwords, privacy and being kind online.', null, [
      ['Which is the strongest password?', ['password123', 'mydog', 'T7#qL!9vR2', '12345678'], 2],
      ['A fake message that tries to trick you into sharing your password is called...', ['Phishing', 'Gaming', 'Coding', 'Streaming'], 0],
      ['Which is safe to share with a stranger online?', ['Your home address', 'Your favorite color', 'Your password', 'Your school name'], 1]]]
  ]]
];


// Iteration 4: more topics with links, added after the first 15 so the demo data above keeps its topic numbers
const MORE_TOPICS = [
  ['Science', 'Weather and Seasons', 'Why we have summer and winter, and how clouds tell the weather.', 'https://scijinks.gov/', [
    ['What causes the seasons?', ['The Moon', 'The tilt of the Earth', 'Wind', 'Clouds'], 1],
    ['A tool that measures temperature is a...', ['Thermometer', 'Ruler', 'Compass', 'Scale'], 0],
    ['Dark, tall clouds often bring...', ['Snowmen', 'Rainbows only', 'Storms', 'Fog'], 2]]],
  ['Science', 'Plants and Sunlight', 'How plants make their own food from sunlight.', 'https://www.ducksters.com/science/photosynthesis.php', [
    ['Plants make food using...', ['Moonlight', 'Sunlight', 'Sand', 'Music'], 1],
    ['The green part of a leaf that catches light is...', ['Chlorophyll', 'Bark', 'Pollen', 'Root'], 0],
    ['Plants take in water through their...', ['Flowers', 'Leaves', 'Roots', 'Seeds'], 2]]],
  ['Math', 'Telling Time', 'Read clocks and work out how much time has passed.', 'https://www.mathplayground.com/', [
    ['How many minutes are in an hour?', ['30', '60', '100', '24'], 1],
    ['A quarter past 3 is...', ['3:15', '3:45', '3:30', '2:45'], 0],
    ['From 2:00 to 4:30 is how long?', ['2 hours', '3 hours', '2 hours 30 minutes', '30 minutes'], 2]]],
  ['Math', 'Shapes and Angles', 'Triangles, squares and the angles inside them.', 'https://www.khanacademy.org/math/geometry-home', [
    ['How many sides does a hexagon have?', ['5', '6', '7', '8'], 1],
    ['A right angle measures...', ['90 degrees', '45 degrees', '180 degrees', '60 degrees'], 0],
    ['A shape with 4 equal sides and 4 right angles is a...', ['Triangle', 'Circle', 'Square', 'Pentagon'], 2]]],
  ['Reading', 'Poetry Fun', 'Rhymes, rhythm and writing your own short poem.', 'https://www.poetry4kids.com/', [
    ['Words that end with the same sound...', ['Rhyme', 'Spell', 'Shout', 'Count'], 0],
    ['A group of lines in a poem is called a...', ['Chapter', 'Stanza', 'Paragraph', 'Page'], 1],
    ['A haiku has how many lines?', ['2', '5', '3', '10'], 2]]],
  ['History', 'Inventors and Inventions', 'The people behind the light bulb, the telephone and more.', 'https://www.ducksters.com/biography/inventors.php', [
    ['Who is known for the telephone?', ['Thomas Edison', 'Alexander Graham Bell', 'Isaac Newton', 'Marie Curie'], 1],
    ['The Wright brothers built the first successful...', ['Airplane', 'Car', 'Boat', 'Rocket'], 0],
    ['The printing press made it easier to...', ['Cook food', 'Travel', 'Make many copies of books', 'Tell time'], 2]]],
  ['Geography', 'Countries of Africa', 'Explore the 54 countries of Africa and their capitals.', 'https://kids.nationalgeographic.com/geography/countries', [
    ['How many countries are in Africa?', ['24', '54', '74', '12'], 1],
    ['The capital of Nigeria is...', ['Abuja', 'Lagos', 'Kano', 'Ibadan'], 0],
    ['The largest desert in Africa is the...', ['Gobi', 'Mojave', 'Sahara', 'Kalahari'], 2]]],
  ['Coding', 'Finding Bugs', 'What a bug is and how coders find and fix them.', 'https://code.org/learn', [
    ['A mistake in code is called a...', ['Bug', 'Byte', 'Blob', 'Badge'], 0],
    ['Fixing mistakes in code is called...', ['Drawing', 'Debugging', 'Downloading', 'Dancing'], 1],
    ['A good first step to find a bug is to...', ['Delete everything', 'Turn off the screen', 'Test one step at a time', 'Guess'], 2]]]
];

// Home Mode stories (US-19): [title, category, body (paragraphs split by \n\n), [[question, [4 choices], answer], ...]]
const STORIES = [
  ['Tola and the Traveling Raindrop', 'Science',
   'Tola was a tiny raindrop living in a big blue lake. One sunny morning, the sun warmed the water, and Tola felt lighter and lighter. Before she knew it, she was floating up into the sky as water vapor.\n\n' +
   'High above the ground the air was cold. Tola cooled down and squeezed together with millions of other drops. Together they made a big, fluffy cloud.\n\n' +
   'The cloud grew heavier and darker. Finally, Tola and her friends fell back down as rain. She landed on a hill, rolled into a stream, and the stream carried her all the way back to the lake.\n\n' +
   '"What a trip," said Tola. "I can\'t wait to do it again tomorrow."',
   [['What made Tola float up into the sky?', ['The wind blew her', 'The sun warmed the water', 'A bird carried her', 'She jumped'], 1],
    ['What did Tola and the other drops make together in the sky?', ['A rainbow', 'A snowman', 'A cloud', 'A river'], 2]]],
  ['Ada\'s Map Adventure', 'Geography',
   'Ada\'s class was going on a treasure hunt in the park. Her teacher gave each team a map and a compass.\n\n' +
   '"The map key tells you what each symbol means," said her teacher. Ada looked closely. A blue shape meant the pond, a small green triangle meant a tree, and a red X meant the treasure.\n\n' +
   'The compass needle pointed north. The map showed the treasure was east of the big oak tree. Ada remembered that the sun rises in the east, and the morning sun was right in front of her. "This way!" she said.\n\n' +
   'Her team walked east, past the pond, and found a small box under a bench. Inside was a note: "Great map reading, explorers!"',
   [['What does a map key tell you?', ['What the symbols mean', 'What time it is', 'Who drew the map', 'How to open the box'], 0],
    ['Which way did Ada\'s team walk to find the treasure?', ['North', 'South', 'West', 'East'], 3]]],
  ['Bolt the Robot Makes a Sandwich', 'Coding',
   'Bolt was a brand new robot, and he wanted to make a peanut butter sandwich. Maya wrote him a list of steps.\n\n' +
   'Bolt read the list from top to bottom: "Put the bread on the plate. Spread the peanut butter. Open the jar." Bolt tried to spread peanut butter from a closed jar. Nothing happened.\n\n' +
   '"Oops," laughed Maya. "The steps are in the wrong order." She moved "Open the jar" to the top and tried again.\n\n' +
   'This time Bolt opened the jar, put the bread on the plate, and spread the peanut butter. It worked! "A list of steps in the right order is called an algorithm," Maya told him. Bolt beeped happily and took a bite. Well, he pretended to. Robots don\'t eat.',
   [['Why did Bolt\'s first sandwich not work?', ['He ran out of bread', 'The steps were in the wrong order', 'He was too tired', 'The plate was broken'], 1],
    ['What is a list of steps in the right order called?', ['A recipe book', 'A robot', 'An algorithm', 'A sandwich'], 2]]],
  ['The Pizza Party Problem', 'Math',
   'Leo, Ada, Sam and Maya ordered one big pizza for their study group. The pizza came cut into 8 equal slices.\n\n' +
   '"How do we share it fairly?" asked Sam. Ada counted: 8 slices and 4 friends. "Each of us gets 2 slices," she said.\n\n' +
   'Leo thought about it. "2 slices out of 8 is 2/8. That is the same as 1/4 of the whole pizza." Everyone checked, and he was right.\n\n' +
   'Then Maya\'s little brother walked in and asked for some. The friends each gave him part of a slice, and everyone agreed it was the fairest pizza party ever.',
   [['How many equal slices was the pizza cut into?', ['4', '6', '8', '10'], 2],
    ['What fraction of the whole pizza did each friend get at first?', ['1/2', '1/4', '1/8', '2/3'], 1]]],
  ['The Fox Who Counted Carrots', 'Math',
   'Fennel the fox ran a tiny vegetable stand. Every morning she lined up her carrots in rows of four.\n\n' +
   'On Monday she had 3 rows, so she had 12 carrots. A rabbit bought 5, and Fennel smiled as she counted what was left.\n\n' +
   'On Tuesday she made 5 rows of four. "That is 20 carrots," she said proudly. "Multiplying is so much faster than counting one by one!"',
   [['How many carrots are in 3 rows of four?', ['7', '12', '10', '16'], 1],
    ['How many carrots were left on Monday after the rabbit bought 5?', ['7', '8', '6', '5'], 0]]],
  ['Kemi Builds a Kite', 'History',
   'Kemi\'s grandfather told her that people have flown kites for more than 2,000 years. The first kites were made in China from silk and bamboo.\n\n' +
   'Kemi gathered sticks, paper and string. She tied the sticks in a cross, stretched paper over them and added a long tail.\n\n' +
   'At the park the wind caught her kite, and it climbed high into the sky. "Inventors long ago would be proud," Grandpa laughed.',
   [['Where were the first kites made?', ['Egypt', 'France', 'China', 'Brazil'], 2],
    ['What did Kemi add to help her kite fly straight?', ['A long tail', 'A bell', 'A light', 'A motor'], 0]]],
  ['The Map in the Attic', 'Geography',
   'Jayden found an old map in the attic. It had a compass rose in the corner with N, S, E and W.\n\n' +
   'The map showed a red X to the east of a big oak tree. Jayden walked out the back door, found the oak, and turned east, toward the sunrise.\n\n' +
   'Ten steps later he found a small tin box. Inside was a note from his mom: "Great map reading! Dinner is ready."',
   [['Which way did Jayden walk from the oak tree?', ['North', 'East', 'West', 'South'], 1],
    ['What part of a map shows directions?', ['The compass rose', 'The title', 'The scale', 'The border'], 0]]],
  ['Robo-Chef Gets the Steps Wrong', 'Coding',
   'Robo-Chef wanted to make a sandwich. Its program said: put on jam, close the sandwich, get the bread.\n\n' +
   'Robo-Chef poured jam right onto the plate. Then it tried to close a sandwich that was not there. Jam everywhere!\n\n' +
   'Mia looked at the code and swapped the steps around: get the bread, put on jam, close the sandwich. This time the sandwich was perfect.',
   [['Why did Robo-Chef make a mess?', ['It ran out of jam', 'The steps were in the wrong order', 'It was too fast', 'The bread was old'], 1],
    ['What did Mia do to fix the program?', ['She put the steps in the right order', 'She turned it off', 'She added more jam', 'She bought a new robot'], 0]]]
];

// [first, middle, last, PIN, XP, streak, days since last active (null = never), topics done [[index, score %]], avatar, color, on top 5]
const STUDENTS = [
  ['Amara', 'Chidinma', 'Okafor', '4821', 640, 9, 0, [[0, 100], [1, 100], [3, 67], [5, 100], [8, 100], [10, 67], [12, 100], [13, 100]], 'owl', '#6d4fb3', 1],
  ['Leo', 'James', 'Novak', '3370', 520, 6, 1, [[0, 100], [3, 100], [4, 67], [7, 100], [12, 67], [13, 100]], 'rocket', '#2f6fb5', 1],
  ['Zainab', 'Amina', 'Bello', '5512', 470, 4, 0, [[1, 67], [2, 100], [5, 100], [6, 67], [9, 100]], 'flower', '#c0474b', 1],
  ['Mateo', null, 'Ramirez', '6604', 300, 2, 2, [[0, 100], [3, 67], [12, 100]], 'fox', '#b8701a', 0],
  ['Chloe', 'Grace', 'Bennett', '7139', 260, 3, 1, [[5, 67], [6, 100], [10, 67]], 'cat', '#23827a', 0],
  ['Jess', 'Marie', 'Thompson', '2245', 180, 0, 9, [[12, 100], [13, 67]], 'star', '#2f6fb5', 0],
  ['Ava', 'Rose', 'Kowalski', '9081', 90, 0, 12, [[0, 67]], 'star', '#2f6fb5', 0],
  ['Noah', 'Daniel', 'Peterson', '1468', 0, 0, null, [], 'star', '#2f6fb5', 0],
  ['Ethan', 'Michael', 'Johnson', '3916', 410, 5, 0, [[0, 100], [2, 67], [4, 100], [9, 100], [11, 67]], 'robot', '#2f6fb5', 1],
  ['Sofia', 'Isabel', 'Hernandez', '7720', 380, 3, 1, [[1, 100], [5, 100], [6, 67], [10, 100]], 'turtle', '#3f8f3a', 1],
  ['Kwame', 'Kofi', 'Mensah', '2058', 350, 4, 0, [[3, 100], [4, 67], [7, 100], [8, 67]], 'lion', '#b8701a', 1],
  ['Lily', 'Anne', 'Schmidt', '6483', 330, 2, 1, [[2, 100], [5, 67], [6, 100], [14, 67]], 'fish', '#23827a', 0],
  ['Aiden', 'Thomas', 'Nguyen', '1597', 290, 1, 3, [[11, 67], [12, 100], [13, 100]], 'planet', '#6d4fb3', 0],
  ['Priya', 'Lakshmi', 'Patel', '8264', 270, 2, 0, [[1, 100], [8, 67], [9, 100]], 'book', '#c0474b', 0],
  ['Omar', 'Hassan', 'Abdi', '4402', 240, 0, 8, [[0, 67], [7, 67], [14, 100]], 'bolt', '#9a7d0a', 0],
  ['Grace', 'Elizabeth', 'Murphy', '5139', 220, 1, 2, [[5, 100], [10, 67]], 'cat', '#c0474b', 0],
  ['Jayden', 'Malik', 'Washington', '3685', 200, 0, 5, [[3, 33], [4, 67]], 'dog', '#3f8f3a', 0],
  ['Mia', 'Sophia', 'Rossi', '9327', 160, 1, 1, [[6, 100], [2, 67]], 'sun', '#9a7d0a', 1],
  ['Lucas', 'Andrew', 'Wojcik', '6051', 140, 0, 10, [[12, 33], [13, 67]], 'robot', '#23827a', 0],
  ['Hana', 'Yuki', 'Tanaka', '2794', 120, 1, 0, [[9, 67]], 'flower', '#6d4fb3', 0],
  ['Elijah', 'Samuel', 'Brooks', '8846', 80, 0, 4, [[0, 33]], 'dog', '#2f6fb5', 0],
  ['Fatima', 'Zahra', 'Ali', '1203', 60, 0, 6, [[8, 67]], 'owl', '#23827a', 0],
  ['Diego', 'Alejandro', 'Torres', '5768', 30, 0, 15, [], 'fox', '#c0474b', 0],
  ['Ruby', 'Claire', "O'Neill", '3452', 0, 0, null, [], 'star', '#2f6fb5', 0]
];

// Room 5A (US-25), same fields as STUDENTS minus the top 5 flag
const ROOM_5A = [
  ['Daniel', 'Oluwaseun', 'Adeyemi', '5301', 710, 6, 0, [[2, 100], [5, 100], [9, 67], [15, 100], [19, 100]], 'rocket', '#2f6fb5'],
  ['Emma', 'Louise', 'Carter', '5302', 560, 3, 1, [[0, 100], [6, 67], [17, 100]], 'flower', '#d1477f'],
  ['Yusuf', 'Ibrahim', 'Khan', '5303', 430, 2, 2, [[3, 67], [4, 100], [18, 67]], 'lion', '#b8701a'],
  ['Olivia', 'Mae', 'Fischer', '5304', 310, 0, 9, [[8, 67], [10, 100]], 'owl', '#6d4fb3'],
  ['Marcus', 'Lee', 'Green', '5305', 150, 1, 3, [[12, 33]], 'robot', '#23827a'],
  ['Amina', null, 'Diallo', '5306', 0, 0, null, [], 'star', '#2f6fb5']
];

// Home Mode history for a few students: [student index, kind, story id or null, score, xp, days ago]
const HOME = [[0, 'story', 1, 2, 20, 3], [0, 'story', 2, 2, 20, 2], [0, 'math', null, 14, 14, 1],
  [2, 'story', 4, 1, 10, 1], [2, 'scramble', null, 4, 20, 0], [8, 'math', null, 18, 18, 0], [8, 'story', 3, 2, 20, 2],
  [10, 'scramble', null, 3, 15, 1], [13, 'story', 1, 2, 20, 0], [17, 'math', null, 9, 9, 1]];

async function seedIfEmpty(db) {
  const row = await db.get('SELECT COUNT(*) AS n FROM teachers');
  if (row.n > 0) return false;

  const t = await db.run('INSERT INTO teachers (username, display_name, password_hash) VALUES (?,?,?)',
    ['ms.ottor', 'Ms. Ottor', await bcrypt.hash('class123', 10)]);
  const h = await db.run('INSERT INTO homerooms (name, grade, join_code, teacher_id) VALUES (?,?,?,?)',
    ['Room 4B', 'Grade 4', 'ROOM4B', t.lastID]);

  const topicIds = [];
  for (const [name, topics] of CATEGORIES) {
    const c = await db.run('INSERT INTO categories (name) VALUES (?)', [name]);
    for (const [title, desc, link, questions] of topics) {
      const r = await db.run('INSERT INTO topics (category_id, title, description, link) VALUES (?,?,?,?)', [c.lastID, title, desc, link]);
      topicIds.push(r.lastID);
      for (const [prompt, choices, answer] of questions) {
        await db.run('INSERT INTO questions (topic_id, prompt, choices, answer) VALUES (?,?,?,?)',
          [r.lastID, prompt, JSON.stringify(choices), answer]);
      }
    }
  }

  const catIds = Object.fromEntries((await db.all('SELECT id, name FROM categories')).map(c => [c.name, c.id]));
  for (const [cat, title, desc, link, questions] of MORE_TOPICS) {
    const r = await db.run('INSERT INTO topics (category_id, title, description, link) VALUES (?,?,?,?)', [catIds[cat], title, desc, link]);
    topicIds.push(r.lastID);
    for (const [prompt, choices, answer] of questions)
      await db.run('INSERT INTO questions (topic_id, prompt, choices, answer) VALUES (?,?,?,?)', [r.lastID, prompt, JSON.stringify(choices), answer]);
  }

  const studentIds = [];
  for (const [k, [first, middle, last, pin, xp, streak, daysAgo, done, avatar, color, board]] of STUDENTS.entries()) {
    const s = await db.run(
      `INSERT INTO students (homeroom_id, first_name, middle_name, last_name, student_no, pin, xp, streak_days, last_active, avatar, avatar_color, show_on_board)
       VALUES (?,?,?,?,?,?,?,?, ${daysAgo === null ? 'NULL' : `date('now','localtime','-${daysAgo} days')`}, ?,?,?)`,
      [h.lastID, first, middle, last, 'S' + (24001 + k), pinHash(h.lastID, pin), xp, streak, avatar, color, board]);
    studentIds.push(s.lastID);
    let n = 0;
    for (const [i, score] of done) {
      n += 1;
      await db.run(`INSERT INTO completions (student_id, topic_id, score, completed_at)
                    VALUES (?,?,?, datetime('now','localtime','-${(daysAgo || 0) + n * 3} days'))`, [s.lastID, topicIds[i], score]);
    }
  }

  for (const [title, category, body, questions] of STORIES) {
    await db.run('INSERT INTO stories (title, category, body, questions) VALUES (?,?,?,?)',
      [title, category, body, JSON.stringify(questions.map(([prompt, choices, answer]) => ({ prompt, choices, answer })))]);
  }
  for (const [i, kind, item, score, xp, ago] of HOME) {
    await db.run(`INSERT INTO home_activity (student_id, kind, item_id, score, xp, created_at)
                  VALUES (?,?,?,?,?, datetime('now','localtime','-${ago} days'))`, [studentIds[i], kind, item, score, xp]);
  }

  // Two sample assignments (US-12): Fractions due in 5 days, The Solar System due in 2 days
  await db.run(`INSERT INTO assignments (homeroom_id, topic_id, due_date) VALUES (?,?, date('now','localtime','+5 days'))`, [h.lastID, topicIds[3]]);
  await db.run(`INSERT INTO assignments (homeroom_id, topic_id, due_date) VALUES (?,?, date('now','localtime','+2 days'))`, [h.lastID, topicIds[0]]);
  // Iteration 4: more assignments, one of them overdue
  for (const [i, days] of [[4, 9], [11, 12], [14, -2], [16, 7]])
    await db.run(`INSERT INTO assignments (homeroom_id, topic_id, due_date) VALUES (?,?, date('now','localtime','${days >= 0 ? '+' : ''}${days} days'))`, [h.lastID, topicIds[i]]);

  // US-25 A second homeroom for the same teacher
  const h2 = await db.run('INSERT INTO homerooms (name, grade, join_code, teacher_id) VALUES (?,?,?,?)', ['Room 5A', 'Grade 5', 'ROOM5A', t.lastID]);
  for (const [k, [first, middle, last, pin, xp, streak, daysAgo, done, avatar, color]] of ROOM_5A.entries()) {
    const s = await db.run(
      `INSERT INTO students (homeroom_id, first_name, middle_name, last_name, student_no, pin, xp, streak_days, last_active, avatar, avatar_color)
       VALUES (?,?,?,?,?,?,?,?, ${daysAgo === null ? 'NULL' : `date('now','localtime','-${daysAgo} days')`}, ?,?)`,
      [h2.lastID, first, middle, last, 'S' + (25001 + k), pinHash(h2.lastID, pin), xp, streak, avatar, color]);
    let n = 0;
    for (const [i, score] of done) {
      n += 1;
      await db.run(`INSERT INTO completions (student_id, topic_id, score, completed_at) VALUES (?,?,?, datetime('now','localtime','-${(daysAgo || 0) + n * 4} days'))`, [s.lastID, topicIds[i], score]);
    }
  }
  await db.run(`INSERT INTO assignments (homeroom_id, topic_id, due_date) VALUES (?,?, date('now','localtime','+4 days'))`, [h2.lastID, topicIds[19]]);
  return true;
}

module.exports = { seedIfEmpty, CATEGORIES, STUDENTS, STORIES };

// "npm run seed": delete the file database and rebuild it
if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const { openDb } = require('./db');
  const file = path.join(__dirname, '..', 'randomizer.sqlite');
  if (fs.existsSync(file)) fs.unlinkSync(file);
  const db = openDb(file);
  db.init().then(() => seedIfEmpty(db)).then(() => {
    console.log('Database reset. Teacher: ms.ottor / class123. Students: class code ROOM4B, e.g. Noah PIN 1468');
    db.raw.close();
  });
}
