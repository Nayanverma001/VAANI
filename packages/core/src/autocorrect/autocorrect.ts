import type { DictionaryEntry } from "../dictionary/dictionary.js";

/**
 * High-confidence everyday English typo corrections (exact map runs first).
 */
export const DEFAULT_TYPO_MAP: Readonly<Record<string, string>> = {
  // User-reported & super common missing/swapped letters
  bock: "block",
  bocks: "blocks",
  blcok: "block",
  teh: "the",
  hte: "the",
  taht: "that",
  thta: "that",
  adn: "and",
  nad: "and",
  wiht: "with",
  wtih: "with",
  jsut: "just",
  jstu: "just",
  yuor: "your",
  yuo: "you",
  yrou: "your",
  fomr: "from",
  frmo: "from",
  ahve: "have",
  hvae: "have",
  waht: "what",
  whta: "what",
  wher: "where",
  whre: "where",
  wich: "which",
  whcih: "which",
  becuase: "because",
  beacuse: "because",
  becasue: "because",
  bcz: "because",
  recieve: "receive",
  recieved: "received",
  recieving: "receiving",
  acheive: "achieve",
  beleive: "believe",
  belive: "believe",
  seperate: "separate",
  seperated: "separated",
  definately: "definitely",
  definatly: "definitely",
  definetly: "definitely",
  definitly: "definitely",
  occured: "occurred",
  occuring: "occurring",
  occassion: "occasion",
  ocassion: "occasion",
  accomodate: "accommodate",
  acommodate: "accommodate",
  commited: "committed",
  commiting: "committing",
  embarass: "embarrass",
  embarassing: "embarrassing",
  goverment: "government",
  governement: "government",
  immediatly: "immediately",
  immediatley: "immediately",
  independant: "independent",
  neccessary: "necessary",
  necesary: "necessary",
  nessasary: "necessary",
  publically: "publicly",
  sucessful: "successful",
  succesful: "successful",
  successfull: "successful",
  tommorow: "tomorrow",
  tomorow: "tomorrow",
  tommorw: "tomorrow",
  writting: "writing",
  writen: "written",
  begining: "beginning",
  calender: "calendar",
  camoflage: "camouflage",
  collegue: "colleague",
  concious: "conscious",
  enviroment: "environment",
  existance: "existence",
  foriegn: "foreign",
  fourty: "forty",
  freind: "friend",
  freinds: "friends",
  gaurd: "guard",
  greatful: "grateful",
  grammer: "grammar",
  happend: "happened",
  harrass: "harass",
  knowlege: "knowledge",
  liason: "liaison",
  maintainance: "maintenance",
  maintenence: "maintenance",
  mispelled: "misspelled",
  mispell: "misspell",
  noticable: "noticeable",
  paralell: "parallel",
  persistant: "persistent",
  posession: "possession",
  prefered: "preferred",
  priviledge: "privilege",
  proffesional: "professional",
  profesional: "professional",
  pronounciation: "pronunciation",
  questionaire: "questionnaire",
  realy: "really",
  refference: "reference",
  relevent: "relevant",
  religous: "religious",
  rember: "remember",
  remeber: "remember",
  rythm: "rhythm",
  secratary: "secretary",
  sieze: "seize",
  similiar: "similar",
  sincerly: "sincerely",
  speach: "speech",
  strenght: "strength",
  suprise: "surprise",
  surprize: "surprise",
  themselfs: "themselves",
  thier: "their",
  throught: "through",
  truely: "truly",
  untill: "until",
  wierd: "weird",
  wether: "whether",
  adress: "address",
  arguement: "argument",
  basicly: "basically",
  buisness: "business",
  comittee: "committee",
  completly: "completely",
  decison: "decision",
  diffrent: "different",
  disapoint: "disappoint",
  documnet: "document",
  easilly: "easily",
  explaination: "explanation",
  facinating: "fascinating",
  febuary: "February",
  finaly: "finally",
  generaly: "generally",
  happned: "happened",
  imprtant: "important",
  importnat: "important",
  infomation: "information",
  intrest: "interest",
  intresting: "interesting",
  langauge: "language",
  languge: "language",
  manger: "manager",
  mesage: "message",
  messge: "message",
  metting: "meeting",
  minite: "minute",
  mornig: "morning",
  mornng: "morning",
  naturaly: "naturally",
  normaly: "normally",
  oppertunity: "opportunity",
  orginal: "original",
  particuler: "particular",
  perfom: "perform",
  pepole: "people",
  poeple: "people",
  persion: "person",
  persn: "person",
  pleas: "please",
  probabaly: "probably",
  problm: "problem",
  probelm: "problem",
  proccess: "process",
  progam: "program",
  projct: "project",
  quicky: "quickly",
  quik: "quick",
  responce: "response",
  reslove: "resolve",
  reuslt: "result",
  scedule: "schedule",
  schedual: "schedule",
  sentance: "sentence",
  sentnce: "sentence",
  sereis: "series",
  serivce: "service",
  somthing: "something",
  sometihng: "something",
  somwher: "somewhere",
  somewher: "somewhere",
  somwhere: "somewhere",
  speling: "spelling",
  statment: "statement",
  studnet: "student",
  sytem: "system",
  temprary: "temporary",
  thnk: "think",
  thnks: "thanks",
  toady: "today",
  togther: "together",
  translte: "translate",
  undestand: "understand",
  understad: "understand",
  unfortunatly: "unfortunately",
  usal: "usual",
  usally: "usually",
  verson: "version",
  welcom: "welcome",
  withotu: "without",
  wroking: "working",
  yesterdy: "yesterday",
  abbout: "about",
  abotu: "about",
  afer: "after",
  aginst: "against",
  alwasy: "always",
  alwyas: "always",
  anoter: "another",
  anythng: "anything",
  aroudn: "around",
  becaue: "because",
  befroe: "before",
  betwen: "between",
  beutiful: "beautiful",
  beautifull: "beautiful",
  chaneg: "change",
  chck: "check",
  clcik: "click",
  comign: "coming",
  coudl: "could",
  daly: "daily",
  doign: "doing",
  durign: "during",
  evry: "every",
  evryone: "everyone",
  firts: "first",
  folow: "follow",
  fro: "for",
  funtion: "function",
  geting: "getting",
  goign: "going",
  greaat: "great",
  hwat: "what",
  knwo: "know",
  leter: "later",
  liek: "like",
  littel: "little",
  loook: "look",
  maek: "make",
  mkae: "make",
  mroe: "more",
  mysefl: "myself",
  nmae: "name",
  nohting: "nothing",
  nwo: "now",
  onyl: "only",
  ohter: "other",
  ovre: "over",
  paly: "play",
  partt: "part",
  plase: "please",
  qustion: "question",
  rgiht: "right",
  rigth: "right",
  smae: "same",
  seing: "seeing",
  shoudl: "should",
  siad: "said",
  sotry: "story",
  stduy: "study",
  tahnk: "thank",
  tehm: "them",
  tihs: "this",
  tme: "time",
  trun: "turn",
  tyep: "type",
  usign: "using",
  verison: "version",
  vrey: "very",
  wahtever: "whatever",
  whne: "when",
  wnat: "want",
  wolud: "would",
  woudl: "would",
  wrok: "work",
  wrond: "wrong",
  wrold: "world",
  srceen: "screen",
  scren: "screen",
  desgin: "design",
  feautre: "feature",
  feture: "feature",
  minmal: "minimal",
  minimla: "minimal",
  asthetic: "aesthetic",
  aesthtic: "aesthetic",
  wallpapper: "wallpaper",
  walpaper: "wallpaper",
  backgorund: "background",
  backround: "background",
  setings: "settings",
  settigns: "settings",
  contianer: "container",
  conatiner: "container",
  seperately: "separately",
  corretly: "correctly",
  corectly: "correctly",
  corect: "correct",
  accurat: "accurate",
  acurate: "accurate",
  errror: "error",
  erorr: "error",
  spcae: "space",
  sapce: "space",
  wordss: "words",
  letetr: "letter",
  numebr: "number",
  exmaple: "example",
  exampel: "example",
  updtae: "update",
  uplaod: "upload",
  downlaod: "download",
  instal: "install",
  repalce: "replace",
  remvoe: "remove",
  delte: "delete",
  cretae: "create",
  seacrh: "search",
  serach: "search",
  opne: "open",
  clsoe: "close",
  strart: "start",
  stpo: "stop",
  plau: "play",
  paue: "pause",
  miek: "make",
  gvie: "give",
  tkae: "take",
  thsoe: "those",
  thees: "these",
  tehre: "there",
  htere: "there",
  hre: "here",
  mian: "main",
  agani: "again",
  aagin: "again",
  befre: "before",
  afetr: "after",
  stil: "still",
  whiel: "while",
  whil: "while",
  eveyr: "every",
  curent: "current",
  curently: "currently",
  alreay: "already",
  alredy: "already",
  alrady: "already",
  suddently: "suddenly",
  quikly: "quickly",
  slwoly: "slowly",
  easly: "easily",
  usful: "useful",
  powerfull: "powerful",
  helpfull: "helpful",
  carefull: "careful",
  wonderfull: "wonderful",
  colourful: "colorful",
};

