export type Question = {
  question: string;
  options: string[];
  correct: string;
};

export const apiDummyData: Question[] = [
  {
    question: "What is the capital of France?",
    options: ["Paris", "London", "Berlin", "Madrid"],
    correct: "Paris",
  },
  {
    question: "Who wrote the novel '1984'?",
    options: [
      "George Orwell",
      "Ernest Hemingway",
      "Mark Twain",
      "Charles Dickens",
    ],
    correct: "George Orwell",
  },
  {
    question: "What is the largest planet in our solar system?",
    options: ["Earth", "Mars", "Jupiter", "Venus"],
    correct: "Jupiter",
  },
  {
    question: "Who painted the Mona Lisa?",
    options: [
      "Vincent Van Gogh",
      "Pablo Picasso",
      "Leonardo da Vinci",
      "Claude Monet",
    ],
    correct: "Leonardo da Vinci",
  },
  {
    question: "What is the chemical symbol for gold?",
    options: ["G", "Go", "Au", "Ag"],
    correct: "Au",
  },
  {
    question: "What is the tallest mountain in the world?",
    options: ["K2", "Mount Everest", "Kilimanjaro", "Mount Fuji"],
    correct: "Mount Everest",
  },
  {
    question: "Who discovered penicillin?",
    options: [
      "Marie Curie",
      "Alexander Fleming",
      "Isaac Newton",
      "Albert Einstein",
    ],
    correct: "Alexander Fleming",
  },
  {
    question: "What is the smallest country in the world?",
    options: ["Monaco", "Vatican City", "San Marino", "Liechtenstein"],
    correct: "Vatican City",
  },
  {
    question: "What is the longest river in the world?",
    options: [
      "Amazon River",
      "Nile River",
      "Yangtze River",
      "Mississippi River",
    ],
    correct: "Nile River",
  },
  {
    question: "Who invented the telephone?",
    options: [
      "Alexander Graham Bell",
      "Thomas Edison",
      "Nikola Tesla",
      "Guglielmo Marconi",
    ],
    correct: "Alexander Graham Bell",
  },
  {
    question: "What is the capital of Australia?",
    options: ["Sydney", "Melbourne", "Perth", "Canberra"],
    correct: "Canberra",
  },
  {
    question: "Who is the author of 'Pride and Prejudice'?",
    options: ["Emily Bronte", "Jane Austen", "Charles Dickens", "Mark Twain"],
    correct: "Jane Austen",
  },
  {
    question: "What is the largest ocean in the world?",
    options: [
      "Atlantic Ocean",
      "Indian Ocean",
      "Arctic Ocean",
      "Pacific Ocean",
    ],
    correct: "Pacific Ocean",
  },
  {
    question: "What is the square root of 144?",
    options: ["12", "14", "16", "18"],
    correct: "12",
  },
  {
    question: "Who was the first person to walk on the moon?",
    options: [
      "Neil Armstrong",
      "Buzz Aldrin",
      "Yuri Gagarin",
      "Michael Collins",
    ],
    correct: "Neil Armstrong",
  },
  {
    question: "What is the capital of Canada?",
    options: ["Toronto", "Vancouver", "Ottawa", "Montreal"],
    correct: "Ottawa",
  },
  {
    question: "Who painted 'The Starry Night'?",
    options: [
      "Pablo Picasso",
      "Vincent Van Gogh",
      "Claude Monet",
      "Leonardo da Vinci",
    ],
    correct: "Vincent Van Gogh",
  },
  {
    question: "What is the chemical symbol for Hydrogen?",
    options: ["H", "He", "Hy", "Ho"],
    correct: "H",
  },
  {
    question: "What is the capital of Spain?",
    options: ["Barcelona", "Valencia", "Seville", "Madrid"],
    correct: "Madrid",
  },
  {
    question: "Who is the author of 'To Kill a Mockingbird'?",
    options: [
      "Harper Lee",
      "J.D. Salinger",
      "F. Scott Fitzgerald",
      "Ernest Hemingway",
    ],
    correct: "Harper Lee",
  },
  {
    question: "What is the largest continent in the world?",
    options: ["Africa", "Asia", "Europe", "North America"],
    correct: "Asia",
  },
  {
    question: "What is the capital of Japan?",
    options: ["Osaka", "Kyoto", "Tokyo", "Hiroshima"],
    correct: "Tokyo",
  },
  {
    question: "Who is the author of 'The Great Gatsby'?",
    options: [
      "Ernest Hemingway",
      "F. Scott Fitzgerald",
      "John Steinbeck",
      "Mark Twain",
    ],
    correct: "F. Scott Fitzgerald",
  },
  {
    question: "What is the chemical symbol for Oxygen?",
    options: ["O", "Ox", "Og", "Op"],
    correct: "O",
  },
  {
    question: "What is the capital of Italy?",
    options: ["Venice", "Milan", "Rome", "Naples"],
    correct: "Rome",
  },
  {
    question: "What is the capital of Germany?",
    options: ["Frankfurt", "Munich", "Berlin", "Hamburg"],
    correct: "Berlin",
  },
  {
    question: "Who is the author of 'Moby Dick'?",
    options: [
      "Herman Melville",
      "Ernest Hemingway",
      "Mark Twain",
      "Charles Dickens",
    ],
    correct: "Herman Melville",
  },
  {
    question: "What is the largest country in the world by land area?",
    options: ["China", "Canada", "USA", "Russia"],
    correct: "Russia",
  },
  {
    question: "Who invented the light bulb?",
    options: [
      "Thomas Edison",
      "Alexander Graham Bell",
      "Nikola Tesla",
      "Albert Einstein",
    ],
    correct: "Thomas Edison",
  },
  {
    question: "What is the capital of India?",
    options: ["Mumbai", "Delhi", "Bangalore", "Chennai"],
    correct: "Delhi",
  },
  {
    question: "Who is the author of 'War and Peace'?",
    options: [
      "Leo Tolstoy",
      "Fyodor Dostoevsky",
      "Anton Chekhov",
      "Vladimir Nabokov",
    ],
    correct: "Leo Tolstoy",
  },
  {
    question: "What is the deepest ocean in the world?",
    options: [
      "Atlantic Ocean",
      "Indian Ocean",
      "Arctic Ocean",
      "Pacific Ocean",
    ],
    correct: "Pacific Ocean",
  },
  {
    question: "What is the square root of 256?",
    options: ["16", "18", "20", "22"],
    correct: "16",
  },
  {
    question: "Who was the first woman to fly solo across the Atlantic Ocean?",
    options: [
      "Amelia Earhart",
      "Sally Ride",
      "Valentina Tereshkova",
      "Eileen Collins",
    ],
    correct: "Amelia Earhart",
  },
  {
    question: "What is the capital of Brazil?",
    options: ["Rio de Janeiro", "Sao Paulo", "Brasilia", "Salvador"],
    correct: "Brasilia",
  },
  {
    question: "Who painted 'The Scream'?",
    options: [
      "Edvard Munch",
      "Pablo Picasso",
      "Vincent Van Gogh",
      "Claude Monet",
    ],
    correct: "Edvard Munch",
  },
  {
    question: "What is the chemical symbol for Iron?",
    options: ["Ir", "In", "I", "Fe"],
    correct: "Fe",
  },
  {
    question: "What is the capital of Russia?",
    options: ["St. Petersburg", "Moscow", "Sochi", "Vladivostok"],
    correct: "Moscow",
  },
  {
    question: "Who is the author of 'The Catcher in the Rye'?",
    options: [
      "J.D. Salinger",
      "F. Scott Fitzgerald",
      "Ernest Hemingway",
      "John Steinbeck",
    ],
    correct: "J.D. Salinger",
  },
  {
    question: "What is the largest desert in the world?",
    options: ["Sahara", "Arabian", "Gobi", "Kalahari"],
    correct: "Sahara",
  },
  {
    question: "What is the capital of China?",
    options: ["Shanghai", "Beijing", "Guangzhou", "Shenzhen"],
    correct: "Beijing",
  },
  {
    question: "Who is the author of 'The Old Man and the Sea'?",
    options: [
      "Ernest Hemingway",
      "F. Scott Fitzgerald",
      "John Steinbeck",
      "Mark Twain",
    ],
    correct: "Ernest Hemingway",
  },
  {
    question: "What is the chemical symbol for Silver?",
    options: ["Si", "S", "Ag", "Al"],
    correct: "Ag",
  },
  {
    question: "What is the capital of Egypt?",
    options: ["Alexandria", "Giza", "Cairo", "Luxor"],
    correct: "Cairo",
  },
  {
    question: "Who is the author of 'The Adventures of Huckleberry Finn'?",
    options: [
      "Mark Twain",
      "Ernest Hemingway",
      "F. Scott Fitzgerald",
      "John Steinbeck",
    ],
    correct: "Mark Twain",
  },
  {
    question: "What is the capital of South Africa?",
    options: ["Johannesburg", "Durban", "Cape Town", "Pretoria"],
    correct: "Pretoria",
  },
  {
    question: "Who painted 'The Last Supper'?",
    options: ["Leonardo da Vinci", "Michelangelo", "Raphael", "Caravaggio"],
    correct: "Leonardo da Vinci",
  },
  {
    question: "What is the chemical symbol for Helium?",
    options: ["He", "H", "Ho", "Ha"],
    correct: "He",
  },
  {
    question: "What is the capital of Argentina?",
    options: ["Rosario", "Cordoba", "Buenos Aires", "Mendoza"],
    correct: "Buenos Aires",
  },
  {
    question: "Who is the author of 'The Odyssey'?",
    options: ["Homer", "Virgil", "Dante Alighieri", "Aristotle"],
    correct: "Homer",
  },
];
