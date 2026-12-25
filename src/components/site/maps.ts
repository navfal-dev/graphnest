/** The example maps on the home page, from what most people relate to down to the most niche. Pictures are public/nodes/<picture>.svg. */
type Shape = "circle" | "hex" | "diamond" | "round";
type Colour = 1 | 2 | 3 | 4;

export interface ExampleMap {
  tab: string;
  title: string;
  page: string;
  alt: string;
  /** name, colour, node ids */
  groups: [string, Colour, string][];
  /** name, picture, x %, y %, shape, size, colour when it is in no group */
  nodes: Record<string, [string, string, number, number, Shape, number?, Colour?]>;
  /** from, to, style, bend */
  links: [string, string, "line" | "arrow" | "dash" | "flow", number?][];
  /** node it points at, text, x %, y % */
  note: [string, string, number, number];
}

export const MAPS: ExampleMap[] = [
  { tab: "Work", title: "Startup ecosystem", page: "Overview", alt: "A startup map: three founders, three companies, two investors and three media outlets.",
    groups: [["Founders", 1, "maya,leo,ana"], ["Companies", 2, "orbit,kite,nimbus"], ["Investors", 3, "northwind,seedling"], ["Media and events", 4, "techweek,ledger,signal"]],
    nodes: { maya: ["Maya Chen", "maya", 9, 27, "circle"], ana: ["Ana Ruiz", "ana", 21, 49, "circle"], leo: ["Leo Park", "leo", 9, 71, "circle"], orbit: ["Orbit Labs", "orbit", 46, 29, "hex", 92], kite: ["Kite Systems", "kite", 38, 72, "hex"], nimbus: ["Nimbus AI", "nimbus", 55, 72, "hex"], northwind: ["Northwind Capital", "northwind", 76, 22, "diamond", 84], seedling: ["Seedling Fund", "seedling", 90, 34, "diamond", 74], techweek: ["TechWeek", "techweek", 71.8, 81, "round", 56], ledger: ["The Ledger", "ledger", 82.2, 81, "round", 56], signal: ["Signal Podcast", "signal", 92.4, 81, "round", 56] },
    links: [["maya", "orbit", "arrow", -.08], ["ana", "orbit", "arrow", .06], ["leo", "kite", "dash", .1], ["maya", "ana", "line"], ["leo", "ana", "line"], ["kite", "orbit", "arrow"], ["orbit", "nimbus", "flow"], ["northwind", "orbit", "flow", -.1], ["seedling", "nimbus", "flow", .06], ["techweek", "nimbus", "line", .1], ["ledger", "nimbus", "dash", .22]], note: ["northwind", "Board seat confirmed?", 72, 58] },
  { tab: "Study", title: "Biology", page: "Photosynthesis", alt: "A photosynthesis map: sunlight, water and carbon dioxide go in, oxygen and glucose come out.",
    groups: [["Goes in", 3, "sun,water,co2"], ["Inside the chloroplast", 2, "light,atp,calvin"], ["Comes out", 4, "oxygen,glucose"]],
    nodes: { sun: ["Sunlight", "sun", 9, 18, "circle"], water: ["Water", "drop", 9, 49, "circle"], co2: ["Carbon dioxide", "co2", 9, 80, "circle"], light: ["Light reactions", "grana", 35, 27, "hex", 90], atp: ["ATP and NADPH", "bolt", 49, 50, "diamond", 76], calvin: ["Calvin cycle", "cycle", 63, 74, "hex", 90], oxygen: ["Oxygen", "o2", 90, 26, "circle", 76], glucose: ["Glucose", "glucose", 90, 74, "circle", 76] },
    links: [["sun", "light", "flow", -.06], ["water", "light", "arrow", .06], ["co2", "calvin", "arrow", .05], ["light", "atp", "arrow", -.1], ["atp", "calvin", "flow", -.1], ["calvin", "light", "dash", -.24], ["light", "oxygen", "arrow", -.06], ["calvin", "glucose", "arrow"]], note: ["calvin", "Doesn’t need light directly", 77, 50] },
  { tab: "Family tree", title: "Our family", page: "Three generations", alt: "A family tree: two grandparents, their two daughters, a son-in-law, two grandchildren and the dog.",
    groups: [["Grandparents", 1, "rosa,hector"], ["Grown-ups", 3, "lucia,ana,sam"], ["The kids", 2, "noa,teo"], ["In charge", 4, "biscuit"]],
    nodes: { rosa: ["Rosa", "rosa", 38, 16, "circle"], hector: ["Hector", "hector", 58, 16, "circle"], lucia: ["Lucía", "lucia", 18, 49, "circle"], ana: ["Ana", "ana", 38, 49, "circle"], sam: ["Sam", "sam", 58, 49, "circle"], noa: ["Noa", "noa", 38, 82, "circle"], teo: ["Teo", "teo", 58, 82, "circle"], biscuit: ["Biscuit", "biscuit", 82, 82, "circle"] },
    links: [["rosa", "hector", "flow"], ["rosa", "lucia", "arrow", .06], ["hector", "lucia", "arrow", .05], ["rosa", "ana", "arrow"], ["hector", "ana", "arrow"], ["ana", "sam", "flow"], ["ana", "noa", "arrow"], ["sam", "noa", "arrow"], ["ana", "teo", "arrow"], ["sam", "teo", "arrow"], ["teo", "biscuit", "dash", .08]], note: ["rosa", "Turns 80 in May", 17, 15] },
  { tab: "Cooking", title: "Kitchen", page: "Friday dinner", alt: "A cooking map: pizza, pasta and avocado toast, and the ingredients they share.",
    groups: [["From the market", 4, "tomato,basil,cheese,mushroom"], ["Dishes", 3, "pizza,pasta,toast"], ["In the fridge", 1, "egg,lemon,chilli"]],
    nodes: { tomato: ["Tomatoes", "tomato", 9, 27, "circle"], basil: ["Basil", "basil", 23, 27, "circle"], cheese: ["Cheese", "cheese", 9, 73, "circle"], mushroom: ["Mushrooms", "mushroom", 23, 73, "circle"], pizza: ["Pizza", "pizza", 49, 18, "hex", 86], pasta: ["Pasta", "pasta", 49, 49, "hex", 86], toast: ["Avocado toast", "toast", 49, 80, "hex", 86], egg: ["Eggs", "egg", 77, 27, "round"], lemon: ["Lemon", "lemon", 91, 50, "round"], chilli: ["Chilli", "chilli", 77, 73, "round"] },
    links: [["tomato", "pizza", "arrow", -.16], ["basil", "pizza", "arrow"], ["cheese", "pizza", "arrow", -.05], ["mushroom", "pizza", "arrow"], ["basil", "pasta", "arrow"], ["tomato", "pasta", "arrow", .05], ["cheese", "toast", "dash", .16], ["egg", "pasta", "flow"], ["egg", "toast", "arrow"], ["lemon", "toast", "arrow", .22], ["chilli", "pasta", "arrow"], ["chilli", "toast", "dash"]], note: ["lemon", "Buy two more", 91, 14] },
  { tab: "Travel", title: "Japan in April", page: "Route", alt: "A travel map: a two-week route through Tokyo, Hakone, Kyoto, Nara, Osaka and Miyajima.",
    groups: [["Week one", 1, "tokyo,hakone"], ["Week two", 2, "kyoto,nara,osaka,miyajima"]],
    nodes: { tokyo: ["Tokyo", "tower", 9, 28, "circle", 80], hakone: ["Hakone", "fuji", 24, 58, "circle", 80], ramen: ["Ramen list", "ramen", 9, 84, "round", 60, 4], kyoto: ["Kyoto", "torii", 45, 30, "circle", 80], nara: ["Nara", "deer", 59, 72, "circle", 80], osaka: ["Osaka", "castle", 74, 30, "circle", 80], miyajima: ["Miyajima", "boat", 90, 72, "circle", 80] },
    links: [["tokyo", "hakone", "flow", .12], ["hakone", "kyoto", "flow", .1], ["kyoto", "nara", "flow", .1], ["nara", "osaka", "flow", .1], ["osaka", "miyajima", "flow", -.1], ["kyoto", "osaka", "dash", -.08], ["ramen", "tokyo", "dash", -.1], ["ramen", "hakone", "dash", .12]], note: ["kyoto", "Book the ryokan by March", 59, 11] },
  // Solid arrows go from parent to child, moving lines are couples, dashes are an affair and an ex.
  { tab: "Movies and TV", title: "Dark", page: "Four families", alt: "A map of the people in the TV show Dark: the Kahnwald, Nielsen, Tiedemann and Doppler families, and how time travel ties them together.",
    groups: [["Kahnwald", 3, "hannah,jonas"], ["Nielsen", 1, "ulrich,martha,mikkel,katharina"], ["Tiedemann", 4, "bartosz,noah"], ["Doppler", 2, "charlotte,elisabeth"]],
    nodes: { hannah: ["Hannah", "hannah", 10, 22, "circle"], jonas: ["Jonas", "jonas", 10, 68, "circle", 76], ulrich: ["Ulrich", "ulrich", 31, 22, "circle"], martha: ["Martha", "martha", 47, 22, "circle", 76], mikkel: ["Mikkel", "mikkel", 31, 68, "circle"], katharina: ["Katharina", "katharina", 47, 68, "circle"], bartosz: ["Bartosz", "bartosz", 68, 22, "circle"], noah: ["Noah", "noah", 68, 68, "circle"], charlotte: ["Charlotte", "charlotte", 90, 22, "circle"], elisabeth: ["Elisabeth", "elisabeth", 90, 68, "circle"] },
    links: [["hannah", "jonas", "arrow"], ["mikkel", "jonas", "arrow"], ["mikkel", "hannah", "flow"], ["ulrich", "hannah", "dash"], ["jonas", "martha", "flow"], ["ulrich", "katharina", "flow"], ["ulrich", "martha", "arrow"], ["ulrich", "mikkel", "arrow"], ["katharina", "martha", "arrow"], ["katharina", "mikkel", "arrow"], ["martha", "bartosz", "dash"], ["bartosz", "noah", "arrow"], ["noah", "charlotte", "arrow"], ["noah", "elisabeth", "flow"], ["charlotte", "elisabeth", "arrow", .16], ["elisabeth", "charlotte", "arrow", .16]], note: ["mikkel", "Travels to 1986, becomes Jonas’s father", 31, 93] },
  { tab: "Game lore", title: "Elden Ring", page: "Royal families", alt: "An Elden Ring lore map: Queen Marika, her consorts Godfrey and Radagon, Rennala, and their children.",
    groups: [["Queen and consorts", 3, "godfrey,marika,radagon"], ["Golden Lineage", 1, "morgott,godwyn"], ["The twins", 4, "miquella,malenia"], ["Carian family", 2, "rennala,radahn,ranni"]],
    nodes: { godfrey: ["Godfrey", "axe", 10, 23, "hex"], marika: ["Queen Marika", "goldtree", 32, 23, "hex", 88], radagon: ["Radagon", "hammer", 54, 23, "hex"], rennala: ["Rennala", "moon", 82, 23, "circle", 76], morgott: ["Morgott", "horns", 10, 76, "circle"], godwyn: ["Godwyn", "crown", 23, 76, "circle"], miquella: ["Miquella", "sapling", 40, 76, "circle"], malenia: ["Malenia", "scarlet", 53, 76, "circle"], radahn: ["Radahn", "comet", 74, 76, "circle"], ranni: ["Ranni", "witchhat", 90, 76, "circle"] },
    links: [["godfrey", "marika", "flow"], ["radagon", "marika", "flow"], ["radagon", "rennala", "dash", -.06], ["godfrey", "morgott", "arrow"], ["godfrey", "godwyn", "arrow"], ["marika", "morgott", "arrow", .06], ["marika", "godwyn", "arrow"], ["marika", "miquella", "arrow"], ["marika", "malenia", "arrow"], ["radagon", "miquella", "arrow"], ["radagon", "malenia", "arrow"], ["radagon", "radahn", "arrow"], ["radagon", "ranni", "arrow", -.05], ["rennala", "radahn", "arrow"], ["rennala", "ranni", "arrow"], ["malenia", "radahn", "dash", .12]], note: ["malenia", "Fought to a draw in Caelid", 64, 93] },
  { tab: "Novel plot", title: "The Last Train", page: "Who did it?", alt: "A murder mystery map: an inspector, the victim, three suspects and three clues.",
    groups: [["Suspects", 1, "cole,marsh,ward"], ["Clues", 3, "letter,key,watch"]],
    nodes: { vale: ["Inspector Vale", "vale", 9, 49, "circle", 80, 2], ashby: ["Lord Ashby", "ashby", 30, 49, "circle", 88, 4], cole: ["Iris Cole", "cole", 56, 18, "circle", 74], marsh: ["Theo Marsh", "marsh", 56, 49, "circle", 74], ward: ["Felix Ward", "ward", 56, 80, "circle", 74], letter: ["Torn letter", "letter", 86, 18, "round"], key: ["Cabin key", "key", 86, 49, "round"], watch: ["Stopped watch", "watch", 86, 80, "round"] },
    links: [["vale", "ashby", "flow"], ["cole", "ashby", "arrow", .06], ["marsh", "ashby", "dash"], ["ward", "ashby", "arrow", -.06], ["letter", "cole", "arrow"], ["letter", "marsh", "dash"], ["key", "ward", "arrow"], ["watch", "marsh", "arrow"], ["watch", "ward", "dash"]], note: ["ashby", "Last seen in the dining car", 25, 16] },
];