/**
 * Common accidentally-joined words missing a space between them.
 */
export const JOINED_WORD_MAP: Readonly<Record<string, string>> = {
  alot: "a lot",
  alotof: "a lot of",
  aswell: "as well",
  atleast: "at least",
  atmost: "at most",
  eachother: "each other",
  infront: "in front",
  infrontof: "in front of",
  incase: "in case",
  infact: "in fact",
  inspite: "in spite",
  instead: "instead",
  noone: "no one",
  nomore: "no more",
  ofcourse: "of course",
  rightnow: "right now",
  justnow: "just now",
  thankyou: "thank you",
  goodmorning: "good morning",
  goodnight: "good night",
  goodafternoon: "good afternoon",
  goodevening: "good evening",
  goodluck: "good luck",
  mybad: "my bad",
  letme: "let me",
  giveme: "give me",
  tellme: "tell me",
  showme: "show me",
  helpme: "help me",
  callme: "call me",
  sendme: "send me",
  gotit: "got it",
  doit: "do it",
  seeit: "see it",
  fixit: "fix it",
  makeit: "make it",
  takeit: "take it",
  useit: "use it",
  isit: "is it",
  wasit: "was it",
  itis: "it is",
  thisis: "this is",
  thatis: "that is",
  whatis: "what is",
  whois: "who is",
  whereis: "where is",
  howis: "how is",
  howare: "how are",
  youare: "you are",
  weare: "we are",
  theyare: "they are",
  iam: "I am",
  donot: "do not",
  didnot: "did not",
  doesnot: "does not",
  isnot: "is not",
  arenot: "are not",
  wasnot: "was not",
  werenot: "were not",
  willbe: "will be",
  canbe: "can be",
  tobe: "to be",
  tothe: "to the",
  inthe: "in the",
  ofthe: "of the",
  onthe: "on the",
  atthe: "at the",
  forthe: "for the",
  withthe: "with the",
  andthe: "and the",
  bythe: "by the",
  fromthe: "from the",
  thatthe: "that the",
  havea: "have a",
  makea: "make a",
  takea: "take a",
  gotto: "got to",
  goingto: "going to",
  wantto: "want to",
  haveto: "have to",
  needto: "need to",
  tryto: "try to",
  liketo: "like to",
  upto: "up to",
  outof: "out of",
  kindof: "kind of",
  sortof: "sort of",
  partof: "part of",
  someof: "some of",
  allof: "all of",
  mostof: "most of",
  noneof: "none of",
  becauseof: "because of",
  howabout: "how about",
  whatabout: "what about",
  ifyou: "if you",
  foryou: "for you",
  withyou: "with you",
  toyou: "to you",
  fromyou: "from you",
  aboutyou: "about you",
  aboutit: "about it",
  withit: "with it",
  onit: "on it",
  atit: "at it",
  canwe: "can we",
  shouldwe: "should we",
  couldwe: "could we",
  pleasecheck: "please check",
  pleasetell: "please tell",
  pleasesend: "please send",
  pleasemake: "please make",
  pleasefix: "please fix",
  pleaseadd: "please add",
  pleaseupdate: "please update",
  onemore: "one more",
  nexttime: "next time",
  lasttime: "last time",
  firsttime: "first time",
  rightaway: "right away",
  sofar: "so far",
  aslong: "as long",
  eventhough: "even though",
  aswellas: "as well as",
  inaddition: "in addition",
  fornow: "for now",
  bynow: "by now",
  untilnow: "until now",
  overhere: "over here",
  overthere: "over there",
};

