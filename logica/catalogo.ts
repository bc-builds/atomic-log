import { type Obra, type Tipo } from './tipos';

export interface DeCatalogo extends Obra { original?: string }

/** Catálogo a mano del que salen las recomendaciones. Una por línea: título | año | autor | géneros | título original, si cambia */
const SERIES = `
Breaking Bad|2008|Vince Gilligan|crimen, drama, suspense
Better Call Saul|2015|Vince Gilligan|crimen, drama, comedia
Los Soprano|1999|David Chase|crimen, drama, psicológico|The Sopranos
The Wire|2002|David Simon|crimen, drama, política
True Detective|2014|Nic Pizzolatto|crimen, misterio, suspense, filosofía
Mindhunter|2017|Joe Penhall|crimen, psicológico, suspense
Fargo|2014|Noah Hawley|crimen, comedia, suspense
Peaky Blinders|2013|Steven Knight|crimen, histórico, drama
Narcos|2015|Chris Brancato|crimen, drama, biografía
Mr. Robot|2015|Sam Esmail|suspense, psicológico, drama, ciberpunk
Dark|2017|Baran bo Odar|ciencia ficción, misterio, suspense, drama
Stranger Things|2016|Hermanos Duffer|ciencia ficción, terror, sobrenatural, juvenil
Black Mirror|2011|Charlie Brooker|ciencia ficción, distopía, psicológico, suspense
Severance|2022|Dan Erickson|ciencia ficción, misterio, psicológico, distopía
Westworld|2016|Jonathan Nolan|ciencia ficción, western, filosofía, misterio
The Expanse|2015|Mark Fergus|ciencia ficción, espacio, política
Battlestar Galactica|2004|Ronald D. Moore|ciencia ficción, espacio, bélico, política
Firefly|2002|Joss Whedon|ciencia ficción, espacio, western, aventura
Andor|2022|Tony Gilroy|ciencia ficción, espacio, política, suspense
The Mandalorian|2019|Jon Favreau|ciencia ficción, espacio, aventura, western
Doctor Who|2005|Russell T Davies|ciencia ficción, aventura, familiar
Fringe|2008|J. J. Abrams|ciencia ficción, misterio, suspense
Expediente X|1993|Chris Carter|ciencia ficción, misterio, sobrenatural|The X-Files
Perdidos|2004|J. J. Abrams|misterio, aventura, supervivencia, drama|Lost
El cuento de la criada|2017|Bruce Miller|distopía, drama, política|The Handmaid's Tale
Fallout|2024|Graham Wagner|ciencia ficción, postapocalíptico, aventura, comedia
The Last of Us|2023|Craig Mazin|postapocalíptico, supervivencia, drama, terror
The Walking Dead|2010|Frank Darabont|postapocalíptico, supervivencia, terror
Silo|2023|Graham Yost|ciencia ficción, distopía, misterio, postapocalíptico
Juego de tronos|2011|David Benioff|fantasía, política, drama, aventura|Game of Thrones
La casa del dragón|2022|Ryan Condal|fantasía, política, drama|House of the Dragon
The Witcher|2019|Lauren Schmidt Hissrich|fantasía, aventura, acción
Sobrenatural|2005|Eric Kripke|sobrenatural, terror, aventura|Supernatural
Buffy, cazavampiros|1997|Joss Whedon|sobrenatural, juvenil, acción, comedia|Buffy the Vampire Slayer
La maldición de Hill House|2018|Mike Flanagan|terror, sobrenatural, drama, psicológico|The Haunting of Hill House
Misa de medianoche|2021|Mike Flanagan|terror, sobrenatural, filosofía|Midnight Mass
Twin Peaks|1990|David Lynch|misterio, sobrenatural, psicológico, crimen
The Boys|2019|Eric Kripke|superhéroes, acción, comedia, política
Daredevil|2015|Drew Goddard|superhéroes, acción, crimen
Watchmen|2019|Damon Lindelof|superhéroes, misterio, política
Chernobyl|2019|Craig Mazin|histórico, drama, política
Hermanos de sangre|2001|Tom Hanks|bélico, histórico, drama|Band of Brothers
Vikingos|2013|Michael Hirst|histórico, acción, drama|Vikings
Shogun|2024|Rachel Kondo|histórico, política, drama
The Crown|2016|Peter Morgan|histórico, biografía, política, drama
Roma|2005|John Milius|histórico, política, drama|Rome
Deadwood|2004|David Milch|western, histórico, drama
Mad Men|2007|Matthew Weiner|drama, histórico
Succession|2018|Jesse Armstrong|drama, comedia, política
Sherlock|2010|Steven Moffat|misterio, crimen, suspense
The Office|2005|Greg Daniels|comedia
Parks and Recreation|2009|Greg Daniels|comedia, política
Brooklyn Nine-Nine|2013|Dan Goor|comedia, crimen
The Good Place|2016|Michael Schur|comedia, filosofía, fantasía
Ted Lasso|2020|Bill Lawrence|comedia, deporte, drama
Fleabag|2016|Phoebe Waller-Bridge|comedia, drama, romance
Friends|1994|David Crane|comedia, romance
Cómo conocí a vuestra madre|2005|Carter Bays|comedia, romance|How I Met Your Mother
The Bear|2022|Christopher Storer|drama, comedia
Normal People|2020|Lenny Abrahamson|romance, drama, juvenil
Sex Education|2019|Laurie Nunn|comedia, juvenil, romance
Euphoria|2019|Sam Levinson|drama, juvenil, psicológico
La casa de papel|2017|Álex Pina|crimen, suspense, acción|Money Heist
El Ministerio del Tiempo|2015|Javier Olivares|histórico, ciencia ficción, aventura
Arcane|2021|Christian Linke|animación, fantasía, acción, drama
BoJack Horseman|2014|Raphael Bob-Waksberg|animación, comedia, psicológico, drama
Rick y Morty|2013|Dan Harmon|animación, ciencia ficción, comedia, aventura|Rick and Morty
Avatar: la leyenda de Aang|2005|Bryan Konietzko|animación, fantasía, aventura, familiar|Avatar: The Last Airbender
Gravity Falls|2012|Alex Hirsch|animación, misterio, sobrenatural, familiar, comedia
Fullmetal Alchemist: Brotherhood|2009|Hiromu Arakawa|anime, fantasía, aventura, filosofía
Ataque a los titanes|2013|Hajime Isayama|anime, acción, postapocalíptico, política|Attack on Titan
Death Note|2006|Tsugumi Ohba|anime, suspense, psicológico, sobrenatural
Cowboy Bebop|1998|Shinichiro Watanabe|anime, ciencia ficción, espacio, western
Neon Genesis Evangelion|1995|Hideaki Anno|anime, ciencia ficción, psicológico, filosofía
Steins;Gate|2011|5pb.|anime, ciencia ficción, suspense
Monster|2004|Naoki Urasawa|anime, suspense, psicológico, crimen
Berserk|1997|Kentaro Miura|anime, fantasía, terror, acción
Hunter x Hunter|2011|Yoshihiro Togashi|anime, aventura, acción, fantasía
Dragon Ball Z|1989|Akira Toriyama|anime, acción, lucha, aventura
One Piece|1999|Eiichiro Oda|anime, aventura, acción, comedia
Naruto|2002|Masashi Kishimoto|anime, acción, aventura, juvenil
Jujutsu Kaisen|2020|Gege Akutami|anime, acción, sobrenatural
Guardianes de la noche|2019|Koyoharu Gotouge|anime, acción, sobrenatural, histórico|Demon Slayer
Vinland Saga|2019|Makoto Yukimura|anime, histórico, acción, filosofía
Mob Psycho 100|2016|ONE|anime, sobrenatural, comedia, acción
Frieren|2023|Kanehito Yamada|anime, fantasía, aventura, filosofía
Haikyu!!|2014|Haruichi Furudate|anime, deporte, juvenil, comedia
Cyberpunk: Edgerunners|2022|Studio Trigger|anime, ciberpunk, acción, ciencia ficción`;

