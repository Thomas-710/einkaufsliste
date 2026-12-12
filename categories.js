/* Kategorien & Stichwörter für die automatische Einsortierung.
   Reihenfolge = ungefähre Reihenfolge eines Supermarkt-Rundgangs.
   Stichwörter werden ohne Umlaute/Akzente verglichen (ä→a, ß→ss). */
window.CATEGORIES = [
  { name: 'Obst & Gemüse', icon: '🥦', kw:
    'obst,gemuse,apfel,birne,banane,orange,zitrone,limette,mandarine,clementine,traube,erdbeere,himbeere,heidelbeere,blaubeere,brombeere,beere,kirsche,pflaume,pfirsich,nektarine,melone,ananas,mango,kiwi,avocado,granatapfel,feige,tomate,cherrytomate,gurke,salatgurke,paprika,zucchini,aubergine,karotte,mohre,mohrrube,kartoffel,susskartoffel,zwiebel,fruhlingszwiebel,knoblauch,lauch,porree,salat,eisbergsalat,feldsalat,rucola,spinat,brokkoli,blumenkohl,kohl,rotkohl,weisskohl,wirsing,grunkohl,rosenkohl,kohlrabi,kurbis,pilz,champignon,steinpilz,radieschen,rettich,sellerie,fenchel,spargel,rote bete,rube,ingwer,petersilie,schnittlauch,basilikum,dill,koriander,minze,krauter,sprossen,chili,peperoni,olive' },
  { name: 'Brot & Backwaren', icon: '🍞', kw:
    'brot,brotchen,semmel,toast,toastbrot,baguette,croissant,brezel,breze,laugenstange,laugenbrezel,kuchen,torte,plunder,hefezopf,zopf,fladenbrot,wrap,tortilla,knackebrot,zwieback,aufbackbrotchen,geback,berliner,donut,muffin,vollkornbrot,mischbrot,pita' },
  { name: 'Kühlregal', icon: '🥛', kw:
    'milch,frischmilch,hafermilch,haferdrink,sojadrink,mandeldrink,butter,margarine,joghurt,jogurt,quark,kase,gouda,edamer,emmentaler,mozzarella,parmesan,feta,camembert,frischkase,hirtenkase,kasescheiben,reibekase,sahne,schlagsahne,schmand,creme fraiche,eier,pudding,skyr,kefir,buttermilch,mascarpone,ricotta,huttenkase,hummus,tofu,dessert,vegane wurst,teig,pizzateig,blatterteig,frischteig,fertigsalat' },
  { name: 'Fleisch & Fisch', icon: '🥩', kw:
    'fleisch,hackfleisch,brust,schenkel,keule,gehacktes,hahnchen,huhnchen,huhn,pute,putenbrust,schnitzel,steak,schinken,speck,wurst,salami,bratwurst,wurstchen,leberwurst,mettwurst,aufschnitt,rind,schwein,lamm,gulasch,bacon,kasseler,filet,frikadelle,leberkase,geflugel,fisch,lachs,thunfisch,forelle,garnele,shrimp,hering,matjes,makrele,kabeljau,seelachs,scholle,krabbe,rauchlachs,bockwurst,fleischsalat,ente,gans' },
  { name: 'Tiefkühl', icon: '🧊', kw:
    'tiefkuhl,tiefkuhlgemuse,tiefkuhlpizza,tk,pizza,eis,eiscreme,speiseeis,fischstabchen,pommes,rosti,kroketten,eiswurfel,gefroren,rahmspinat,backfisch,nuggets,lasagne' },
  { name: 'Vorrat & Konserven', icon: '🥫', kw:
    'nudel,spaghetti,penne,fusilli,tagliatelle,pasta,reis,mehl,zucker,salz,pfeffer,olivenol,sonnenblumenol,rapsol,speiseol,essig,haferflocken,musli,cornflakes,couscous,bulgur,linsen,kichererbsen,backpulver,hefe,vanillezucker,vanille,gewurz,paprikapulver,zimt,curry,senf,ketchup,mayo,mayonnaise,sauce,sose,bruhe,tomatenmark,passierte tomaten,stuckige tomaten,dosentomaten,konserve,bohnen,mais,suppe,marmelade,konfitüre,konfiture,honig,nutella,aufstrich,erdnussbutter,gries,starke,sirup,ravioli,gnocchi,kokosmilch,sauerkraut,gurkenglas,eintopf,fertiggericht,tomatensauce,pesto,mandeln,rosinen,backmischung,puddingpulver,gelatine' },
  { name: 'Süßes & Snacks', icon: '🍫', kw:
    'schokolade,schoko,chips,keks,kekse,gummibarchen,bonbon,riegel,nusse,nuss,erdnusse,popcorn,salzstangen,cracker,susigkeiten,lakritz,waffel,snack,studentenfutter,praline,marshmallow,fruchtgummi,bonbons,pralinen' },
  { name: 'Getränke', icon: '🥤', kw:
    'wasser,mineralwasser,sprudel,saft,cola,limo,limonade,fanta,sprite,bier,radler,wein,rotwein,weisswein,sekt,prosecco,schnaps,whisky,wodka,gin,rum,likor,kaffee,espresso,tee,kamillentee,pfefferminztee,kakao,energydrink,eistee,schorle,apfelschorle,getrank,gerolsteiner,ginger ale,tonic,tonicwater,smoothie,kaffeebohnen,kaffeepads,kapseln' },
  { name: 'Haushalt', icon: '🧽', kw:
    'spulmittel,spulmaschinentabs,tabs,waschmittel,weichspuler,mullbeutel,mullsack,kuchenrolle,toilettenpapier,klopapier,taschentucher,taschentuch,backpapier,alufolie,frischhaltefolie,gefrierbeutel,schwamm,spulschwamm,putzmittel,reiniger,allzweckreiniger,glasreiniger,glubirne,batterie,batterien,kerze,streichholzer,servietten,entkalker,spulmaschinensalz,putztuch,lappen,muellbeutel,zahnstocher,grillanzunder,holzkohle,gluhbirne' },
  { name: 'Drogerie', icon: '🧴', kw:
    'zahnpasta,zahnburste,zahnseide,mundspulung,shampoo,spulung,duschgel,seife,flussigseife,deo,deodorant,creme,handcreme,sonnencreme,rasierer,rasierschaum,binden,tampons,wattepads,wattestabchen,haargel,haarspray,pflaster,tabletten,vitamin,vitamine,windeln,feuchttucher,kondome,labello,parfum,nagellack,gesichtscreme,abschminken,haargummi,kamm,tempos' },
  { name: 'Tierbedarf', icon: '🐾', kw:
    'katzenfutter,hundefutter,futter,katzenstreu,leckerli,vogelfutter,tierfutter,trockenfutter,nassfutter' },
  { name: 'Sonstiges', icon: '🛒', kw: '' }
];