/**
 * Contraction fixes applied only when `fixContractions` is enabled.
 */
export const CONTRACTION_MAP: Readonly<Record<string, string>> = {
  dont: "don't",
  cant: "can't",
  wont: "won't",
  didnt: "didn't",
  doesnt: "doesn't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  shouldnt: "shouldn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
  hadnt: "hadn't",
  hasnt: "hasn't",
  havent: "haven't",
  im: "I'm",
  ive: "I've",
  ill: "I'll",
  youre: "you're",
  youve: "you've",
  theyre: "they're",
  theyve: "they've",
  thats: "that's",
  whats: "what's",
  heres: "here's",
  wheres: "where's",
  whos: "who's",
  hes: "he's",
  shes: "she's",
  theres: "there's",
};

/**
 * Compact core English lexicon used for:
 * 1) fuzzy Damerau-Levenshtein (edit distance 1) typo correction without mangling valid words,
 * 2) preserving valid English compound words like "somewhere", "everything", "background",
 * 3) safely splitting accidentally joined pairs like "nicework" -> "nice work".
 */
const CORE_WORDS_RAW = `
a able about above accept access account achieve across act action active actual actually add address adjust admin
admit adopt adult advance advice aesthetic aesthetics afford after again against age agency agenda agent ago agree
ahead aim air alert align alive all allow almost alone along already also alter always am amazing among amount an
analogy analyze and angle angry animal announce another answer any anybody anyone anything anytime anyway anywhere
apart app appeal appear apple apply appreciate approach appropriate approve apps April area argue argument arm army
around arrange arrive art article artist as ask aspect assert assess asset assist assume assure at attach attack
attempt attend attention attitude attract audio audit August author auto autocorrect automatic automatically
available average avoid awake aware away awesome baby back backdrop background backup bad badge bag balance ball
band bank bar base basic basically basis bath battle be beach beam bear beat beautiful beauty became because become
bed before begin beginning behavior behind being believe bell belong below belt bench bend benefit beside besides
best bet better between beyond big bike bill billion bind bird bit black blade blame blank blend bless blind block
blocks blog blood blow blue board boat body bold bond bone book boost boot border bore boring born borrow boss both
bother bottle bottom bounce bound box boy brain branch brand brave bread break breakfast breath breathe brick bridge
brief bright bring broad broke broken brother brown brush bubble bucket budget bug build building built bullet bunch
burn burst bus busy but button buy by byte bytes cable cache cafe cage cake calculate calendar call calm came camera
camp campaign can cancel cancer candidate cap capable capacity capital capture car card care career careful carefully
carrier carry case cash cast cat catch category cause cease cell center central century certain certainly chain chair
challenge chance change channel chapter character charge chart chase chat cheap check cheese chef chest chicken chief
child children chip choice choose chose chosen circle cite citizen city claim clarity class classic clean clear
clearly click client cliff climb clip clock close closed closely closer closest cloud club clue coach coal coast coat
code coffee coin cold collapse collar collect collection college color colorful column combine come comfort coming
command comment commercial commit commitment common communicate community compact company compare comparison compete
complete completely complex component compute computer concept concern concert conclude conclusion condition conduct
confirm conflict confuse confusing connect connection consent consider consist console constant contact contain
container content contest context continue continuous contract contrast control convert cool copy core corner correct
correctly cost could council count counter country couple courage course court cover crash crazy create creative
credit crew crime crisp critic critical crop cross crowd crown crucial crush cry cup curious current currently
cursor curve custom customer customize cut cute cycle dad daily damage dance danger dangerous dare dark data database
date daughter day dead deal dealer dear death debate debt decade December decide decision deck declare decline deep
deeply default defeat defend defense define definitely definition degree delay delete delicate deliver delivery demand
demo demonstrate deny department depend dependent deploy depth derive describe description desert design designer
desire desk desktop despite destroy detail detailed detect determine develop developer device dialogue dictionary did
die diet differ difference different differently difficult digital dinner direct direction directly director dirt dirty
disagree disappear disappoint disc discipline disclose discount discover discovery discuss discussion disease disk
dislike dismiss display distance distinct distribute district divide division do dock document does dog dollar domain
done door dot double doubt down download draft drag drama dramatic draw drawer dream dress drift drill drink drive
driver drop dropdown drum dry due dull dump during dust duty each eager ear early earn earth ease easily east easy eat
echo edge edit editor educate education effect effective effectively effort egg eight either elaborate electric
electronic element elevate elite else email embrace emerge emotion emphasis emphasize employ employee empty enable
encounter encourage end enemy energy enforce engage engine engineer enhance enjoy enormous enough ensure enter
enterprise entire entirely entity entry envelope environment episode equal equally equip equipment equivalent era
error errors escape especially essay essential establish estate estimate ethic evaluate even evening event eventually
ever every everybody everyday everyone everything everywhere evidence evil exact exactly exam examine example
exceed excellent except exception exchange excite excited exciting exclude excuse execute exercise exhibit exist
existence existing exit expand expect expectation experience experiment expert explain explanation explicit explore
export expose express expression extend extension extent extra extreme extremely eye face fact factor factory fail
failure fair fairly faith fall false familiar family famous fan fancy far farm fast fat fault favor favorite fear
feature features February feed feedback feel feeling feet fell fellow felt female fence festival fetch fever few
fiber fiction field fierce fifth fight figure file fill film filter final finally finance financial find finding fine
finger finish fire firm first fish fit five fix fixed flag flame flash flat flavor fleet flesh flexible flight float
floor flow flower fluid fly focus fold folk follow following font fonts food foot football for force forecast foreign
forever forget forgive fork form formal format former formula forth fortune forward found foundation founder four
fourth frame framework free freedom freeze frequent frequently fresh friend friendly friendship from front frosted
frozen fruit fuel full fully fun function fund fundamental funny furniture further future gain galaxy gallery game
gap garage garden gas gate gather gave gear gender general generally generate generation gentle gently get ghost gift
girl give given glad glance glass global globe glow go goal goes going gold golden gone good goodbye goods got govern
government grab grace grade gradually grain grammar grand grant grass grateful grave gray great greater greatest
greatly green greet grey grid grip groove ground group grow growth guarantee guard guess guest guide guideline guilt
guitar gun guy habit hair half hall hand handle hang happen happened happy hard hardly harm harvest hat hate have
having he head header headline health healthy hear heard heart heat heaven heavy height held hello help helpful
hence her here hero herself hesitate hey hi hidden hide high highlight highly hill him himself hint hip hire his
history hit hold hole holiday hollow home honest honor hook hope horizon horse hospital host hot hotel hotkey hour
house how however huge human humor hundred hung hungry hunt hurry hurt husband ice icon icons idea ideal identify
identity ignore ill image imagine immediate immediately impact implement implication imply import importance
important impose impossible impress impression improve improvement in incentive inch incident include including
income incorporate increase increasingly indeed independent index indicate individual industry inevitable infant
infect inform information ingredient initial initially initiate inject inner innocent input insert inside insight
insist inspect install instance instead instinct instruct instruction instrument intact integrate integrity intend
intense intention interact interaction interactive interest interested interesting internal international internet
interpret interpretation interpreter interrupt interval interview into introduce introduction invent invest investigate
investment invite involve iron island isolate issue issues it item items its itself jacket jam January jar jaw
jazz jealous jet job join joint joke journal journey joy judge judgment juice July jump June junior just justice
justify keep key keyboard keys kick kid kill kind king kiss kitchen knee knew knife knock know knowledge known lab
label labor lack ladder lady laid lake lamp land landing landscape language laptop large largely last late lately
later latest laugh launch laundry law lawn lawyer lay layer layout lazy lead leader leadership leading leaf league
lean learn learning least leather leave led left leg legacy legal legend lend length lens less lesson let letter
letters level liberal liberty library license lid lie life lift light lighten lighter likely limit limited line link
lion lip liquid list listen listening literally literature little live load loan local locate location lock log logic
logical long longer look loop loose lose loss lost lot loud love lovely lover low lower luck lucky lunch lung
luxury machine mad magazine magic magnet mail main mainly maintain major majority make maker male mall man manage
management manager manner manual many map march margin mark market marketing marriage marry mask mass massive
master match material math matter maximum maybe me meal mean meaning meaningful meanwhile measure meat mechanism
media medical medicine meet meeting melt member memory mental mention menu merchant mercy mere merely merge merit
mess message messy metal meter method mic microphone mid middle might mild mile military milk mill million mind
mine minimal minimalist minimum minor minute mirror miss missing mission mistake mistakes mix mobile mode model
models modern modest modify module moment money monitor month mood moon moral more morning most mostly mother
motion motivate motive motor mount mountain mouse mouth move movement movie much multiple multiply murder muscle
music musical must my myself mystery myth nail naked name narrative narrow nation national native natural naturally
nature near nearby nearly neat necessarily necessary neck need negative neglect negotiate neighbor neighborhood
neither nerve nervous net network neutral never nevertheless new newly news next nice night nine no nobody nod
noise none noon nor normal normally north nose not note notebook notes nothing notice notify notion November now
nowhere nuclear number numerous nurse nut oak obey object objective obligation observe obtain obvious obviously
occasion occasional occur ocean October odd odds of off offer office officer official often oh oil ok okay old
olive once one ongoing onion online only onto open operate operation operator opinion opponent opportunity oppose
opposite option options orange orbit order ordinary organ organic organize origin original originally other
others otherwise ought our ourselves out outcome outer outline output outside oven over overall overcome overflow
overlap overlay overlook overnight override owe own owner oxygen pace pack package packet page paid pain paint
painter painting pair pale palm pan panel panic paper paragraph parallel parent park part partial partially
participate particular particularly partly partner partnership party pass passage passenger passion passive past
patch path patience patient pattern pause pay payment peace peak pen penalty pencil people pepper per perceive
percent percentage perfect perfectly perform performance perhaps period permanent permission permit persist person
personal personality perspective persuade pet phase philosophy phone photo photograph phrase physical piano pick
picture pie piece pile pill pilot pin pink pipe pitch pizza place plain plan plane planet planning plant plastic
plate platform play player pleasant please pleasure plenty plot plug plus pocket poem poet poetry point polar policy
polish polished polite political politics pool poor pop popular population porch port portion portrait pose position
positive possess possibility possible possibly post poster pot potato potential potentially pound pour powder power
powerful practical practice praise pray prayer precise precisely predict prefer preference preferred pregnant
premise premium prepare presence present presentation preserve president press pressure presumably pretend pretty
prevent previous previously price pride primarily primary prime prince princess principal principle print prior
priority prison privacy private prize pro probable probably problem problems procedure proceed process produce
producer product production profession professional professor profile profit program progress project prominent
promise promote prompt pronounce pronunciation proof proper properly property proportion proposal propose prospect
protect protection protein protest proud prove provide provider province provision public publication publicly
publish pull pulse pump punch punish punishment pupil purchase pure purely purple purpose pursue push put puzzle
qualify quality quarter queen question questions quick quickly quiet quietly quit quite quote race racial rack
radar radio rage rail rain raise range rank rapid rapidly rare rarely rate rather ratio raw reach react reaction
read reader reading ready real realistic reality realize really reason reasonable rebuild recall receive recent
recently reception recipe recognize recommend recommendation record recording recover recruit red reduce reduction
refer reference reflect reform refuse regard regarding region regional register regret regular regularly regulate
regulation reinforce reject relate relation relationship relative relatively relax release relevant reliable
relief rely remain remark remarkable remember remind remote remove render renew rent repair repeat replace
replacement reply report reporter represent representation representative reproduce republic request require
requirement rescue research resemble reservation reserve resident resist resistance resolve resort resource respect
respond response responsibility responsible rest restore restrict restriction result resume retain retire return
reveal revenue reverse review revise revolution reward rhythm rice rich rid ride ridge right rigid ring rise risk
rival river road robot rock rocket role roll roof room root rope rose rough roughly round route routine row royal
rub rubber rude ruin rule ruler run runner running rush sad safe safely safety said sail sake salad salary sale
sales salt same sample sand sandwich satisfy save saved saving say scale scan scare scared scary scatter scene
schedule scheme scholar school science scientific scientist scope score scrap scratch scream screen screenshot
script scroll sea seal search season seat second secondary secret secretary section sector secure security see seed
seek seem seen segment seize seldom select selection self sell senate senator send senior sense sensitive sentence
sentences separate separately September sequence series serious seriously serve server service session set setting
settings settle seven several severe shade shadow shake shall shallow shame shape share sharp sheet shelf shell
shelter shift shine ship shirt shock shoe shoot shop shopping shore short shortly shot should shoulder shout
show shower shrink shut shy sick side sidebar sigh sight sign signal signature significance significant silence
silent silk silly silver similar similarly simple simplify simply since sing single sink sir sister sit site
situation six size skill skills skin skip sky slam slap slave sleep sleeve slice slide slight slightly slip slow
slowly small smart smell smile smoke smooth snap snapshot snow so soap social society sock soft softly software
soil solar solid solution solve some somebody somehow someone something sometime sometimes somewhat somewhere son
song soon sorry sort soul sound soup source south southern space spam span spare spark speak speaker special
specialist species specific specifically specify speech speed spell spelling spend sphere spider spin spirit split
spoken sponsor spot spray spread spring square squeeze stable stack staff stage stair stake stamp stand standard
star stare start startup state statement station status stay steady steak steal steam steel steep step stick stiff
still stir stock stomach stone stop storage store storm story straight strain strange strap strategic strategy
stream street strength stress stretch strict strictly strike string strip stroke strong strongly structure struggle
student studio study stuff style styles subject submit subsequent substance subtle succeed success successful
successfully such sudden suddenly suffer sufficient sugar suggest suggestion suit suitable sum summarize summary
summer summit sun super superior supply support suppose sure surely surface surge surgery surprise surprised
surprising surround survey survive suspect sustain swallow swap swear sweat sweep sweet swell swift swim swing
switch symbol symptom sync system table tablet tackle tag tail take talent talk tall tank tap tape target task
taste tax tea teach teacher team tear tech technical technique technology teen teenager telephone tell temperature
template temporary ten tend tendency tennis tension tent term terms terrible territory terror test testimony text
than thank thanks that the theater their them theme themes themselves then theory therapy there therefore these
they thick thin thing things think third thirsty thirteen thirty this thorough thoroughly those though thought
thousand thread threat three throat through throughout throw thumb thunder thus ticket tide tie tight tile till
timber time tiny tip tire tired tissue title to today toe together toilet tone tongue tonight too tool tools tooth
top topic toss total totally touch tough tour tourist toward towards towel tower town toy trace track trade
tradition traditional traffic tragic trail train training transcript transcription transfer transform transition
translate translation transparent trap trash travel tray treat treatment treaty tree tremendous trend trial tribe
trick trigger trip triumph troop trouble truck true truly trust truth try tube tune tunnel turn twelve twenty
twice twin twist two type types typing ugly ultimate ultimately umbrella unable uncertain uncle under undergo
understand understanding undertake undo unexpected unfair unfold unfortunately unhappy uniform union unique unit
unite universal universe university unless unlike unlikely unlock until unusual up update upgrade upload upon upper
upset urban urge urgent us usage use used useful user users usual usually utility vacation vacuum valid validate
valley valuable value van vanish variable variation variety various vary vast vegetable vehicle vendor venture
verb verify version versus vertical very vessel via victim victory video view viewer village violate violation
violent virtual virtue virus visible vision visit visitor visual visuals vital vivid vocal voice voices volume
volunteer vote wage wait wake walk wall wallpaper want war warm warmth warn warning wash waste watch water wave
waves way we weak weakness wealth wealthy weapon wear weather web website wedding week weekend weekly weigh weight
weird welcome welfare well west western wet whale what whatever wheel when whenever where whereas wherever
whether which while whisper white who whole whom whose why wide widely width wife wild will willing win wind
window windows wine wing winner winter wire wireframe wipe wise wish with withdraw within without witness woman
women wonder wonderful wood wooden word words work worker working workout works workspace world worried worry
worse worst worth would wrap wreck wrist write writer writing written wrong yard yeah year yellow yes yesterday
yet yield you young your yours yourself youth zero zone
`.trim().split(/\s+/);