const PELIS = `
El padrino|1972|Francis Ford Coppola|crimen, drama, clásico|The Godfather
Uno de los nuestros|1990|Martin Scorsese|crimen, drama, biografía|Goodfellas
Taxi Driver|1976|Martin Scorsese|drama, psicológico, crimen, clásico
Pulp Fiction|1994|Quentin Tarantino|crimen, comedia, suspense
Malditos bastardos|2009|Quentin Tarantino|bélico, histórico, acción|Inglourious Basterds
Django desencadenado|2012|Quentin Tarantino|western, histórico, acción|Django Unchained
Seven|1995|David Fincher|crimen, suspense, misterio, psicológico|Se7en
Zodiac|2007|David Fincher|crimen, misterio, histórico
El club de la lucha|1999|David Fincher|psicológico, drama, filosofía|Fight Club
Perdida|2014|David Fincher|suspense, misterio, psicológico|Gone Girl
Prisioneros|2013|Denis Villeneuve|suspense, crimen, misterio|Prisoners
La llegada|2016|Denis Villeneuve|ciencia ficción, drama, filosofía|Arrival
Blade Runner 2049|2017|Denis Villeneuve|ciencia ficción, ciberpunk, distopía, misterio
Dune|2021|Denis Villeneuve|ciencia ficción, espacio, política, aventura
Dune: Parte dos|2024|Denis Villeneuve|ciencia ficción, espacio, política, bélico|Dune: Part Two
Blade Runner|1982|Ridley Scott|ciencia ficción, ciberpunk, distopía, filosofía
Alien, el octavo pasajero|1979|Ridley Scott|ciencia ficción, terror, espacio, supervivencia|Alien
Gladiator|2000|Ridley Scott|histórico, acción, drama
Marte|2015|Ridley Scott|ciencia ficción, espacio, supervivencia|The Martian
Interstellar|2014|Christopher Nolan|ciencia ficción, espacio, drama
Origen|2010|Christopher Nolan|ciencia ficción, suspense, acción, psicológico|Inception
Memento|2000|Christopher Nolan|suspense, misterio, psicológico
El caballero oscuro|2008|Christopher Nolan|superhéroes, crimen, acción|The Dark Knight
El truco final|2006|Christopher Nolan|misterio, suspense, histórico|The Prestige
Oppenheimer|2023|Christopher Nolan|biografía, histórico, política, drama
2001: Una odisea del espacio|1968|Stanley Kubrick|ciencia ficción, espacio, filosofía, clásico|2001: A Space Odyssey
El resplandor|1980|Stanley Kubrick|terror, psicológico, sobrenatural, clásico|The Shining
La naranja mecánica|1971|Stanley Kubrick|distopía, crimen, psicológico, clásico|A Clockwork Orange
La chaqueta metálica|1987|Stanley Kubrick|bélico, drama|Full Metal Jacket
Matrix|1999|Lana y Lilly Wachowski|ciencia ficción, ciberpunk, acción, filosofía|The Matrix
Terminator 2: El juicio final|1991|James Cameron|ciencia ficción, acción|Terminator 2: Judgment Day
Hijos de los hombres|2006|Alfonso Cuarón|distopía, ciencia ficción, suspense|Children of Men
Mad Max: Furia en la carretera|2015|George Miller|postapocalíptico, acción, supervivencia|Mad Max: Fury Road
Ex Machina|2014|Alex Garland|ciencia ficción, psicológico, filosofía
Aniquilación|2018|Alex Garland|ciencia ficción, terror, misterio|Annihilation
Her|2013|Spike Jonze|ciencia ficción, romance, drama
Todo a la vez en todas partes|2022|Daniel Kwan|ciencia ficción, comedia, acción, familiar|Everything Everywhere All at Once
Regreso al futuro|1985|Robert Zemeckis|ciencia ficción, aventura, comedia, familiar|Back to the Future
La guerra de las galaxias|1977|George Lucas|ciencia ficción, espacio, aventura, clásico|Star Wars
Parque Jurásico|1993|Steven Spielberg|ciencia ficción, aventura, supervivencia|Jurassic Park
En busca del arca perdida|1981|Steven Spielberg|aventura, acción, histórico|Raiders of the Lost Ark
Salvar al soldado Ryan|1998|Steven Spielberg|bélico, histórico, drama|Saving Private Ryan
La lista de Schindler|1993|Steven Spielberg|histórico, bélico, biografía, drama|Schindler's List
La Comunidad del Anillo|2001|Peter Jackson|fantasía, aventura, bélico|The Lord of the Rings: The Fellowship of the Ring
Harry Potter y el prisionero de Azkaban|2004|Alfonso Cuarón|fantasía, juvenil, aventura|Harry Potter and the Prisoner of Azkaban
El laberinto del fauno|2006|Guillermo del Toro|fantasía, histórico, bélico, terror|Pan's Labyrinth
La princesa prometida|1987|Rob Reiner|fantasía, aventura, romance, comedia|The Princess Bride
La cosa|1982|John Carpenter|terror, ciencia ficción, supervivencia|The Thing
Hereditary|2018|Ari Aster|terror, sobrenatural, psicológico, drama
Midsommar|2019|Ari Aster|terror, psicológico
Déjame salir|2017|Jordan Peele|terror, psicológico, suspense|Get Out
La bruja|2015|Robert Eggers|terror, histórico, sobrenatural|The Witch
El faro|2019|Robert Eggers|terror, psicológico, histórico|The Lighthouse
Expediente Warren|2013|James Wan|terror, sobrenatural|The Conjuring
Psicosis|1960|Alfred Hitchcock|terror, suspense, psicológico, clásico|Psycho
El silencio de los corderos|1991|Jonathan Demme|suspense, crimen, psicológico|The Silence of the Lambs
Parásitos|2019|Bong Joon-ho|suspense, drama, comedia|Parasite
Oldboy|2003|Park Chan-wook|suspense, acción, misterio, psicológico
Shutter Island|2010|Martin Scorsese|suspense, misterio, psicológico
Puñales por la espalda|2019|Rian Johnson|misterio, comedia, crimen|Knives Out
No es país para viejos|2007|Joel y Ethan Coen|crimen, suspense, western|No Country for Old Men
El gran Lebowski|1998|Joel y Ethan Coen|comedia, crimen|The Big Lebowski
El bueno, el feo y el malo|1966|Sergio Leone|western, aventura, clásico|The Good, the Bad and the Ugly
Pozos de ambición|2007|Paul Thomas Anderson|drama, histórico, psicológico|There Will Be Blood
Whiplash|2014|Damien Chazelle|drama, música, psicológico
La La Land|2016|Damien Chazelle|música, romance, drama
Bohemian Rhapsody|2018|Bryan Singer|música, biografía, drama
Rocky|1976|John G. Avildsen|deporte, drama, clásico
Cadena perpetua|1994|Frank Darabont|drama, crimen|The Shawshank Redemption
Forrest Gump|1994|Robert Zemeckis|drama, comedia, romance, histórico
El show de Truman|1998|Peter Weir|comedia, drama, distopía, filosofía|The Truman Show
Olvídate de mí|2004|Michel Gondry|romance, ciencia ficción, drama|Eternal Sunshine of the Spotless Mind
Antes del amanecer|1995|Richard Linklater|romance, drama, filosofía|Before Sunrise
Orgullo y prejuicio|2005|Joe Wright|romance, histórico, drama|Pride & Prejudice
El gran hotel Budapest|2014|Wes Anderson|comedia, aventura, crimen|The Grand Budapest Hotel
Amélie|2001|Jean-Pierre Jeunet|romance, comedia|Le Fabuleux Destin d'Amélie Poulain
Los siete samuráis|1954|Akira Kurosawa|histórico, acción, clásico|Seven Samurai
John Wick|2014|Chad Stahelski|acción, crimen, suspense
Los Vengadores|2012|Joss Whedon|superhéroes, acción, aventura|The Avengers
Logan|2017|James Mangold|superhéroes, drama, western
Joker|2019|Todd Phillips|psicológico, crimen, drama, superhéroes
Spider-Man: Un nuevo universo|2018|Bob Persichetti|animación, superhéroes, aventura, juvenil|Spider-Man: Into the Spider-Verse
El viaje de Chihiro|2001|Hayao Miyazaki|anime, fantasía, aventura, familiar|Spirited Away
La princesa Mononoke|1997|Hayao Miyazaki|anime, fantasía, aventura, bélico|Princess Mononoke
Akira|1988|Katsuhiro Otomo|anime, ciberpunk, ciencia ficción, acción
Ghost in the Shell|1995|Mamoru Oshii|anime, ciberpunk, ciencia ficción, filosofía
Perfect Blue|1997|Satoshi Kon|anime, psicológico, suspense
Your Name|2016|Makoto Shinkai|anime, romance, sobrenatural, juvenil|Kimi no Na wa
Toy Story|1995|John Lasseter|animación, familiar, aventura, comedia
WALL·E|2008|Andrew Stanton|animación, ciencia ficción, familiar, romance|WALL-E
El rey león|1994|Roger Allers|animación, familiar, música, drama|The Lion King`;

