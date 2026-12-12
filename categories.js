/* Standard-Kategorien & Stichwörter für die automatische Einsortierung.
   Reihenfolge = ungefähre Reihenfolge eines Supermarkt-Rundgangs.
   Die App kopiert diese Liste beim ersten Start in den lokalen Speicher;
   danach lassen sich Kategorien in der App ändern („⚙️ Kategorien bearbeiten“).
   Stichwörter werden ohne Umlaute/Akzente verglichen (ä→a, ß→ss).
   `fallback: true` = Auffangkategorie für alles Unbekannte (nicht löschbar). */
window.CATEGORIES = [
  { name: 'Obst & Gemüse', icon: '🥦', kw:
    'obst,gemüse,apfel,birne,banane,orange,zitrone,limette,mandarine,clementine,traube,erdbeere,himbeere,heidelbeere,blaubeere,brombeere,beere,kirsche,pflaume,pfirsich,nektarine,melone,ananas,mango,kiwi,avocado,granatapfel,feige,tomate,cherrytomate,gurke,salatgurke,paprika,zucchini,aubergine,karotte,möhre,mohrrübe,kartoffel,süßkartoffel,zwiebel,frühlingszwiebel,knoblauch,lauch,porree,salat,eisbergsalat,feldsalat,rucola,spinat,brokkoli,blumenkohl,kohl,rotkohl,weißkohl,wirsing,grünkohl,rosenkohl,kohlrabi,kürbis,pilz,champignon,steinpilz,radieschen,rettich,sellerie,fenchel,spargel,rote bete,rübe,ingwer,petersilie,schnittlauch,basilikum,dill,koriander,minze,kräuter,sprossen,chili,peperoni,olive' },
  { name: 'Brot & Backwaren', icon: '🍞', kw:
    'brot,brötchen,semmel,toast,toastbrot,baguette,croissant,brezel,breze,laugenstange,laugenbrezel,kuchen,torte,plunder,hefezopf,zopf,fladenbrot,wrap,tortilla,knäckebrot,zwieback,aufbackbrötchen,gebäck,berliner,donut,muffin,vollkornbrot,mischbrot,pita' },
  { name: 'Kühlregal', icon: '🥛', kw:
    'milch,frischmilch,hafermilch,haferdrink,sojadrink,mandeldrink,butter,margarine,joghurt,jogurt,quark,käse,gouda,edamer,emmentaler,mozzarella,parmesan,feta,camembert,frischkäse,hirtenkäse,käsescheiben,reibekäse,sahne,schlagsahne,schmand,crème fraîche,eier,pudding,skyr,kefir,buttermilch,mascarpone,ricotta,hüttenkäse,hummus,tofu,dessert,vegane wurst,teig,pizzateig,blätterteig,frischteig,fertigsalat' },
  { name: 'Fleisch & Fisch', icon: '🥩', kw:
    'fleisch,hackfleisch,brust,schenkel,keule,gehacktes,hähnchen,hühnchen,huhn,pute,putenbrust,schnitzel,steak,schinken,speck,wurst,salami,bratwurst,würstchen,leberwurst,mettwurst,aufschnitt,rind,schwein,lamm,gulasch,bacon,kasseler,filet,frikadelle,leberkäse,geflügel,fisch,lachs,thunfisch,forelle,garnele,shrimp,hering,matjes,makrele,kabeljau,seelachs,scholle,krabbe,räucherlachs,bockwurst,fleischsalat,ente,gans' },
  { name: 'Tiefkühl', icon: '🧊', kw:
    'tiefkühl,tiefkühlgemüse,tiefkühlpizza,tk,pizza,eis,eiscreme,speiseeis,fischstäbchen,pommes,rösti,kroketten,eiswürfel,gefroren,rahmspinat,backfisch,nuggets,lasagne' },
  { name: 'Vorrat & Konserven', icon: '🥫', kw:
    'nudel,spaghetti,penne,fusilli,tagliatelle,pasta,reis,mehl,zucker,salz,pfeffer,olivenöl,sonnenblumenöl,rapsöl,speiseöl,essig,haferflocken,müsli,cornflakes,couscous,bulgur,linsen,kichererbsen,backpulver,hefe,vanillezucker,vanille,gewürz,paprikapulver,zimt,curry,senf,ketchup,mayo,mayonnaise,sauce,soße,brühe,tomatenmark,passierte tomaten,stückige tomaten,dosentomaten,konserve,bohnen,mais,suppe,marmelade,konfitüre,honig,nutella,aufstrich,erdnussbutter,grieß,stärke,sirup,ravioli,gnocchi,kokosmilch,sauerkraut,gurkenglas,eintopf,fertiggericht,tomatensauce,pesto,mandeln,rosinen,backmischung,puddingpulver,gelatine' },
  { name: 'Süßes & Snacks', icon: '🍫', kw:
    'schokolade,schoko,chips,keks,kekse,gummibärchen,bonbon,riegel,nüsse,nuss,erdnüsse,popcorn,salzstangen,cracker,süßigkeiten,lakritz,waffel,snack,studentenfutter,praline,marshmallow,fruchtgummi,bonbons,pralinen' },
  { name: 'Getränke', icon: '🥤', kw:
    'wasser,mineralwasser,sprudel,saft,cola,limo,limonade,fanta,sprite,bier,radler,wein,rotwein,weißwein,sekt,prosecco,schnaps,whisky,wodka,gin,rum,likör,kaffee,espresso,tee,kamillentee,pfefferminztee,kakao,energydrink,eistee,schorle,apfelschorle,getränk,gerolsteiner,ginger ale,tonic,tonicwater,smoothie,kaffeebohnen,kaffeepads,kapseln' },
  { name: 'Haushalt', icon: '🧽', kw:
    'spülmittel,spülmaschinentabs,tabs,waschmittel,weichspüler,müllbeutel,müllsack,küchenrolle,toilettenpapier,klopapier,taschentücher,taschentuch,backpapier,alufolie,frischhaltefolie,gefrierbeutel,schwamm,spülschwamm,putzmittel,reiniger,allzweckreiniger,glasreiniger,glühbirne,batterie,batterien,kerze,streichhölzer,servietten,entkalker,spülmaschinensalz,putztuch,lappen,zahnstocher,grillanzünder,holzkohle' },
  { name: 'Drogerie', icon: '🧴', kw:
    'zahnpasta,zahnbürste,zahnseide,mundspülung,shampoo,spülung,duschgel,seife,flüssigseife,deo,deodorant,creme,handcreme,sonnencreme,rasierer,rasierschaum,binden,tampons,wattepads,wattestäbchen,haargel,haarspray,pflaster,tabletten,vitamin,vitamine,windeln,feuchttücher,kondome,labello,parfum,nagellack,gesichtscreme,abschminken,haargummi,kamm,tempos' },
  { name: 'Tierbedarf', icon: '🐾', kw:
    'katzenfutter,hundefutter,futter,katzenstreu,leckerli,vogelfutter,tierfutter,trockenfutter,nassfutter' },
  { name: 'Sonstiges', icon: '🛒', kw: '', fallback: true }
];