export const CORE_ENGLISH_WORDS: ReadonlySet<string> = new Set(CORE_WORDS_RAW);

/**
 * Common Hinglish / Roman Indic tokens that must NEVER be "autocorrected" into English words.
 */
export const HINGLISH_SAFE_WORDS: ReadonlySet<string> = new Set([
  "bhai", "kya", "kar", "kr", "karo", "karenge", "karta", "karti", "karna",
  "nahi", "nhi", "nai", "haan", "ha", "hn", "accha", "acha", "achha",
  "bahut", "bhot", "bohot", "mera", "meri", "mere", "tera", "teri", "tere",
  "tum", "tumhara", "aap", "aapka", "hum", "ham", "hamara", "hai", "hain",
  "tha", "thi", "the", "ho", "hoga", "hogi", "raha", "rahi", "rahe",
  "theek", "thik", "yaar", "yrr", "kal", "aaj", "abhi", "abi", "yeh", "ye",
  "woh", "wo", "kaise", "kese", "kyu", "kyun", "kyo", "kyunki", "bhi",
  "sirf", "bss", "bas", "lekin", "magar", "phir", "fir", "matlab",
  "samjhao", "samajh", "bata", "batao", "dekh", "dekho", "sun", "suno",
  "chalo", "chal", "ruk", "ruko", "bhaii", "bro", "pls", "plz", "thx",
  "ok", "okay", "idk", "btw", "tbh", "fyi", "brb", "omw", "vaani",
  "wesa", "jese", "esse", "isse", "uske", "unka", "iski", "uska",
  "dosto", "namaste", "shukriya", "dhanyawad", "sab", "kuch", "koi",
  "zyada", "jyada", "jayda", "thoda", "kam", "baad", "pehle", "phele",
  "wala", "wali", "wale", "mast", "badiya", "sahi", "galat", "kaam",
  "baat", "paisa", "rupee", "rupees", "log", "ghar", "neend", "subah",
  "raat", "shaam", "bacche", "bachche", "bulso", "fck", "lmao", "lol",
]);

