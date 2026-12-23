<img src="ui/logo.svg" width="120" alt="Logo de Atomic Log">

# Atomic Log

App personal para apuntar las series, películas, libros y juegos que has terminado, tienes a medias o quieres empezar.
Con tus notas te hace un perfil y te recomienda qué viene después. Para Windows y Android, con la misma interfaz.

- **Inicio:** lo que tienes a medias, con +1 episodio, +10 páginas o +1 hora a un toque.
- **Lista:** todo, con filtros, buscador y orden.
- **Para ti:** recomendaciones de los cuatro tipos según tus notas, diciendo por qué. Si pasas de una, no vuelve.
- **Perfil:** tu apodo, qué géneros te tiran y cuáles no, tus notas, épocas y autores que repites.

Sin cuentas: la lista se guarda solo en tu aparato. Entre el PC y el móvil se pasa con una copia (Ajustes), que se junta sin pisar nada.

## Usarla

**Windows:** baja `Atomic-Log-Instalador-….exe` de [Releases](https://github.com/bc-builds/atomic-log/releases/latest) y ábrelo.
GitHub lo compila, lo prueba y lo publica con cada cambio en `main`. Luego se actualiza sola: baja la versión nueva por detrás y la pone al cerrarla.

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
- Las búsquedas usan TVmaze, Open Library y Wikipedia, sin claves. Si no responden, siguen saliendo los títulos del catálogo propio y se puede añadir a mano.
- Las recomendaciones salen de `logica/catalogo.ts`, una lista hecha a mano. Para ampliarla, añade una línea.
- La lógica está en `logica/`, la interfaz en `ui/` y lo de Windows en `pc/`.

Fuente JetBrains Mono (OFL).
