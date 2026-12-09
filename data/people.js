import { ORIGINAL_ADDITIONS } from "./age-motivation.js";
// Built-in comparison people. Dates come from public biographies; year-only or
// month-only dates are plotted mid-year / mid-month. major = a milestone worth a label.
// Same shape the AI prompt asks for when you add your own people.

const e = (date, title, major = false, note = "") => ({ date, title, major, note });

export const PEOPLE = [
  // Forbes' public profile data gives birthDate 1049241600000 (2003-04-02 UTC).
  // https://www.forbes.com/forbesapi/person/brendan-foody
  { id: "brendan-foody", name: "Brendan Foody", born: "2003-04-02", sex: "male", tagline: "Mercor", events: [
    { date: "2020-06", title: "Places eighth in policy debate at NSDA Nationals", major: true, note: "With Bellarmine teammate Avi Upadhyayula.", source: "https://thevalleycatholic.org/bellarmine-speech-and-debate-team-concludes-season-impressive-national-tournament-results" },
    { date: "2021", title: "Places seventh in domestic extemporaneous speaking at California states", major: false, note: "Individual result in the National Extemp division.", source: "https://chssa.org/wp-content/uploads/2023/08/2021-Results-Packet.pdf" },
    e("2023-01", "Co-founds Mercor", true),
    e("2023", "Leaves Georgetown to build Mercor"),
    e("2024", "Receives a Thiel Fellowship"),
    e("2024-09", "Mercor raises a $30M Series A", true),
    e("2025-02", "Mercor raises a $100M Series B"),
    e("2025-10", "Mercor reaches a $10B valuation", true),
  ] },
  // https://www.nvidia.com/en-us/about-nvidia/corporate-timeline/
  { id: "jensen-huang", name: "Jensen Huang", born: "1963-02-17", sex: "male", tagline: "NVIDIA", events: [
    { date: "1984", title: "Earns an electrical engineering degree at Oregon State", major: false, source: "https://engineering.oregonstate.edu/alumni-partners/oregon-stater-awards/searchable-awards-database/jen-hsun-huang-academy" },
    e("1993-04-05", "Co-founds NVIDIA", true),
    e("1999-01", "Takes NVIDIA public"),
    e("1999-08", "Introduces the GeForce 256", true),
    e("2006", "Introduces CUDA", true),
    e("2016", "Delivers the first DGX-1 to OpenAI", true),
    e("2018", "Introduces NVIDIA RTX"),
  ] },
  {
    id: "peter-thiel", name: "Peter Thiel", born: "1967-10-11", sex: "male", tagline: "PayPal, Palantir, Founders Fund",
    events: [
      e("1985-09", "Starts at Stanford"),
      e("1987", "Co-founds The Stanford Review", true, "Student newspaper"),
      e("1992-06", "Stanford law degree", false, "Then clerk, lawyer, derivatives trader"),
      e("1996-09", "Starts Thiel Capital Management", true),
      e("1998-12", "Co-founds Confinity / PayPal", true),
      e("2000-09", "Becomes PayPal CEO"),
      e("2002-10", "PayPal acquired for $1.5B", true),
      e("2003", "Co-founds Palantir", true),
      e("2004-08", "Invests $500K in Facebook"),
      e("2005", "Co-founds Founders Fund", true),
      e("2011", "First Thiel Fellowship cohort"),
      e("2012", "Co-founds Mithril Capital"),
      e("2014-09", "Publishes Zero to One"),
      e("2020-09", "Palantir goes public", true),
    ],
  },
  {
    id: "steve-jobs", name: "Steve Jobs", born: "1955-02-24", died: "2011-10-05", sex: "male", tagline: "Apple, NeXT, Pixar",
    events: [
      e("1972", "Drops out of Reed College"),
      e("1976-04", "Co-founds Apple", true),
      e("1977-04", "Apple II launches"),
      e("1980-12", "Apple goes public", true),
      e("1984-01", "Macintosh launches", true),
      e("1985-09", "Leaves Apple, founds NeXT", true),
      e("1986-01", "Buys Pixar from Lucasfilm"),
      e("1995-11", "Toy Story released", true, "Pixar's first feature film"),
      e("1996-12", "Apple buys NeXT, Jobs returns", true),
      e("2001-10", "Launches the iPod", true),
      e("2007-01", "Unveils the iPhone", true),
      e("2010-01", "Unveils the iPad"),
      e("2011-08", "Steps down as Apple CEO"),
    ],
  },
  {
    id: "elon-musk", name: "Elon Musk", born: "1971-06-28", sex: "male", tagline: "PayPal, SpaceX, Tesla",
    events: [
      e("1995", "Co-founds Zip2", true),
      e("1999-02", "Zip2 sold to Compaq for $307M"),
      e("1999-03", "Founds X.com", true, "Became PayPal"),
      e("2002-05", "Founds SpaceX", true),
      e("2002-10", "PayPal acquired for $1.5B", true),
      e("2004-02", "Invests in Tesla, becomes chairman"),
      e("2008-09", "Falcon 1 reaches orbit", true, "First privately built liquid-fuel rocket to do so"),
      e("2008-10", "Becomes Tesla CEO"),
      e("2010-06", "Tesla goes public"),
      e("2012-05", "Dragon docks with the ISS", true),
      e("2015-12", "Co-founds OpenAI"),
      e("2020-05", "Crew Dragon flies NASA astronauts", true),
    ],
  },
  {
    id: "jeff-bezos", name: "Jeff Bezos", born: "1964-01-12", sex: "male", tagline: "Amazon, AWS, Blue Origin",
    events: [
      e("1986-05", "Graduates from Princeton"),
      e("1994-07", "Founds Amazon", true),
      e("1995-07", "Amazon.com goes live"),
      e("1997-05", "Amazon goes public", true),
      e("2000-09", "Founds Blue Origin"),
      e("2006-03", "Launches AWS", true),
      e("2007-11", "Launches the Kindle"),
      e("2013-08", "Buys The Washington Post"),
      e("2021-07", "Steps down as Amazon CEO"),
    ],
  },
  {
    id: "bill-gates", name: "Bill Gates", born: "1955-10-28", sex: "male", tagline: "Microsoft, Gates Foundation",
    events: [
      e("1973-09", "Enters Harvard"),
      e("1975-04", "Co-founds Microsoft", true, "Leaves Harvard"),
      e("1980-11", "Signs the IBM PC contract", true),
      e("1985-11", "Windows 1.0 ships"),
      e("1986-03", "Microsoft goes public", true),
      e("1987-03", "Becomes a billionaire"),
      e("1995-08", "Windows 95 ships"),
      e("2000-01", "Steps down as CEO, Gates Foundation forms", true),
      e("2008-06", "Leaves daily work at Microsoft"),
      e("2010-08", "Launches the Giving Pledge"),
    ],
  },
  {
    id: "warren-buffett", name: "Warren Buffett", born: "1930-08-30", sex: "male", tagline: "Berkshire Hathaway",
    events: [
      e("1942-03", "Buys his first stock", false, "At age 11"),
      e("1950-09", "Starts at Columbia Business School", false, "Studies under Benjamin Graham"),
      e("1956-05", "Starts Buffett Partnership", true),
      e("1965-05", "Takes control of Berkshire Hathaway", true),
      e("2006-06", "Pledges most of his fortune to charity", true),
      e("2010-08", "Launches the Giving Pledge"),
      e("2025-05", "Announces he will step down as CEO"),
    ],
  },
  {
    id: "sam-altman", name: "Sam Altman", born: "1985-04-22", sex: "male", tagline: "Loopt, Y Combinator, OpenAI",
    events: [
      e("2005-06", "Drops out of Stanford, founds Loopt", true),
      e("2012-03", "Loopt sold to Green Dot for $43M"),
      e("2014-02", "Becomes president of Y Combinator", true),
      e("2015-12", "Co-founds OpenAI", true),
      e("2019-03", "Becomes CEO of OpenAI"),
      e("2022-11", "ChatGPT launches", true),
      e("2023-11", "Fired and reinstated within five days"),
    ],
  },
  {
    id: "mark-zuckerberg", name: "Mark Zuckerberg", born: "1984-05-14", sex: "male", tagline: "Facebook, Meta",
    events: [
      e("2004-02", "Launches Facebook", true),
      e("2006-09", "Opens Facebook to everyone"),
      e("2008-03", "Youngest self-made billionaire"),
      e("2012-04", "Buys Instagram for $1B"),
      e("2012-05", "Facebook goes public", true),
      e("2014-02", "Buys WhatsApp for $19B"),
      e("2021-10", "Renames Facebook to Meta"),
    ],
  },
  {
    id: "marie-curie", name: "Marie Curie", born: "1867-11-07", died: "1934-07-04", sex: "female", tagline: "Radioactivity, two Nobel Prizes",
    events: [
      e("1891-11", "Starts at the Sorbonne in Paris"),
      e("1895-07", "Marries Pierre Curie"),
      e("1898-07", "Discovers polonium", true),
      e("1898-12", "Discovers radium", true),
      e("1903-06", "Earns her doctorate in physics"),
      e("1903-12", "First woman to win a Nobel Prize", true, "Physics, shared with Pierre Curie and Becquerel"),
      e("1906-11", "First woman professor at the Sorbonne"),
      e("1911-12", "Second Nobel Prize, in Chemistry", true),
      e("1914", "Radium Institute opens in Paris"),
    ],
  },
  {
    id: "albert-einstein", name: "Albert Einstein", born: "1879-03-14", died: "1955-04-18", sex: "male", tagline: "Relativity, quantum theory",
    events: [
      e("1896-10", "Enrols at ETH Zurich"),
      e("1902-06", "Starts at the Swiss patent office"),
      e("1905-06", "Annus mirabilis: relativity, photoelectric effect", true),
      e("1909-10", "First professorship, at Zurich"),
      e("1915-11", "Completes general relativity", true),
      e("1919-11", "Eclipse results confirm relativity, he becomes famous"),
      e("1922-11", "Awarded the 1921 Nobel Prize in Physics", true),
      e("1933-10", "Settles in Princeton"),
    ],
  },
  // Forbes lists birthDate 876182400000 (1997-10-07 UTC).
  // https://www.forbes.com/forbesapi/person/scott-wu
  { id: "scott-wu", name: "Scott Wu", born: "1997-10-07", sex: "male", tagline: "Cognition, Lunchclub", events: [
    { date: "2011", title: "Wins the MATHCOUNTS national championship", major: true, note: "Individual champion for Louisiana.", source: "https://www.mathcounts.org/sites/default/files/MATHCOUNTS%20Champions%201984-Present.pdf" },
    { date: "2012-09", title: "Wins his first IOI gold medal", major: true, note: "22nd of 310 at the International Olympiad in Informatics.", source: "https://stats.ioinformatics.org/people/2686" },
    { date: "2013-07", title: "Wins a second IOI gold medal", major: false, note: "Fifth of 299 contestants.", source: "https://stats.ioinformatics.org/people/2686" },
    { date: "2014-07", title: "Places first at IOI with a perfect score", major: true, note: "600 out of 600 points, first of 311 contestants, and his third consecutive gold medal.", source: "https://stats.ioinformatics.org/results/2014" },
    { date: "2017", title: "Co-founds Lunchclub", major: true, source: "https://tracxn.com/d/companies/lunchclub/__GaTVLWXOfKtGRclqDvdBE0Pwe5UmgF1PJOIt77LqGB8" },
    { date: "2023", title: "Co-founds Cognition", major: true, source: "https://www.davidsenra.com/episode/scott-wu" },
    { date: "2024-03-12", title: "Introduces Devin", major: true, source: "https://cognition.com/blog/introducing-devin" },
  ] },
  ...ORIGINAL_ADDITIONS,
];