/**
 * Default process/app names where global autocorrect stays strictly paused.
 */
export const DEFAULT_AUTOCORRECT_BLOCKED_APPS: readonly string[] = [
  "code", "cursor", "windsurf", "devenv", "webstorm", "idea64", "pycharm",
  "powershell", "pwsh", "cmd", "windowsterminal", "wt", "bash", "git-bash",
  "wsl", "putty", "alacritty", "wezterm", "kitty", "1password", "bitwarden",
  "keepass", "lastpass", "regedit", "taskmgr", "mstsc",
] as const;

export interface AutocorrectOptions {
  fixContractions?: boolean;
  dictionary?: readonly DictionaryEntry[];
  previousWord?: string;
}

export interface AutocorrectResult {
  original: string;
  replacement: string;
  reason: "typo" | "contraction" | "pronoun" | "dictionary" | "split" | "fuzzy";
}

function matchCasing(source: string, target: string): string {
  if (/[A-Z]/.test(target)) {
    if (source.length > 1 && source === source.toUpperCase()) {
      return target.toUpperCase();
    }
    return target;
  }
  if (source.length > 1 && source === source.toUpperCase()) {
    return target.toUpperCase();
  }
  const first = source[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target.charAt(0).toUpperCase() + target.slice(1);
  }
  return target;
}

