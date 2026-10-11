export const practiceFacts = [
  'Water freezes at 0 C at standard pressure.',
  'The heart pumps blood around the body.',
  'Plants use sunlight during photosynthesis.',
  'A triangle has three straight sides.',
  'Earth completes one orbit of the Sun in about one year.',
];
export const practiceOutput = {questions:[
  {prompt:'At standard pressure, at what temperature does water freeze?',options:['0 C','100 C','50 C'],correctIndex:0,explanation:practiceFacts[0],citations:[{page:1,quote:practiceFacts[0]}]},
  {prompt:'What does the heart pump?',options:['Blood','Air','Sunlight'],correctIndex:0,explanation:practiceFacts[1],citations:[{page:2,quote:practiceFacts[1]}]},
  {prompt:'What do plants use during photosynthesis?',options:['Sunlight','Moonlight only','Sand'],correctIndex:0,explanation:practiceFacts[2],citations:[{page:3,quote:practiceFacts[2]}]},
  {prompt:'How many straight sides does a triangle have?',options:['Three','Four','Five'],correctIndex:0,explanation:practiceFacts[3],citations:[{page:4,quote:practiceFacts[3]}]},
  {prompt:'About how long does Earth take to orbit the Sun?',options:['One year','One hour','One week'],correctIndex:0,explanation:practiceFacts[4],citations:[{page:5,quote:practiceFacts[4]}]},
]};
