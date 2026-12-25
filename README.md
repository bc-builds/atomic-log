<img src="ui/logo.svg" width="120" alt="Logo de Atomic Log">

# Atomic Log

App personal para apuntar las series, películas, libros y juegos que has terminado, tienes a medias o quieres empezar.
Con tus notas te hace un perfil y te recomienda qué viene después. Para Windows y Android, con la misma interfaz.

- **Inicio:** lo que tienes a medias, con +1 episodio, +10 páginas o +1 hora a un toque.
- **Episodios:** en las series marcas cada uno, por temporadas. Cuenta solo los emitidos, dice cuántos te quedan y cuándo sale el próximo (de TVmaze).
- **Calendario:** qué episodios de tus series salen cada día, también si vuelve una que ya habías terminado.
- **Mis plataformas:** marcas las que pagas; lo que está en ellas sale primero y tu lista se filtra por «Lo puedo ver ya».
- **Dónde verlo:** cada serie y peli dice en qué plataformas de tu país está (datos de JustWatch, a través de TMDB).
- **Lista:** todo, con filtros, buscador y orden.
- **Para ti:** recomendaciones de los cuatro tipos según tus notas, diciendo por qué. Si pasas de una, no vuelve.
- **¿Qué hago hoy?:** según el rato que tengas y lo que te apetezca, elige algo de tus pendientes.
- **Perfil:** tu apodo, qué géneros te tiran y cuáles no, tus notas, épocas y autores que repites.

**PC y móvil con la misma lista:** en Ajustes creas un código y lo pones en el otro aparato. Sin cuentas. La lista sube cifrada con una clave que sale
de ese código, y al servidor solo llega una huella: sin el código no la puede leer nadie, y si lo pierdes no se recupera.

**Traer lo que ya tienes:** juegos y horas de Steam, y las exportaciones de Letterboxd (.zip o .csv) y Goodreads (.csv).

## Usarla

**Windows:** baja `Atomic-Log-Instalador-….exe` de [Releases](https://github.com/bc-builds/atomic-log/releases/latest) y ábrelo.
GitHub lo compila, lo prueba y lo publica con cada cambio en `main`. Luego se actualiza sola: mira al abrirse y cada 6 horas, baja la versión nueva
por detrás, comprueba su SHA-256 con el que publica GitHub y la pone al cerrarla. Si una falla dos veces, deja de insistir. Lo apunta en `%APPDATA%/Atomic Log/actualizar.log`.
Lo que se cuenta tras actualizarse está en `ui/novedades.ts`: añade arriba una entrada con el número siguiente.

**Android:** el `.apk` de la misma página. Avisa cuando hay uno nuevo; Android obliga a instalarlo a mano. GitHub lo publica si existe
el secreto `FIRMA` (el zip con `firma.properties` y el `.jks`, en base64).

Las dos cosas necesitan que el repositorio sea público: en privado, GitHub no deja ver las versiones.

**Desde el código:**

    npm install
    npm start        app de escritorio
    npm run demo     con datos inventados y sin guardar
    npm test         pruebas
    npm run dist     instalador de Windows, en salida/ (en Windows)

Android (Node 24, JDK 21 y SDK de Android):

    npm run movil && cd android && ./gradlew assembleRelease

Para firmar siempre con la misma clave, y poder actualizar sin desinstalar, hace falta `android/firma.properties` con `archivo`, `alias`
y `clave`, y el `.jks`. No los subas nunca.

## A saber

- Datos: `%APPDATA%/Atomic Log/datos.json` en Windows.
- Las búsquedas usan TVmaze (series), TMDB y Wikipedia (pelis), Open Library (libros) y Wikipedia (juegos). Si no responden, siguen saliendo los títulos del catálogo propio y se puede añadir a mano.
- Las recomendaciones salen de `logica/catalogo.ts`, una lista hecha a mano (para ampliarla, añade una línea), y de lo que TMDB dice de tus series y pelis preferidas.
- El servidor está en `nube/`: tablas y funciones de Supabase (`tablas.sql`) y la función `web`, que guarda las claves de TMDB y Steam en los secretos `TMDB_CLAVE` y `STEAM_CLAVE`. Sin ellas, lo demás funciona igual.
- La lógica está en `logica/`, la interfaz en `ui/` y lo de Windows en `pc/`.

Fuente JetBrains Mono (OFL).

This product uses the TMDB API but is not endorsed or certified by TMDB.