function isProtectedToken(word: string): boolean {
  if (!word || word.length > 32) return true;
  if (/\d/.test(word)) return true;
  if (/[/@\\:_]/.test(word)) return true;
  // Preserve ALL-CAPS acronyms (e.g., API, JSON, URL, USA) unless explicitly in typo/joined map
  const lower = word.toLowerCase();
  if (
    word.length >= 2 &&
    word === word.toUpperCase() &&
    /^[A-Z]+$/.test(word) &&
    !(lower in DEFAULT_TYPO_MAP) &&
    !(lower in JOINED_WORD_MAP)
  ) {
    return true;
  }
  // Preserve camelCase / PascalCase identifiers
  if (word.length >= 3 && /[a-z][A-Z]/.test(word)) {
    return true;
  }
  return false;
}

export function isAppBlockedForAutocorrect(
  appName: string | undefined,
  extraBlocked: readonly string[] = []
): boolean {
  if (!appName) return false;
  const clean = appName.trim().toLowerCase().replace(/\.exe$/i, "");
  if (!clean) return false;
  const all = [...DEFAULT_AUTOCORRECT_BLOCKED_APPS, ...extraBlocked];
  return all.some((pattern) => {
    const p = pattern.trim().toLowerCase().replace(/\.exe$/i, "");
    return Boolean(p) && (clean === p || clean.includes(p));
  });
}