const LIBROS = `
Dune|1965|Frank Herbert|ciencia ficción, espacio, política, filosofía
Fundación|1951|Isaac Asimov|ciencia ficción, espacio, política, clásico|Foundation
Yo, robot|1950|Isaac Asimov|ciencia ficción, filosofía, clásico|I, Robot
Hyperion|1989|Dan Simmons|ciencia ficción, espacio, misterio, filosofía
El problema de los tres cuerpos|2008|Liu Cixin|ciencia ficción, espacio, misterio, filosofía|The Three-Body Problem
Proyecto Hail Mary|2021|Andy Weir|ciencia ficción, espacio, supervivencia, aventura|Project Hail Mary
El marciano|2011|Andy Weir|ciencia ficción, espacio, supervivencia|The Martian
El juego de Ender|1985|Orson Scott Card|ciencia ficción, espacio, bélico, juvenil|Ender's Game
La mano izquierda de la oscuridad|1969|Ursula K. Le Guin|ciencia ficción, política, filosofía|The Left Hand of Darkness
Los desposeídos|1974|Ursula K. Le Guin|ciencia ficción, política, filosofía|The Dispossessed
Un mago de Terramar|1968|Ursula K. Le Guin|fantasía, aventura, juvenil|A Wizard of Earthsea
Neuromante|1984|William Gibson|ciencia ficción, ciberpunk, crimen|Neuromancer
Snow Crash|1992|Neal Stephenson|ciencia ficción, ciberpunk, acción, comedia
¿Sueñan los androides con ovejas eléctricas?|1968|Philip K. Dick|ciencia ficción, distopía, ciberpunk, filosofía|Do Androids Dream of Electric Sheep?
Ubik|1969|Philip K. Dick|ciencia ficción, psicológico, misterio
Guía del autoestopista galáctico|1979|Douglas Adams|ciencia ficción, espacio, comedia, aventura|The Hitchhiker's Guide to the Galaxy
1984|1949|George Orwell|distopía, política, ciencia ficción, clásico|Nineteen Eighty-Four
Rebelión en la granja|1945|George Orwell|política, comedia, clásico|Animal Farm
Un mundo feliz|1932|Aldous Huxley|distopía, ciencia ficción, filosofía, clásico|Brave New World
Fahrenheit 451|1953|Ray Bradbury|distopía, ciencia ficción, clásico
Crónicas marcianas|1950|Ray Bradbury|ciencia ficción, espacio, clásico|The Martian Chronicles
El cuento de la criada|1985|Margaret Atwood|distopía, política, drama|The Handmaid's Tale
Nunca me abandones|2005|Kazuo Ishiguro|ciencia ficción, distopía, drama, romance|Never Let Me Go
La carretera|2006|Cormac McCarthy|postapocalíptico, supervivencia, drama|The Road
Meridiano de sangre|1985|Cormac McCarthy|western, histórico, filosofía|Blood Meridian
Metro 2033|2005|Dmitri Glujovski|postapocalíptico, supervivencia, terror, ciencia ficción
Los juegos del hambre|2008|Suzanne Collins|distopía, juvenil, supervivencia, acción|The Hunger Games
El Señor de los Anillos|1954|J. R. R. Tolkien|fantasía, aventura, bélico, clásico|The Lord of the Rings
El hobbit|1937|J. R. R. Tolkien|fantasía, aventura, familiar, clásico|The Hobbit
Juego de tronos|1996|George R. R. Martin|fantasía, política, drama|A Game of Thrones
El nombre del viento|2007|Patrick Rothfuss|fantasía, aventura, música|The Name of the Wind
El imperio final|2006|Brandon Sanderson|fantasía, acción, aventura, distopía|The Final Empire
El camino de los reyes|2010|Brandon Sanderson|fantasía, bélico, aventura|The Way of Kings
El último deseo|1993|Andrzej Sapkowski|fantasía, aventura, sobrenatural|The Last Wish
La primera ley: La voz de las espadas|2006|Joe Abercrombie|fantasía, bélico, comedia|The Blade Itself
El color de la magia|1983|Terry Pratchett|fantasía, comedia, aventura|The Colour of Magic
¡Guardias! ¡Guardias!|1989|Terry Pratchett|fantasía, comedia, misterio|Guards! Guards!
American Gods|2001|Neil Gaiman|fantasía, sobrenatural, misterio
Harry Potter y la piedra filosofal|1997|J. K. Rowling|fantasía, juvenil, aventura|Harry Potter and the Philosopher's Stone
Percy Jackson y el ladrón del rayo|2005|Rick Riordan|fantasía, juvenil, aventura, comedia|The Lightning Thief
Memorias de Idhún: La Resistencia|2004|Laura Gallego|fantasía, juvenil, romance, aventura
La historia interminable|1979|Michael Ende|fantasía, familiar, aventura|The Neverending Story
It|1986|Stephen King|terror, sobrenatural, juvenil
El resplandor|1977|Stephen King|terror, sobrenatural, psicológico|The Shining
Misery|1987|Stephen King|terror, psicológico, suspense
22/11/63|2011|Stephen King|ciencia ficción, histórico, romance, suspense|11/22/63
Drácula|1897|Bram Stoker|terror, sobrenatural, clásico|Dracula
Frankenstein|1818|Mary Shelley|terror, ciencia ficción, filosofía, clásico
La llamada de Cthulhu|1928|H. P. Lovecraft|terror, sobrenatural, misterio, clásico|The Call of Cthulhu
La casa de hojas|2000|Mark Z. Danielewski|terror, psicológico, misterio|House of Leaves
Nuestra parte de noche|2019|Mariana Enriquez|terror, sobrenatural, política, familiar
Diez negritos|1939|Agatha Christie|misterio, crimen, clásico|And Then There Were None
Asesinato en el Orient Express|1934|Agatha Christie|misterio, crimen, clásico|Murder on the Orient Express
Estudio en escarlata|1887|Arthur Conan Doyle|misterio, crimen, clásico|A Study in Scarlet
El nombre de la rosa|1980|Umberto Eco|misterio, histórico, filosofía|The Name of the Rose
Los hombres que no amaban a las mujeres|2005|Stieg Larsson|crimen, misterio, suspense|The Girl with the Dragon Tattoo
Perdida|2012|Gillian Flynn|suspense, misterio, psicológico|Gone Girl
El silencio de los corderos|1988|Thomas Harris|suspense, crimen, psicológico|The Silence of the Lambs
El padrino|1969|Mario Puzo|crimen, drama|The Godfather
La sombra del viento|2001|Carlos Ruiz Zafón|misterio, histórico, romance|The Shadow of the Wind
Los pilares de la Tierra|1989|Ken Follett|histórico, drama, política|The Pillars of the Earth
Yo, Claudio|1934|Robert Graves|histórico, política, biografía|I, Claudius
El capitán Alatriste|1996|Arturo Pérez-Reverte|histórico, aventura, acción
Sin novedad en el frente|1929|Erich Maria Remarque|bélico, histórico, clásico|All Quiet on the Western Front
Matadero cinco|1969|Kurt Vonnegut|bélico, ciencia ficción, comedia|Slaughterhouse-Five
Shogun|1975|James Clavell|histórico, aventura, política
El conde de Montecristo|1844|Alexandre Dumas|aventura, histórico, clásico|The Count of Monte Cristo
Don Quijote de la Mancha|1605|Miguel de Cervantes|clásico, comedia, aventura
Crimen y castigo|1866|Fiódor Dostoyevski|clásico, psicológico, crimen, filosofía|Crime and Punishment
El extranjero|1942|Albert Camus|filosofía, clásico, drama|The Stranger
La metamorfosis|1915|Franz Kafka|clásico, psicológico, filosofía|The Metamorphosis
Cien años de soledad|1967|Gabriel García Márquez|clásico, fantasía, drama|One Hundred Years of Solitude
Tokio Blues|1987|Haruki Murakami|romance, drama, juvenil|Norwegian Wood
Orgullo y prejuicio|1813|Jane Austen|romance, clásico, comedia|Pride and Prejudice
Bajo la misma estrella|2012|John Green|romance, juvenil, drama|The Fault in Our Stars
El guardián entre el centeno|1951|J. D. Salinger|juvenil, clásico, psicológico|The Catcher in the Rye
El club de la lucha|1996|Chuck Palahniuk|psicológico, comedia, filosofía|Fight Club
Sapiens|2011|Yuval Noah Harari|ensayo, histórico, filosofía
Cosmos|1980|Carl Sagan|ensayo, espacio, filosofía
Pensar rápido, pensar despacio|2011|Daniel Kahneman|ensayo, psicológico|Thinking, Fast and Slow
Meditaciones|180|Marco Aurelio|filosofía, clásico, ensayo|Meditations
A sangre fría|1966|Truman Capote|crimen, biografía, psicológico|In Cold Blood
Persépolis|2000|Marjane Satrapi|biografía, histórico, política, juvenil|Persepolis
Watchmen|1986|Alan Moore|superhéroes, misterio, política, filosofía
Maus|1980|Art Spiegelman|histórico, bélico, biografía
Open|2009|Andre Agassi|deporte, biografía`;

