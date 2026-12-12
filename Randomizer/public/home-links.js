/**
 * File:    home-links.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Home Mode Fun Links page (US-20): free kids' learning sites.
 */
const LINKS = [
  ['Storyline Online', 'Reading', 'Famous actors read picture books aloud.', 'https://www.storylineonline.net/'],
  ['PBS KIDS Games', 'Math', 'Learning games with favorite PBS characters.', 'https://pbskids.org/games'],
  ['NASA Space Place', 'Science', 'Space games, crafts and facts from NASA.', 'https://spaceplace.nasa.gov/'],
  ['National Geographic Kids', 'Geography', 'Animals, places and amazing facts.', 'https://kids.nationalgeographic.com/'],
  ['Scratch', 'Coding', 'Make your own games and animations with blocks.', 'https://scratch.mit.edu/'],
  ['Code.org', 'Coding', 'Short coding puzzles and the Hour of Code.', 'https://code.org/'],
  ['Khan Academy', 'Math', 'Free practice for math, reading and more.', 'https://www.khanacademy.org/'],
  ['Smithsonian Learning Lab', 'History', 'Explore real museum objects and pictures.', 'https://learninglab.si.edu/'],
  ['SciJinks', 'Science', 'Weather and space games from NOAA and NASA.', 'https://scijinks.gov/'],
  ['Math Playground', 'Math', 'Logic puzzles and math games for every grade.', 'https://www.mathplayground.com/'],
  ['Ducksters', 'History', 'Kid-friendly history, biographies and science.', 'https://www.ducksters.com/'],
  ['Poetry4Kids', 'Reading', 'Funny poems and tips to write your own.', 'https://www.poetry4kids.com/'],
  ['World Atlas', 'Geography', 'Maps and facts about every country.', 'https://www.worldatlas.com/'],
  ['Blockly Games', 'Coding', 'Puzzle games that teach real coding ideas.', 'https://blockly.games/']
];

(async () => {
  await studentHeader('home');
  homeTabs('Fun Links');
  $('links').innerHTML = LINKS.map(([name, cat, desc, url]) => `
    <a class="linkcard" href="${url}" target="_blank" rel="noopener" style="border-left-color:${catColor(cat, true)}">
      <span class="sub">${esc(cat)}</span><b>${esc(name)}</b><span>${esc(desc)}</span></a>`).join('');
})();
