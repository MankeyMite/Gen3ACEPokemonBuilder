// Gen III out-of-battle types keyed by internal species ID.
// Source: https://github.com/pret/pokeemerald/blob/master/src/data/pokemon/species_info.h
export const SPECIES_TYPES = {
  1: ['Grass', 'Poison'], // Bulbasaur
  2: ['Grass', 'Poison'], // Ivysaur
  3: ['Grass', 'Poison'], // Venusaur
  4: ['Fire'], // Charmander
  5: ['Fire'], // Charmeleon
  6: ['Fire', 'Flying'], // Charizard
  7: ['Water'], // Squirtle
  8: ['Water'], // Wartortle
  9: ['Water'], // Blastoise
  10: ['Bug'], // Caterpie
  11: ['Bug'], // Metapod
  12: ['Bug', 'Flying'], // Butterfree
  13: ['Bug', 'Poison'], // Weedle
  14: ['Bug', 'Poison'], // Kakuna
  15: ['Bug', 'Poison'], // Beedrill
  16: ['Normal', 'Flying'], // Pidgey
  17: ['Normal', 'Flying'], // Pidgeotto
  18: ['Normal', 'Flying'], // Pidgeot
  19: ['Normal'], // Rattata
  20: ['Normal'], // Raticate
  21: ['Normal', 'Flying'], // Spearow
  22: ['Normal', 'Flying'], // Fearow
  23: ['Poison'], // Ekans
  24: ['Poison'], // Arbok
  25: ['Electric'], // Pikachu
  26: ['Electric'], // Raichu
  27: ['Ground'], // Sandshrew
  28: ['Ground'], // Sandslash
  29: ['Poison'], // Nidoran♀
  30: ['Poison'], // Nidorina
  31: ['Poison', 'Ground'], // Nidoqueen
  32: ['Poison'], // Nidoran♂
  33: ['Poison'], // Nidorino
  34: ['Poison', 'Ground'], // Nidoking
  35: ['Normal'], // Clefairy
  36: ['Normal'], // Clefable
  37: ['Fire'], // Vulpix
  38: ['Fire'], // Ninetales
  39: ['Normal'], // Jigglypuff
  40: ['Normal'], // Wigglytuff
  41: ['Poison', 'Flying'], // Zubat
  42: ['Poison', 'Flying'], // Golbat
  43: ['Grass', 'Poison'], // Oddish
  44: ['Grass', 'Poison'], // Gloom
  45: ['Grass', 'Poison'], // Vileplume
  46: ['Bug', 'Grass'], // Paras
  47: ['Bug', 'Grass'], // Parasect
  48: ['Bug', 'Poison'], // Venonat
  49: ['Bug', 'Poison'], // Venomoth
  50: ['Ground'], // Diglett
  51: ['Ground'], // Dugtrio
  52: ['Normal'], // Meowth
  53: ['Normal'], // Persian
  54: ['Water'], // Psyduck
  55: ['Water'], // Golduck
  56: ['Fighting'], // Mankey
  57: ['Fighting'], // Primeape
  58: ['Fire'], // Growlithe
  59: ['Fire'], // Arcanine
  60: ['Water'], // Poliwag
  61: ['Water'], // Poliwhirl
  62: ['Water', 'Fighting'], // Poliwrath
  63: ['Psychic'], // Abra
  64: ['Psychic'], // Kadabra
  65: ['Psychic'], // Alakazam
  66: ['Fighting'], // Machop
  67: ['Fighting'], // Machoke
  68: ['Fighting'], // Machamp
  69: ['Grass', 'Poison'], // Bellsprout
  70: ['Grass', 'Poison'], // Weepinbell
  71: ['Grass', 'Poison'], // Victreebel
  72: ['Water', 'Poison'], // Tentacool
  73: ['Water', 'Poison'], // Tentacruel
  74: ['Rock', 'Ground'], // Geodude
  75: ['Rock', 'Ground'], // Graveler
  76: ['Rock', 'Ground'], // Golem
  77: ['Fire'], // Ponyta
  78: ['Fire'], // Rapidash
  79: ['Water', 'Psychic'], // Slowpoke
  80: ['Water', 'Psychic'], // Slowbro
  81: ['Electric', 'Steel'], // Magnemite
  82: ['Electric', 'Steel'], // Magneton
  83: ['Normal', 'Flying'], // Farfetch'd
  84: ['Normal', 'Flying'], // Doduo
  85: ['Normal', 'Flying'], // Dodrio
  86: ['Water'], // Seel
  87: ['Water', 'Ice'], // Dewgong
  88: ['Poison'], // Grimer
  89: ['Poison'], // Muk
  90: ['Water'], // Shellder
  91: ['Water', 'Ice'], // Cloyster
  92: ['Ghost', 'Poison'], // Gastly
  93: ['Ghost', 'Poison'], // Haunter
  94: ['Ghost', 'Poison'], // Gengar
  95: ['Rock', 'Ground'], // Onix
  96: ['Psychic'], // Drowzee
  97: ['Psychic'], // Hypno
  98: ['Water'], // Krabby
  99: ['Water'], // Kingler
  100: ['Electric'], // Voltorb
  101: ['Electric'], // Electrode
  102: ['Grass', 'Psychic'], // Exeggcute
  103: ['Grass', 'Psychic'], // Exeggutor
  104: ['Ground'], // Cubone
  105: ['Ground'], // Marowak
  106: ['Fighting'], // Hitmonlee
  107: ['Fighting'], // Hitmonchan
  108: ['Normal'], // Lickitung
  109: ['Poison'], // Koffing
  110: ['Poison'], // Weezing
  111: ['Ground', 'Rock'], // Rhyhorn
  112: ['Ground', 'Rock'], // Rhydon
  113: ['Normal'], // Chansey
  114: ['Grass'], // Tangela
  115: ['Normal'], // Kangaskhan
  116: ['Water'], // Horsea
  117: ['Water'], // Seadra
  118: ['Water'], // Goldeen
  119: ['Water'], // Seaking
  120: ['Water'], // Staryu
  121: ['Water', 'Psychic'], // Starmie
  122: ['Psychic'], // Mr. Mime
  123: ['Bug', 'Flying'], // Scyther
  124: ['Ice', 'Psychic'], // Jynx
  125: ['Electric'], // Electabuzz
  126: ['Fire'], // Magmar
  127: ['Bug'], // Pinsir
  128: ['Normal'], // Tauros
  129: ['Water'], // Magikarp
  130: ['Water', 'Flying'], // Gyarados
  131: ['Water', 'Ice'], // Lapras
  132: ['Normal'], // Ditto
  133: ['Normal'], // Eevee
  134: ['Water'], // Vaporeon
  135: ['Electric'], // Jolteon
  136: ['Fire'], // Flareon
  137: ['Normal'], // Porygon
  138: ['Rock', 'Water'], // Omanyte
  139: ['Rock', 'Water'], // Omastar
  140: ['Rock', 'Water'], // Kabuto
  141: ['Rock', 'Water'], // Kabutops
  142: ['Rock', 'Flying'], // Aerodactyl
  143: ['Normal'], // Snorlax
  144: ['Ice', 'Flying'], // Articuno
  145: ['Electric', 'Flying'], // Zapdos
  146: ['Fire', 'Flying'], // Moltres
  147: ['Dragon'], // Dratini
  148: ['Dragon'], // Dragonair
  149: ['Dragon', 'Flying'], // Dragonite
  150: ['Psychic'], // Mewtwo
  151: ['Psychic'], // Mew
  152: ['Grass'], // Chikorita
  153: ['Grass'], // Bayleef
  154: ['Grass'], // Meganium
  155: ['Fire'], // Cyndaquil
  156: ['Fire'], // Quilava
  157: ['Fire'], // Typhlosion
  158: ['Water'], // Totodile
  159: ['Water'], // Croconaw
  160: ['Water'], // Feraligatr
  161: ['Normal'], // Sentret
  162: ['Normal'], // Furret
  163: ['Normal', 'Flying'], // Hoothoot
  164: ['Normal', 'Flying'], // Noctowl
  165: ['Bug', 'Flying'], // Ledyba
  166: ['Bug', 'Flying'], // Ledian
  167: ['Bug', 'Poison'], // Spinarak
  168: ['Bug', 'Poison'], // Ariados
  169: ['Poison', 'Flying'], // Crobat
  170: ['Water', 'Electric'], // Chinchou
  171: ['Water', 'Electric'], // Lanturn
  172: ['Electric'], // Pichu
  173: ['Normal'], // Cleffa
  174: ['Normal'], // Igglybuff
  175: ['Normal'], // Togepi
  176: ['Normal', 'Flying'], // Togetic
  177: ['Psychic', 'Flying'], // Natu
  178: ['Psychic', 'Flying'], // Xatu
  179: ['Electric'], // Mareep
  180: ['Electric'], // Flaaffy
  181: ['Electric'], // Ampharos
  182: ['Grass'], // Bellossom
  183: ['Water'], // Marill
  184: ['Water'], // Azumarill
  185: ['Rock'], // Sudowoodo
  186: ['Water'], // Politoed
  187: ['Grass', 'Flying'], // Hoppip
  188: ['Grass', 'Flying'], // Skiploom
  189: ['Grass', 'Flying'], // Jumpluff
  190: ['Normal'], // Aipom
  191: ['Grass'], // Sunkern
  192: ['Grass'], // Sunflora
  193: ['Bug', 'Flying'], // Yanma
  194: ['Water', 'Ground'], // Wooper
  195: ['Water', 'Ground'], // Quagsire
  196: ['Psychic'], // Espeon
  197: ['Dark'], // Umbreon
  198: ['Dark', 'Flying'], // Murkrow
  199: ['Water', 'Psychic'], // Slowking
  200: ['Ghost'], // Misdreavus
  201: ['Psychic'], // Unown
  202: ['Psychic'], // Wobbuffet
  203: ['Normal', 'Psychic'], // Girafarig
  204: ['Bug'], // Pineco
  205: ['Bug', 'Steel'], // Forretress
  206: ['Normal'], // Dunsparce
  207: ['Ground', 'Flying'], // Gligar
  208: ['Steel', 'Ground'], // Steelix
  209: ['Normal'], // Snubbull
  210: ['Normal'], // Granbull
  211: ['Water', 'Poison'], // Qwilfish
  212: ['Bug', 'Steel'], // Scizor
  213: ['Bug', 'Rock'], // Shuckle
  214: ['Bug', 'Fighting'], // Heracross
  215: ['Dark', 'Ice'], // Sneasel
  216: ['Normal'], // Teddiursa
  217: ['Normal'], // Ursaring
  218: ['Fire'], // Slugma
  219: ['Fire', 'Rock'], // Magcargo
  220: ['Ice', 'Ground'], // Swinub
  221: ['Ice', 'Ground'], // Piloswine
  222: ['Water', 'Rock'], // Corsola
  223: ['Water'], // Remoraid
  224: ['Water'], // Octillery
  225: ['Ice', 'Flying'], // Delibird
  226: ['Water', 'Flying'], // Mantine
  227: ['Steel', 'Flying'], // Skarmory
  228: ['Dark', 'Fire'], // Houndour
  229: ['Dark', 'Fire'], // Houndoom
  230: ['Water', 'Dragon'], // Kingdra
  231: ['Ground'], // Phanpy
  232: ['Ground'], // Donphan
  233: ['Normal'], // Porygon2
  234: ['Normal'], // Stantler
  235: ['Normal'], // Smeargle
  236: ['Fighting'], // Tyrogue
  237: ['Fighting'], // Hitmontop
  238: ['Ice', 'Psychic'], // Smoochum
  239: ['Electric'], // Elekid
  240: ['Fire'], // Magby
  241: ['Normal'], // Miltank
  242: ['Normal'], // Blissey
  243: ['Electric'], // Raikou
  244: ['Fire'], // Entei
  245: ['Water'], // Suicune
  246: ['Rock', 'Ground'], // Larvitar
  247: ['Rock', 'Ground'], // Pupitar
  248: ['Rock', 'Dark'], // Tyranitar
  249: ['Psychic', 'Flying'], // Lugia
  250: ['Fire', 'Flying'], // Ho-Oh
  251: ['Psychic', 'Grass'], // Celebi
  277: ['Grass'], // Treecko
  278: ['Grass'], // Grovyle
  279: ['Grass'], // Sceptile
  280: ['Fire'], // Torchic
  281: ['Fire', 'Fighting'], // Combusken
  282: ['Fire', 'Fighting'], // Blaziken
  283: ['Water'], // Mudkip
  284: ['Water', 'Ground'], // Marshtomp
  285: ['Water', 'Ground'], // Swampert
  286: ['Dark'], // Poochyena
  287: ['Dark'], // Mightyena
  288: ['Normal'], // Zigzagoon
  289: ['Normal'], // Linoone
  290: ['Bug'], // Wurmple
  291: ['Bug'], // Silcoon
  292: ['Bug', 'Flying'], // Beautifly
  293: ['Bug'], // Cascoon
  294: ['Bug', 'Poison'], // Dustox
  295: ['Water', 'Grass'], // Lotad
  296: ['Water', 'Grass'], // Lombre
  297: ['Water', 'Grass'], // Ludicolo
  298: ['Grass'], // Seedot
  299: ['Grass', 'Dark'], // Nuzleaf
  300: ['Grass', 'Dark'], // Shiftry
  301: ['Bug', 'Ground'], // Nincada
  302: ['Bug', 'Flying'], // Ninjask
  303: ['Bug', 'Ghost'], // Shedinja
  304: ['Normal', 'Flying'], // Taillow
  305: ['Normal', 'Flying'], // Swellow
  306: ['Grass'], // Shroomish
  307: ['Grass', 'Fighting'], // Breloom
  308: ['Normal'], // Spinda
  309: ['Water', 'Flying'], // Wingull
  310: ['Water', 'Flying'], // Pelipper
  311: ['Bug', 'Water'], // Surskit
  312: ['Bug', 'Flying'], // Masquerain
  313: ['Water'], // Wailmer
  314: ['Water'], // Wailord
  315: ['Normal'], // Skitty
  316: ['Normal'], // Delcatty
  317: ['Normal'], // Kecleon
  318: ['Ground', 'Psychic'], // Baltoy
  319: ['Ground', 'Psychic'], // Claydol
  320: ['Rock'], // Nosepass
  321: ['Fire'], // Torkoal
  322: ['Dark', 'Ghost'], // Sableye
  323: ['Water', 'Ground'], // Barboach
  324: ['Water', 'Ground'], // Whiscash
  325: ['Water'], // Luvdisc
  326: ['Water'], // Corphish
  327: ['Water', 'Dark'], // Crawdaunt
  328: ['Water'], // Feebas
  329: ['Water'], // Milotic
  330: ['Water', 'Dark'], // Carvanha
  331: ['Water', 'Dark'], // Sharpedo
  332: ['Ground'], // Trapinch
  333: ['Ground', 'Dragon'], // Vibrava
  334: ['Ground', 'Dragon'], // Flygon
  335: ['Fighting'], // Makuhita
  336: ['Fighting'], // Hariyama
  337: ['Electric'], // Electrike
  338: ['Electric'], // Manectric
  339: ['Fire', 'Ground'], // Numel
  340: ['Fire', 'Ground'], // Camerupt
  341: ['Ice', 'Water'], // Spheal
  342: ['Ice', 'Water'], // Sealeo
  343: ['Ice', 'Water'], // Walrein
  344: ['Grass'], // Cacnea
  345: ['Grass', 'Dark'], // Cacturne
  346: ['Ice'], // Snorunt
  347: ['Ice'], // Glalie
  348: ['Rock', 'Psychic'], // Lunatone
  349: ['Rock', 'Psychic'], // Solrock
  350: ['Normal'], // Azurill
  351: ['Psychic'], // Spoink
  352: ['Psychic'], // Grumpig
  353: ['Electric'], // Plusle
  354: ['Electric'], // Minun
  355: ['Steel'], // Mawile
  356: ['Fighting', 'Psychic'], // Meditite
  357: ['Fighting', 'Psychic'], // Medicham
  358: ['Normal', 'Flying'], // Swablu
  359: ['Dragon', 'Flying'], // Altaria
  360: ['Psychic'], // Wynaut
  361: ['Ghost'], // Duskull
  362: ['Ghost'], // Dusclops
  363: ['Grass', 'Poison'], // Roselia
  364: ['Normal'], // Slakoth
  365: ['Normal'], // Vigoroth
  366: ['Normal'], // Slaking
  367: ['Poison'], // Gulpin
  368: ['Poison'], // Swalot
  369: ['Grass', 'Flying'], // Tropius
  370: ['Normal'], // Whismur
  371: ['Normal'], // Loudred
  372: ['Normal'], // Exploud
  373: ['Water'], // Clamperl
  374: ['Water'], // Huntail
  375: ['Water'], // Gorebyss
  376: ['Dark'], // Absol
  377: ['Ghost'], // Shuppet
  378: ['Ghost'], // Banette
  379: ['Poison'], // Seviper
  380: ['Normal'], // Zangoose
  381: ['Water', 'Rock'], // Relicanth
  382: ['Steel', 'Rock'], // Aron
  383: ['Steel', 'Rock'], // Lairon
  384: ['Steel', 'Rock'], // Aggron
  385: ['Normal'], // Castform
  386: ['Bug'], // Volbeat
  387: ['Bug'], // Illumise
  388: ['Rock', 'Grass'], // Lileep
  389: ['Rock', 'Grass'], // Cradily
  390: ['Rock', 'Bug'], // Anorith
  391: ['Rock', 'Bug'], // Armaldo
  392: ['Psychic'], // Ralts
  393: ['Psychic'], // Kirlia
  394: ['Psychic'], // Gardevoir
  395: ['Dragon'], // Bagon
  396: ['Dragon'], // Shelgon
  397: ['Dragon', 'Flying'], // Salamence
  398: ['Steel', 'Psychic'], // Beldum
  399: ['Steel', 'Psychic'], // Metang
  400: ['Steel', 'Psychic'], // Metagross
  401: ['Rock'], // Regirock
  402: ['Ice'], // Regice
  403: ['Steel'], // Registeel
  404: ['Water'], // Kyogre
  405: ['Ground'], // Groudon
  406: ['Dragon', 'Flying'], // Rayquaza
  407: ['Dragon', 'Psychic'], // Latias
  408: ['Dragon', 'Psychic'], // Latios
  409: ['Steel', 'Psychic'], // Jirachi
  410: ['Psychic'], // Deoxys
  411: ['Psychic'], // Chimecho
};