/**
 * Computes Damerau-Levenshtein distance <= 1 cleanly in O(n) (handles insertion,
 * deletion, single substitution, and adjacent transposition).
 */
function isEditDistanceOne(a: string, b: string): boolean {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (a === b) return false;

  if (la === lb) {
    let diffs = 0;
    let firstIdx = -1;
    let secondIdx = -1;
    for (let i = 0; i < la; i++) {
      if (a[i] !== b[i]) {
        diffs += 1;
        if (firstIdx === -1) firstIdx = i;
        else if (secondIdx === -1) secondIdx = i;
        else return false;
      }
    }
    if (diffs === 1) return true;
    // Adjacent transposition (e.g. "blcok" <-> "block")
    if (
      diffs === 2 &&
      secondIdx === firstIdx + 1 &&
      a[firstIdx] === b[secondIdx] &&
      a[secondIdx] === b[firstIdx]
    ) {
      return true;
    }
    return false;
  }

  // Insertion / deletion of exactly one char
  const shorter = la < lb ? a : b;
  const longer = la < lb ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else if (!skipped) {
      skipped = true;
      j += 1;
    } else {
      return false;
    }
  }
  return true;
}

/**
 * Attempts to split an accidentally joined two-word string (e.g., "goodwork" -> "good work").
 * Only activates when neither token is a fragment (len >= 3) and both are strong core English words.
 */
function trySplitJoinedWord(lower: string): string | undefined {
  if (lower.length < 6 || lower.length > 24) return undefined;
  for (let i = 3; i <= lower.length - 3; i++) {
    const left = lower.slice(0, i);
    const right = lower.slice(i);
    if (CORE_ENGLISH_WORDS.has(left) && CORE_ENGLISH_WORDS.has(right)) {
      return `${left} ${right}`;
    }
  }
  return undefined;
}

