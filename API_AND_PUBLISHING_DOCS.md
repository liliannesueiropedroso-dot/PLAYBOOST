# NEXUS ARCADE — Documentación Técnica y Flujo de Publicación

## 1. Flujo de Publicación (Motor → Plataforma → Catálogo)
1. **Creación en Nexus Studio (`/studio`)**: El desarrollador selecciona plantilla o edita HTML5/JS en vivo con el SDK `window.NexusPortal` y pulsa **"Publicar desde el motor"**.
2. **Creación de borrador y artefacto**:
   - Se registra `/games/{gameId}` con `status: "draft"`.
   - Se almacena el runtime HTML5 en `/game_bundles/{gameId}` junto con su `hash` SHA-256 y `sizeBytes`.
   - Se registra la versión inicial en `/game_versions/{versionId}` con `reviewStatus: "pending"`.
3. **Panel Developer (`/developer/games/{id}`)**:
   - El desarrollador completa metadatos (título 3–60, descripción 20–2000, categoría, controles, orientación, clasificación, idiomas, tags, changelog).
   - Sube **portada 16:9** (`< 2 MB`), **carrusel de hasta 5 capturas** (`< 2 MB` c/u) y **tráiler en video** (MP4/WebM o URL de YouTube).
   - Pulsa **"Enviar a revisión"** para cambiar a `status: "pending_review"`.
4. **Revisión Admin (`/admin`)**:
   - Acceso exclusivo mediante cuenta Google verificada (`reinatorrez001@gmail.com`).
   - Prueba el juego en sandbox (`<iframe sandbox="allow-scripts allow-pointer-lock">`) y aprueba (`published`) o rechaza (`rejected` con motivo), dejando registro en `/audit_logs`.

## 2. Seguridad y SDK Stub
- El SDK `/sdk/portal.js` y la capa inyectada en runtime comunican eventos `portal:init`, `portal:gameplayStart`, `portal:gameplayStop`, `portal:adRequest` y `portal:track` vía `postMessage`.
- Las banderas `FEATURE_FLAGS = { sdk: false, ads: false, payments: false }` mantienen la monetización desactivada hasta Fase 2.
- Reglas de Firestore (`firestore.rules`): lectura pública restringida estrictamente a juegos `published`, creación/edición de borradores restringida al `developerId` propietario y aprobación/moderación/auditoría restringida al administrador verificado.