const JUEGOS = `
The Witcher 3: Wild Hunt|2015|CD Projekt Red|rol, fantasía, mundo abierto, aventura
Cyberpunk 2077|2020|CD Projekt Red|rol, ciberpunk, ciencia ficción, mundo abierto
The Elder Scrolls V: Skyrim|2011|Bethesda Game Studios|rol, fantasía, mundo abierto
Fallout: New Vegas|2010|Obsidian Entertainment|rol, postapocalíptico, mundo abierto, política
Disco Elysium|2019|ZA/UM|rol, narrativo, política, misterio, filosofía
Baldur's Gate 3|2023|Larian Studios|rol, fantasía, estrategia, aventura
Mass Effect 2|2010|BioWare|rol, ciencia ficción, espacio, disparos
Persona 5|2016|Atlus|rol, juvenil, sobrenatural, anime
Final Fantasy VII|1997|Square|rol, ciencia ficción, fantasía, clásico
Clair Obscur: Expedition 33|2025|Sandfall Interactive|rol, fantasía, drama, narrativo
Chrono Trigger|1995|Square|rol, fantasía, aventura, clásico
Undertale|2015|Toby Fox|rol, comedia, narrativo
Pokémon Oro y Plata|1999|Game Freak|rol, aventura, familiar|Pokémon Gold and Silver
Dark Souls|2011|FromSoftware|soulslike, rol, fantasía, acción
Bloodborne|2015|FromSoftware|soulslike, terror, acción, sobrenatural
Sekiro: Shadows Die Twice|2019|FromSoftware|soulslike, acción, histórico, sigilo
Elden Ring|2022|FromSoftware|soulslike, rol, fantasía, mundo abierto
Hollow Knight|2017|Team Cherry|metroidvania, acción, plataformas, fantasía
Hollow Knight: Silksong|2025|Team Cherry|metroidvania, acción, plataformas, fantasía
Super Metroid|1994|Nintendo|metroidvania, ciencia ficción, espacio, clásico
Castlevania: Symphony of the Night|1997|Konami|metroidvania, terror, sobrenatural, clásico
Ori and the Will of the Wisps|2020|Moon Studios|metroidvania, plataformas, aventura
Blasphemous|2019|The Game Kitchen|metroidvania, soulslike, terror, acción
Hades|2020|Supergiant Games|roguelike, acción, fantasía, narrativo
Dead Cells|2018|Motion Twin|roguelike, metroidvania, acción
Slay the Spire|2019|Mega Crit|roguelike, estrategia, fantasía
Balatro|2024|LocalThunk|roguelike, estrategia, puzle
The Binding of Isaac: Rebirth|2014|Nicalis|roguelike, acción, terror
Celeste|2018|Maddy Makes Games|plataformas, psicológico, narrativo
Cuphead|2017|Studio MDHR|plataformas, acción, animación, disparos
Super Mario Odyssey|2017|Nintendo|plataformas, aventura, familiar
It Takes Two|2021|Hazelight Studios|plataformas, aventura, multijugador, romance
Inside|2016|Playdead|plataformas, puzle, distopía, terror
The Legend of Zelda: Breath of the Wild|2017|Nintendo|aventura, mundo abierto, fantasía, puzle
The Legend of Zelda: Ocarina of Time|1998|Nintendo|aventura, fantasía, puzle, clásico
Red Dead Redemption 2|2018|Rockstar Games|western, mundo abierto, aventura, histórico
Grand Theft Auto V|2013|Rockstar North|crimen, mundo abierto, acción, comedia
Mafia|2002|Illusion Softworks|crimen, histórico, acción
L.A. Noire|2011|Team Bondi|crimen, misterio, histórico, mundo abierto
God of War|2018|Santa Monica Studio|acción, aventura, fantasía, drama
Ghost of Tsushima|2020|Sucker Punch|histórico, mundo abierto, acción, sigilo
Marvel's Spider-Man|2018|Insomniac Games|superhéroes, acción, mundo abierto
Batman: Arkham City|2011|Rocksteady Studios|superhéroes, acción, sigilo, crimen
The Last of Us|2013|Naughty Dog|postapocalíptico, supervivencia, drama, sigilo
Uncharted 2: El reino de los ladrones|2009|Naughty Dog|aventura, acción, disparos|Uncharted 2: Among Thieves
Resident Evil 4|2005|Capcom|terror, acción, supervivencia, disparos
Silent Hill 2|2001|Konami|terror, psicológico, supervivencia
Alien: Isolation|2014|Creative Assembly|terror, ciencia ficción, espacio, sigilo
SOMA|2015|Frictional Games|terror, ciencia ficción, filosofía, narrativo
Amnesia: The Dark Descent|2010|Frictional Games|terror, psicológico, supervivencia
Alan Wake 2|2023|Remedy Entertainment|terror, misterio, psicológico, narrativo
Control|2019|Remedy Entertainment|acción, sobrenatural, ciencia ficción, misterio
Dead Space|2008|Visceral Games|terror, ciencia ficción, espacio, disparos
BioShock|2007|2K Boston|disparos, distopía, filosofía, terror
BioShock Infinite|2013|Irrational Games|disparos, ciencia ficción, política, histórico
Half-Life 2|2004|Valve|disparos, ciencia ficción, distopía, clásico
Portal 2|2011|Valve|puzle, ciencia ficción, comedia
Deus Ex|2000|Ion Storm|ciberpunk, rol, sigilo, política
DOOM Eternal|2020|id Software|disparos, acción, terror
Titanfall 2|2016|Respawn Entertainment|disparos, ciencia ficción, acción, multijugador
Halo: Combat Evolved|2001|Bungie|disparos, ciencia ficción, espacio, bélico
Metal Gear Solid 3: Snake Eater|2004|Konami|sigilo, histórico, política, acción
Dishonored|2012|Arkane Studios|sigilo, fantasía, política, acción
Hitman: World of Assassination|2021|IO Interactive|sigilo, crimen, puzle
Outer Wilds|2019|Mobius Digital|espacio, misterio, ciencia ficción, puzle, filosofía
The Witness|2016|Thekla|puzle, misterio, filosofía
Return of the Obra Dinn|2018|Lucas Pope|misterio, puzle, histórico
Papers, Please|2013|Lucas Pope|distopía, política, puzle, simulación
Firewatch|2016|Campo Santo|narrativo, misterio, drama
What Remains of Edith Finch|2017|Giant Sparrow|narrativo, misterio, drama, familiar
Life is Strange|2015|Dontnod Entertainment|narrativo, juvenil, sobrenatural, drama
Detroit: Become Human|2018|Quantic Dream|narrativo, ciencia ficción, distopía, política
NieR: Automata|2017|PlatinumGames|rol, acción, ciencia ficción, filosofía
Steins;Gate|2009|5pb.|narrativo, ciencia ficción, anime, suspense
Doki Doki Literature Club!|2017|Team Salvato|narrativo, terror, psicológico, romance
Stardew Valley|2016|ConcernedApe|simulación, rol, familiar, romance
Minecraft|2011|Mojang|supervivencia, mundo abierto, simulación, familiar
Subnautica|2018|Unknown Worlds|supervivencia, ciencia ficción, mundo abierto, terror
Frostpunk|2018|11 bit studios|estrategia, supervivencia, postapocalíptico, política
RimWorld|2018|Ludeon Studios|simulación, supervivencia, espacio, estrategia
Factorio|2020|Wube Software|simulación, estrategia, espacio
Civilization VI|2016|Firaxis Games|estrategia, histórico, política
Age of Empires II|1999|Ensemble Studios|estrategia, histórico, bélico, clásico
XCOM 2|2016|Firaxis Games|estrategia, ciencia ficción, bélico
Crusader Kings III|2020|Paradox|estrategia, histórico, política, rol
StarCraft II|2010|Blizzard Entertainment|estrategia, ciencia ficción, espacio, multijugador
Street Fighter 6|2023|Capcom|lucha, acción, multijugador
Dragon Ball FighterZ|2018|Arc System Works|lucha, anime, multijugador
Rocket League|2015|Psyonix|deporte, carreras, multijugador
Mario Kart 8 Deluxe|2017|Nintendo|carreras, familiar, multijugador
Forza Horizon 5|2021|Playground Games|carreras, mundo abierto, deporte
League of Legends|2009|Riot Games|multijugador, estrategia, fantasía
Hi-Fi Rush|2023|Tango Gameworks|música, acción, comedia`;

const leer = (tipo: Tipo, t: string): DeCatalogo[] => t.trim().split('\n').map(l => {
  const [titulo, anio, autor, generos, original] = l.split('|');
  return { tipo, titulo, anio: Number(anio), autor, generos: generos.split(', '), original };
});
export const CATALOGO: DeCatalogo[] = [...leer('serie', SERIES), ...leer('peli', PELIS), ...leer('libro', LIBROS), ...leer('juego', JUEGOS)];