// Pre-bucket core words by length for ultra-fast (<0.2 ms) fuzzy edit-distance-1 lookup
const WORDS_BY_LENGTH = new Map<number, string[]>();
for (const word of CORE_ENGLISH_WORDS) {
  if (word.length < 4) continue;
  let bucket = WORDS_BY_LENGTH.get(word.length);
  if (!bucket) {
    bucket = [];
    WORDS_BY_LENGTH.set(word.length, bucket);
  }
  bucket.push(word);
}

/**
 * Finds a single unambiguous edit-distance-1 English correction if one exists.
 * Returns `undefined` when ambiguous (2+ distinct matches) so valid names/slang stay untouched.
 */
function findUniqueFuzzyCorrection(lower: string): string | undefined {
  if (lower.length < 5 || !/^[a-z]+$/.test(lower)) return undefined;

  let best: string | undefined;
  let matches = 0;
  for (const len of [lower.length, lower.length - 1, lower.length + 1]) {
    const bucket = WORDS_BY_LENGTH.get(len);
    if (!bucket) continue;
    for (const candidate of bucket) {
      // Skip inflections / quick prefix mismatches unless adjacent transposition
      if (isEditDistanceOne(lower, candidate)) {
        // Favor exact same first letter when multiple candidates appear
        if (matches === 0) {
          best = candidate;
          matches = 1;
        } else if (best && best[0] !== lower[0] && candidate[0] === lower[0]) {
          best = candidate;
          matches = 1;
        } else if (best && best[0] === lower[0] && candidate[0] !== lower[0]) {
          continue;
        } else {
          return undefined;
        }
      }
    }
  }
  return matches === 1 ? best : undefined;
}

/**
 * Pure, 100% offline word-boundary autocorrect engine:
 * 1) Personal Dictionary spokenVariants
 * 2) Hinglish / safe-list bypass
 * 3) Standalone pronoun ("i" -> "I")
 * 4) Explicit high-confidence typos (incl. "bock" -> "block")
 * 5) Common joined missing-space pairs (incl. "thankyou" -> "thank you", "thisis" -> "this is")
 * 6) Contractions ("dont" -> "don't")
 * 7) Valid English word bypass (never alters real words including "somewhere", "background", etc.)
 * 8) Algorithmic missing-space compound split (len >= 6, two core words >= 3)
 * 9) Unambiguous Damerau-Levenshtein fuzzy typo fix (edit distance 1, len >= 5)
 */
export function resolveAutocorrectWord(
  word: string,
  options: AutocorrectOptions = {}
): AutocorrectResult | undefined {
  const trimmed = word.trim();
  if (!trimmed || isProtectedToken(trimmed)) {
    return undefined;
  }

  const lower = trimmed.toLowerCase();

  // Personal Dictionary spokenVariants take highest priority
  if (options.dictionary && options.dictionary.length > 0) {
    for (const entry of options.dictionary) {
      if (entry.term.toLowerCase() === lower) {
        return undefined;
      }
      for (const variant of entry.spokenVariants) {
        if (variant.trim().toLowerCase() === lower) {
          return {
            original: trimmed,
            replacement: entry.term,
            reason: "dictionary",
          };
        }
      }
    }
  }

  // Never alter protected Hinglish / casual tokens
  if (HINGLISH_SAFE_WORDS.has(lower)) {
    return undefined;
  }

  // Standalone lowercase pronoun "i" -> "I"
  if (trimmed === "i") {
    return {
      original: trimmed,
      replacement: "I",
      reason: "pronoun",
    };
  }

  // Explicit high-confidence typo map (runs even if short word like "teh" / "bock")
  const typoFix = DEFAULT_TYPO_MAP[lower];
  if (typoFix && typoFix.toLowerCase() !== lower) {
    return {
      original: trimmed,
      replacement: matchCasing(trimmed, typoFix),
      reason: "typo",
    };
  }

  // Explicit missing-space joined-word fixes
  const joinedFix = JOINED_WORD_MAP[lower];
  if (joinedFix && joinedFix.toLowerCase() !== lower) {
    return {
      original: trimmed,
      replacement: matchCasing(trimmed, joinedFix),
      reason: "split",
    };
  }

  if (options.fixContractions !== false) {
    const contractionFix = CONTRACTION_MAP[lower];
    if (contractionFix && contractionFix.toLowerCase() !== lower) {
      return {
        original: trimmed,
        replacement: matchCasing(trimmed, contractionFix),
        reason: "contraction",
      };
    }
  }

  // Valid English word (including compounds like "somewhere") -> leave untouched!
  if (CORE_ENGLISH_WORDS.has(lower)) {
    return undefined;
  }

  // Algorithmic two-word space splitter for accidentally merged words
  const splitCandidate = trySplitJoinedWord(lower);
  if (splitCandidate) {
    return {
      original: trimmed,
      replacement: matchCasing(trimmed, splitCandidate),
      reason: "split",
    };
  }

  // Safe fuzzy single-edit typo correction (e.g., "blcok" -> "block", "beautifal" -> "beautiful")
  const fuzzy = findUniqueFuzzyCorrection(lower);
  if (fuzzy && fuzzy !== lower) {
    return {
      original: trimmed,
      replacement: matchCasing(trimmed, fuzzy),
      reason: "fuzzy",
    };
  }

  return undefined;
}
